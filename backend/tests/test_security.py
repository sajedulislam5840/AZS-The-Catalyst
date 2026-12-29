"""Browser session and server boundary integration checks on an isolated SQLite DB."""
import os
import uuid

os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///./test_unused.db")
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from app import main
from app.core.database import get_db
from app.core.config import COOKIE
from app.api.v1 import auth
from app.services.throttle import Throttle


@pytest.fixture()
def browser(tmp_path, monkeypatch):
    engine = create_async_engine("sqlite+aiosqlite:///" + (tmp_path / "test.db").as_posix())
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def local():
        async with sessions() as db:
            yield db

    monkeypatch.setattr(main, "engine", engine)
    monkeypatch.setitem(main.app.dependency_overrides, get_db, local)
    with TestClient(main.app, headers={"X-AZS-Client": "browser", "Origin": "http://127.0.0.1:3017"}) as client:
        yield client
        client.portal.call(engine.dispose)


def test_session(browser):
    pair = dict(email="learner@example.com", password=uuid.uuid4().hex)
    url = "/api/v1/auth/"
    assert browser.post(url+"register", json=dict(**pair, full_name="Learner", role="ADMIN")).status_code == 422
    assert browser.post(url+"register", json=dict(**pair, full_name="Learner")).status_code == 201
    response = browser.post(url+"login", json=pair)
    assert response.status_code == 200 and "access_token" not in response.json()
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    assert browser.get(url+"me").json()["role"] == "STUDENT"
    assert browser.get("/api/v1/admin/students").status_code == 403
    assert browser.post(url+"logout", headers={"Origin":"https://invalid.example"}).status_code == 403
    assert browser.post(url+"logout").status_code == 200
    assert COOKIE not in browser.cookies
    assert browser.get(url+"me").status_code == 401


def test_headers_and_limits(browser, monkeypatch):
    response = browser.get("/health")
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["access-control-allow-origin"] == "http://127.0.0.1:3017"
    assert "access-control-allow-origin" not in browser.get("/health", headers={"Origin":"https://invalid.example"}).headers
    monkeypatch.setattr(auth, "SIGNUPS", Throttle(1, 600))
    payload = dict(email="learner@example.com", password=uuid.uuid4().hex, full_name="Learner")
    assert browser.post("/api/v1/register", json=payload).status_code == 201
    assert browser.post("/api/v1/register", json=payload).status_code == 429


def test_password_roundtrip():
    password = "বাংলা" * 12
    stored = auth.get_password_hash(password)
    assert auth.verify_password(password, stored)
    assert not auth.verify_password(password + "1", stored)
    assert not auth.verify_password(password, password)

def test_public_health_and_default_protection(browser):
    assert browser.get("/health").json() == {"status": "ok"}
    for path in ("auth/me", "admin/overview", "ai/sessions", "progress/me", "academic/videos"):
        assert browser.get("/api/v1/" + path).status_code == 401
    assert browser.get("/static/materials/example.pdf").status_code == 401


def test_policy_manifest_covers_models():
    from pathlib import Path
    sql = (Path(__file__).parents[1] / "migrations/versions/policies.sql").read_text()
    for table in main.Base.metadata.tables:
        assert f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY;" in sql
        assert f"ALTER TABLE public.{table} FORCE ROW LEVEL SECURITY;" in sql
