import asyncio
import json
from collections import defaultdict

from fastapi import WebSocket
from app.core.redis_client import get_redis


class LocalConnectionManager:
    def __init__(self):
        self._rooms: dict[str, set[WebSocket]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def connect(self, room_id: str, ws: WebSocket):
        await ws.accept()
        async with self._lock:
            self._rooms[room_id].add(ws)

    async def disconnect(self, room_id: str, ws: WebSocket):
        async with self._lock:
            self._rooms[room_id].discard(ws)
            if not self._rooms[room_id]:
                self._rooms.pop(room_id, None)

    async def broadcast_local(self, room_id: str, payload: dict):
        message = json.dumps(payload, default=str)
        async with self._lock:
            targets = list(self._rooms.get(room_id, set()))
        for ws in targets:
            try:
                await ws.send_text(message)
            except Exception:
                await self.disconnect(room_id, ws)


local_manager = LocalConnectionManager()


async def publish_room_event(room_id: str, payload: dict):
    redis = await get_redis()
    await redis.publish(f"room_events:{room_id}", json.dumps(payload, default=str))


async def redis_subscriber_loop():
    redis = await get_redis()
    pubsub = redis.pubsub()
    await pubsub.psubscribe("room_events:*")
    async for message in pubsub.listen():
        if message["type"] != "pmessage":
            continue
        channel = message["channel"]
        room_id = channel.split(":", 1)[1]
        try:
            payload = json.loads(message["data"])
        except json.JSONDecodeError:
            continue
        await local_manager.broadcast_local(room_id, payload)