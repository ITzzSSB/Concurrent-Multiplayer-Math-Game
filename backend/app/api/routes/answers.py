import uuid
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_session
from app.services import game_service
from app.db.models import GameRound
from app.ws.manager import publish_room_event

router = APIRouter(prefix="/answers", tags=["answers"])


class SubmitAnswerRequest(BaseModel):
    round_id: uuid.UUID
    player_id: uuid.UUID
    player_name: str
    submitted_value: int


@router.post("/submit")
async def submit_answer(
    body: SubmitAnswerRequest,
    db: AsyncSession = Depends(get_session),
):
    try:
        result, answer = await game_service.submit_answer_atomic(
            db,
            round_id=body.round_id,
            player_id=body.player_id,
            player_name=body.player_name,
            submitted_value=body.submitted_value,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Submission failed: {e}")

    if result == "round_not_found":
        raise HTTPException(status_code=404, detail="Round not found")
    if result == "round_finished":
        raise HTTPException(status_code=409, detail="Round already finished")
    if result == "duplicate_submission":
        raise HTTPException(status_code=409, detail="Already submitted this round")

    # CRITICAL FIX: WebSocket subscribers are keyed by GAME id, not round id.
    # Resolve the game_id so the notification reaches connected clients.
    game_id_row = await db.scalar(
        select(GameRound.game_id).where(GameRound.id == body.round_id)
    )
    room_key = str(game_id_row) if game_id_row else str(body.round_id)

    if result == "won":
        await publish_room_event(room_key, {
            "event": "winner",
            "winner_name": body.player_name,
            "correct_answer": answer.submitted_value if answer else None,
            "round_id": str(body.round_id),
        })
    elif result == "incorrect":
        await publish_room_event(room_key, {
            "event": "player_answered",
            "player_name": body.player_name,
            "is_correct": False,
        })

    return {
        "result": result,
        "is_correct": answer.is_correct if answer else False,
        "winner_name": body.player_name if result == "won" else None,
    }