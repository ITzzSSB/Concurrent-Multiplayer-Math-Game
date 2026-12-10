import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.ws.manager import local_manager

router = APIRouter()


@router.websocket("/ws/rooms/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str):
    await local_manager.connect(room_id, websocket)
    try:
        await websocket.send_text(json.dumps({"event": "connected", "room_id": room_id}))
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        await local_manager.disconnect(room_id, websocket)
    except Exception:
        await local_manager.disconnect(room_id, websocket)