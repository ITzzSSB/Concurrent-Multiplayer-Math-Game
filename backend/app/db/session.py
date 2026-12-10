from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.pool import NullPool
from app.core.config import get_settings

settings = get_settings()

# Check if we are using the Supabase Transaction Pooler (port 6543).
# PgBouncer in transaction mode does NOT support prepared statements.
# If you use port 5432 (Session/Direct), this check will be False and it will use standard pooling.
is_pooler = ":6543" in settings.DATABASE_URL

if is_pooler:
    engine = create_async_engine(
        settings.DATABASE_URL,
        poolclass=NullPool,  # Let Supabase handle the connection pooling, not SQLAlchemy
        connect_args={
            "statement_cache_size": 0,  # Disable asyncpg prepared statement cache
        },
        execution_options={
            "prepared_statement_cache_size": 0,  # Disable SQLAlchemy dialect cache
        },
        echo=settings.APP_ENV == "development",
    )
else:
    # Standard connection (direct or session pooler) for local dev or if using port 5432
    engine = create_async_engine(
        settings.DATABASE_URL,
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20,
        echo=settings.APP_ENV == "development",
    )

AsyncSessionLocal = async_sessionmaker(
    engine, 
    class_=AsyncSession, 
    expire_on_commit=False, 
    autoflush=False,
)

# FIX: Change -> AsyncSession to -> AsyncGenerator[AsyncSession, None]
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()