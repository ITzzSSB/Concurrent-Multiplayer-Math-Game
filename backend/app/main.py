import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.redis_client import close_redis
from app.db.base import Base
from app.db.session import engine
from app.api.routes import games, answers
from app.ws import router as ws_router
from app.ws.manager import redis_subscriber_loop

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    subscriber_task = asyncio.create_task(redis_subscriber_loop())
    yield
    subscriber_task.cancel()
    try:
        await subscriber_task
    except asyncio.CancelledError:
        pass
    await close_redis()
    await engine.dispose()


app = FastAPI(title="Concurrent Math Game", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(games.router, prefix="/api/v1")
app.include_router(answers.router, prefix="/api/v1")
app.include_router(ws_router.router)


@app.get("/health")
async def health():
    return {"status": "ok", "env": settings.APP_ENV}