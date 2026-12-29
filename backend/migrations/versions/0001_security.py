"""Baseline the existing schema and enforce AZS row policies."""
from pathlib import Path
from alembic import op
from app.core.database import Base

revision = "0001_security"
down_revision = None


def upgrade():
    Base.metadata.create_all(op.get_bind())
    migration_statements = [
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR;",
        "ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS hashed_password VARCHAR;",
        "ALTER TABLE users ALTER COLUMN hashed_password DROP NOT NULL;",
        """
        DO $$
        BEGIN
            UPDATE users SET password_hash = hashed_password WHERE password_hash IS NULL AND hashed_password IS NOT NULL;
            UPDATE users SET hashed_password = password_hash WHERE hashed_password IS NULL AND password_hash IS NOT NULL;
        END $$;
        """,
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;",
        "ALTER TABLE users ALTER COLUMN is_active DROP NOT NULL;",
        "ALTER TABLE users ALTER COLUMN is_active SET DEFAULT TRUE;",
        "UPDATE users SET is_active = TRUE WHERE is_active IS NULL;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR DEFAULT 'STUDENT';",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS school VARCHAR;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS grade_class VARCHAR;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS batch_no VARCHAR;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT FALSE;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_end_date TIMESTAMP WITHOUT TIME ZONE;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS current_session_token VARCHAR;",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP;",
    ]

    for statement in migration_statements:
        op.execute(statement)
    sql = Path(__file__).with_name("policies.sql").read_text(encoding="utf8")
    for statement in sql.split("-- statement"):
        if statement.strip():
            op.execute(statement.strip())


def downgrade():
    raise RuntimeError("Restore the reviewed pre-migration backup; never drop access policies automatically.")
