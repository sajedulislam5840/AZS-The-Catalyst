"""Request context is transaction local, including after commit and pooled reuse."""
from sqlalchemy import event, text
from sqlalchemy.orm import Session

SET = text("""
SELECT set_config('azs.email', :email, true), set_config('azs.uid', :uid, true),
       set_config('azs.scope', :scope, true)
""")


@event.listens_for(Session, "after_begin")
def restore_scope(session, transaction, connection):
    if connection.dialect.name == "postgresql" and "azs" in session.info:
        connection.execute(SET, session.info["azs"])


async def bind_scope(db, scope, email="", uid=""):
    values = {"scope": scope, "email": email, "uid": str(uid)}
    db.info["azs"] = values
    if db.get_bind().dialect.name == "postgresql" and db.in_transaction():
        await db.execute(SET, values)
