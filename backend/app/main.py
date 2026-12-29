import logging
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException, Depends
from fastapi.responses import JSONResponse, FileResponse
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import COOKIE, LOCAL, ORIGINS
from app.core.access import require_subscriber
from sqlalchemy import text

from app.core.database import engine, Base
from app.models.user import User
import app.models.academic
import app.models.chat
import app.models.progress
import app.models.billing
from app.api.v1.auth import router as auth_router
from app.api.v1.admin_academic import router as admin_router
from app.api.v1.academic import router as academic_router
from app.api.v1.chat import router as chat_router
from app.api.v1.progress import router as progress_router
from app.api.v1.notifications import router as notifications_router

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"
MATERIALS_DIR = STATIC_DIR / "materials"

STATIC_DIR.mkdir(parents=True, exist_ok=True)
MATERIALS_DIR.mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if engine.dialect.name == "sqlite":
        if not LOCAL:
            raise RuntimeError("SQLite is for local development only.")
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
    else:
        async with engine.connect() as conn:
            ready = await conn.scalar(text(
                "SELECT NOT (rolsuper OR rolbypassrls) FROM pg_roles WHERE rolname = current_user"
            ))
            secured = await conn.scalar(text("""
                SELECT count(*) FROM pg_class
                WHERE relnamespace = 'public'::regnamespace AND relrowsecurity AND relforcerowsecurity
                AND relowner <> current_user::regrole AND relname = ANY(:tables)
            """), {"tables": list(Base.metadata.tables)})
            if (not ready or secured != len(Base.metadata.tables)
                    or await conn.scalar(text("SELECT version_num FROM alembic_version")) != "0001_security"):
                raise RuntimeError("Apply migrations and use an unprivileged runtime database role.")
    yield


app = FastAPI(
    title="EduTrack API",
    openapi_url="/openapi.json" if LOCAL else None,
    description="Batch Management, 30-Day Paywall & AI Guide Platform",
    version="2.0.0",
    lifespan=lifespan,
)


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse(status_code=422, content={"detail": "Invalid request fields."})


@app.middleware("http")
async def security(request: Request, call_next):
    origin = request.headers.get("origin")
    size = request.headers.get("content-length", "0")
    if not size.isdecimal() or len(size) > 10 or int(size) > 4 * 1024 * 1024:
        return JSONResponse({"detail": "Request too large."}, status_code=413)
    if request.method not in {"GET", "HEAD", "OPTIONS"} and (
        (origin and origin not in ORIGINS) or
        (COOKIE in request.cookies and request.headers.get("x-azs-client") != "browser")
    ):
        response = JSONResponse({"detail": "Request denied."}, status_code=403)
    else:
        try:
            response = await call_next(request)
        except Exception:
            logging.getLogger("azs.api").error("Request failed: %s", request.method)
            response = JSONResponse({"detail": "Internal server error."}, status_code=500)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    if not LOCAL:
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
    if request.url.path not in ("/docs", "/redoc"):
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    return response


app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_credentials=True,
                   allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
                   allow_headers=["Content-Type", "Authorization", "X-AZS-Client"])


@app.get("/static/materials/{filename}", dependencies=[Depends(require_subscriber)])
async def serve_material_file(filename: str):
    path = (MATERIALS_DIR / filename).resolve()
    if (path.parent != MATERIALS_DIR.resolve() or path.suffix.lower() != ".pdf"
            or not path.is_file() or path.stat().st_size > 25 * 1024 * 1024):
        raise HTTPException(404, "Material unavailable.")
    with path.open("rb") as pdf:
        if pdf.read(5) != b"%PDF-":
            raise HTTPException(404, "Material unavailable.")
    return FileResponse(path, media_type="application/pdf", filename=filename)


app.include_router(auth_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(academic_router, prefix="/api/v1")
app.include_router(chat_router, prefix="/api/v1")
app.include_router(progress_router, prefix="/api/v1")
app.include_router(notifications_router, prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "status": "healthy",
        "service": "EduTrack API Engine",
        "version": "2.0.0",
    }


@app.get("/health")
async def health_check():
    return {"status": "ok"}