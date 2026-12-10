import asyncio
import pytest
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession

from app.db.models import Answer, GameRound
from app.services import game_service


@pytest.mark.asyncio
async def test_twenty_simultaneous_correct_answers_exactly_one_winner(test_engine, db):
    game, host = await game_service.create_game(db, "Host")
    players = [host]
    for i in range(19):
        _, p = await game_service.join_game(db, game.room_code, f"Player{i}")
        players.append(p)

    rnd = await game_service.start_game(db, game.id, host.id)
    correct = rnd.correct_answer

    factory = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)

    async def submit(player):
        async with factory() as session:
            return await game_service.submit_answer_atomic(
                session, rnd.id, player.id, player.name, correct
            )

    results = await asyncio.gather(*(submit(p) for p in players))
    outcomes = [r[0] for r in results]

    assert outcomes.count("won") == 1, f"Expected exactly 1 winner, got {outcomes}"
    assert outcomes.count("already_won") == 19

    async with factory() as session:
        stored = await session.get(GameRound, rnd.id)
        assert stored.winner_id is not None
        assert stored.status.value == "finished"
        total = await session.scalar(
            select(func.count()).select_from(Answer).where(Answer.round_id == rnd.id)
        )
        assert total == 20