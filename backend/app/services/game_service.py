import random
import uuid
from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Game, GameRound, Player, Answer, GameStatus, RoundStatus


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def generate_room_code() -> str:
    return "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", k=6))


def generate_question(round_number: int) -> tuple[str, int]:
    rng = random.Random(round_number * 7919)
    a = rng.randint(2, 20)
    b = rng.randint(2, 20)
    op = rng.choice(["+", "-", "*"])
    if op == "+":
        return f"{a} + {b}", a + b
    if op == "-":
        if a < b:
            a, b = b, a
        return f"{a} - {b}", a - b
    return f"{a} x {b}", a * b


async def create_game(db: AsyncSession, host_name: str) -> tuple[Game, Player]:
    for _ in range(10):
        code = generate_room_code()
        exists = await db.scalar(select(Game).where(Game.room_code == code))
        if not exists:
            break
    else:
        raise RuntimeError("Could not allocate a unique room code")

    game = Game(room_code=code, status=GameStatus.LOBBY)
    db.add(game)
    await db.flush()
    player = Player(game_id=game.id, name=host_name.strip(), is_host=True)
    db.add(player)
    await db.commit()
    await db.refresh(game)
    await db.refresh(player)
    return game, player


async def join_game(db: AsyncSession, room_code: str, player_name: str) -> tuple[Game, Player]:
    game = await db.scalar(select(Game).where(Game.room_code == room_code.upper()))
    if game is None:
        raise ValueError("Game not found")
    if game.status != GameStatus.LOBBY:
        raise ValueError("Game already started")
    player = Player(game_id=game.id, name=player_name.strip())
    db.add(player)
    await db.commit()
    await db.refresh(player)
    return game, player


async def list_players(db: AsyncSession, game_id: uuid.UUID) -> list[Player]:
    res = await db.scalars(
        select(Player).where(Player.game_id == game_id).order_by(Player.joined_at)
    )
    return list(res)


async def start_game(db: AsyncSession, game_id: uuid.UUID, host_player_id: uuid.UUID) -> GameRound:
    game = await db.get(Game, game_id)
    if game is None:
        raise ValueError("Game not found")
    if game.status != GameStatus.LOBBY:
        raise ValueError("Game already in progress or finished")

    host = await db.get(Player, host_player_id)
    if host is None or not host.is_host or host.game_id != game_id:
        raise PermissionError("Only the host can start the game")

    players = await list_players(db, game_id)
    if len(players) < 1:
        raise ValueError("Need at least one player")

    game.status = GameStatus.IN_PROGRESS
    game.current_round_number = 1

    q, ans = generate_question(1)
    rnd = GameRound(
        game_id=game.id, round_number=1, question=q,
        correct_answer=ans, status=RoundStatus.ACTIVE,
    )
    db.add(rnd)
    await db.commit()
    await db.refresh(rnd)
    return rnd


async def get_current_round(db: AsyncSession, game_id: uuid.UUID) -> GameRound | None:
    game = await db.get(Game, game_id)
    if game is None or game.current_round_number == 0:
        return None
    return await db.scalar(
        select(GameRound).where(
            GameRound.game_id == game_id,
            GameRound.round_number == game.current_round_number,
        )
    )


async def submit_answer_atomic(
    db: AsyncSession,
    round_id: uuid.UUID,
    player_id: uuid.UUID,
    player_name: str,
    submitted_value: int,
) -> tuple[str, Answer | None]:
    """
    The atomic winner selection.
    Only the first UPDATE with (status='active', winner_id IS NULL)
    succeeds; every subsequent concurrent UPDATE matches 0 rows.
    """
    rnd = await db.get(GameRound, round_id)
    if rnd is None:
        return "round_not_found", None
    if rnd.status != RoundStatus.ACTIVE:
        return "round_finished", None

    existing = await db.scalar(
        select(Answer).where(
            Answer.round_id == round_id, Answer.player_id == player_id
        )
    )
    if existing is not None:
        return "duplicate_submission", existing

    is_correct = submitted_value == rnd.correct_answer
    answer = Answer(
        round_id=round_id, player_id=player_id, player_name=player_name,
        submitted_value=submitted_value, is_correct=is_correct,
    )
    db.add(answer)
    await db.flush()

    if not is_correct:
        await db.commit()
        await db.refresh(answer)
        return "incorrect", answer

    stmt = (
        update(GameRound)
        .where(
            GameRound.id == round_id,
            GameRound.status == RoundStatus.ACTIVE,
            GameRound.winner_id.is_(None),
        )
        .values(
            winner_id=player_id,
            winner_name=player_name,
            status=RoundStatus.FINISHED,
            finished_at=utcnow(),
        )
        .returning(GameRound.id)
    )
    result = await db.execute(stmt)
    won = result.scalar_one_or_none() is not None

    if won:
        await db.commit()
        await db.refresh(answer)
        return "won", answer

    await db.rollback()
    async with db.begin():
        db.add(answer)
    await db.refresh(answer)
    return "already_won", answer


async def next_round(db: AsyncSession, game_id: uuid.UUID, host_player_id: uuid.UUID) -> GameRound:
    game = await db.get(Game, game_id)
    if game is None:
        raise ValueError("Game not found")
    host = await db.get(Player, host_player_id)
    if host is None or not host.is_host or host.game_id != game_id:
        raise PermissionError("Only the host can start a new round")

    current = await get_current_round(db, game_id)
    if current is not None and current.status == RoundStatus.ACTIVE:
        raise ValueError("Current round is still active")

    next_num = game.current_round_number + 1
    game.current_round_number = next_num
    game.status = GameStatus.IN_PROGRESS

    q, ans = generate_question(next_num)
    rnd = GameRound(
        game_id=game.id, round_number=next_num, question=q,
        correct_answer=ans, status=RoundStatus.ACTIVE,
    )
    db.add(rnd)
    await db.commit()
    await db.refresh(rnd)
    return rnd


async def get_game_state(db: AsyncSession, game_id: uuid.UUID) -> dict:
    game = await db.get(Game, game_id)
    if game is None:
        raise ValueError("Game not found")

    players = await list_players(db, game_id)
    current = await get_current_round(db, game_id)
    round_info = None
    if current is not None:
        round_info = {
            "id": str(current.id),
            "round_number": current.round_number,
            "question": current.question,
            "status": current.status.value,
            "winner_name": current.winner_name,
            "correct_answer": current.correct_answer if current.status == RoundStatus.FINISHED else None,
        }

    return {
        "game": {
            "id": str(game.id),
            "room_code": game.room_code,
            "status": game.status.value,
            "current_round_number": game.current_round_number,
        },
        "players": [
            {"id": str(p.id), "name": p.name, "is_host": p.is_host, "connected": p.connected}
            for p in players
        ],
        "current_round": round_info,
    }