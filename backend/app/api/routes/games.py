import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_session
from app.services import game_service
from app.ws.manager import publish_room_event

router = APIRouter(prefix="/games", tags=["games"])


class CreateGameRequest(BaseModel):
    host_name: str = Field(..., min_length=1, max_length=50)


class JoinGameRequest(BaseModel):
    player_name: str = Field(..., min_length=1, max_length=50)


class StartGameRequest(BaseModel):
    player_id: uuid.UUID


class NextRoundRequest(BaseModel):
    player_id: uuid.UUID


@router.post("/create", status_code=status.HTTP_201_CREATED)
async def create_game(body: CreateGameRequest, db: AsyncSession = Depends(get_session)):
    game, player = await game_service.create_game(db, body.host_name)
    return {
        "game_id": str(game.id),
        "room_code": game.room_code,
        "player_id": str(player.id),
        "player_name": player.name,
        "is_host": player.is_host,
    }


@router.post("/join")
async def join_game(
    room_code: str,
    body: JoinGameRequest,
    db: AsyncSession = Depends(get_session),
):
    try:
        game, player = await game_service.join_game(db, room_code, body.player_name)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    # Real-time: tell everyone in the lobby a new player arrived
    await publish_room_event(str(game.id), {
        "event": "player_joined",
        "player_name": player.name,
        "player_id": str(player.id),
    })

    return {
        "game_id": str(game.id),
        "room_code": game.room_code,
        "player_id": str(player.id),
        "player_name": player.name,
        "is_host": player.is_host,
    }


@router.get("/{game_id}/state")
async def get_state(game_id: uuid.UUID, db: AsyncSession = Depends(get_session)):
    try:
        return await game_service.get_game_state(db, game_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/{game_id}/start")
async def start_game(
    game_id: uuid.UUID,
    body: StartGameRequest,
    db: AsyncSession = Depends(get_session),
):
    try:
        rnd = await game_service.start_game(db, game_id, body.player_id)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    # Real-time: tell every lobby client the round started
    await publish_room_event(str(game_id), {
        "event": "round_started",
        "round_id": str(rnd.id),
        "round_number": rnd.round_number,
        "question": rnd.question,
    })

    return {
        "round_id": str(rnd.id),
        "round_number": rnd.round_number,
        "question": rnd.question,
        "status": rnd.status.value,
    }


@router.post("/{game_id}/next-round")
async def next_round(
    game_id: uuid.UUID,
    body: NextRoundRequest,
    db: AsyncSession = Depends(get_session),
):
    try:
        rnd = await game_service.next_round(db, game_id, body.player_id)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    await publish_room_event(str(game_id), {
        "event": "round_started",
        "round_id": str(rnd.id),
        "round_number": rnd.round_number,
        "question": rnd.question,
    })

    return {
        "round_id": str(rnd.id),
        "round_number": rnd.round_number,
        "question": rnd.question,
        "status": rnd.status.value,
    }