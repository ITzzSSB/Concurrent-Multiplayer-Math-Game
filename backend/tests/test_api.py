import pytest
from app.services import game_service


@pytest.mark.asyncio
async def test_create_and_join(db):
    game, host = await game_service.create_game(db, "Alice")
    assert game.room_code and host.is_host
    game2, p2 = await game_service.join_game(db, game.room_code, "Bob")
    assert game2.id == game.id and not p2.is_host
    players = await game_service.list_players(db, game.id)
    assert {p.name for p in players} == {"Alice", "Bob"}


@pytest.mark.asyncio
async def test_start_game(db):
    game, host = await game_service.create_game(db, "Host")
    rnd = await game_service.start_game(db, game.id, host.id)
    assert rnd.round_number == 1 and rnd.status.value == "active"


@pytest.mark.asyncio
async def test_correct_wins(db):
    game, host = await game_service.create_game(db, "W")
    rnd = await game_service.start_game(db, game.id, host.id)
    result, _ = await game_service.submit_answer_atomic(db, rnd.id, host.id, host.name, rnd.correct_answer)
    assert result == "won"
    refreshed = await game_service.get_current_round(db, game.id)
    assert refreshed.winner_id == host.id and refreshed.status.value == "finished"


@pytest.mark.asyncio
async def test_incorrect_does_not_win(db):
    game, host = await game_service.create_game(db, "L")
    rnd = await game_service.start_game(db, game.id, host.id)
    result, _ = await game_service.submit_answer_atomic(db, rnd.id, host.id, host.name, rnd.correct_answer + 1)
    assert result == "incorrect"
    refreshed = await game_service.get_current_round(db, game.id)
    assert refreshed.winner_id is None