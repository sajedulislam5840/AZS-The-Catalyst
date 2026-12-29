"""Explicit migration connection. No application startup DDL on PostgreSQL."""
import os
import asyncio
from alembic import context
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

url = os.environ.get("MIGRATION_DATABASE_URL")
if not url:
    raise RuntimeError("Set MIGRATION_DATABASE_URL for the migration process only.")
url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
os.environ["DATABASE_URL"] = url
from app.core.database import Base
from app.models import academic, billing, chat, progress, user  # register metadata


def migrate(connection):
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()


async def online():
    engine = create_async_engine(url, poolclass=NullPool, connect_args={"ssl": "require"})
    async with engine.connect() as conn:
        await conn.run_sync(migrate)
    await engine.dispose()


if context.is_offline_mode():
    context.configure(url=url, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    asyncio.run(online())
