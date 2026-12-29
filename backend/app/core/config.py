"""Server-only settings. External databases require an independent signing secret."""
import hashlib
import os
import secrets

ALGORITHM = "HS256"
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "").strip().lower()
LOCAL = os.getenv("DATABASE_URL", "").startswith("sqlite+aiosqlite:") and not os.getenv("RENDER") and os.getenv("APP_ENV", os.getenv("ENVIRONMENT", "")).lower() != "production"
ORIGINS = [s.strip().rstrip("/") for s in os.getenv("ALLOWED_ORIGINS", "https://azs-the-catalyst.vercel.app").split(",") if s.strip()]
if LOCAL:
    ORIGINS.extend(f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (3000, 3017))
if "*" in ORIGINS:
    raise RuntimeError("Set explicit ALLOWED_ORIGINS")

def _load_secret_key() -> str:
    key = os.getenv("SECRET_KEY", "").strip()
    if len(key) >= 32 and hashlib.sha256(key.encode()).hexdigest() not in RETIRED:
        return key
    if LOCAL and os.getenv("DATABASE_URL", "").startswith("sqlite+aiosqlite:"):
        return secrets.token_hex(32)
    raise RuntimeError("Set an independent random SECRET_KEY of at least 32 characters")

RETIRED = ('1bfc90ce43a71bfd79621135b6cf2c73bc3792f871c4217fa31bea081bd3b877', '1be523df3f7c4b20293371f02f2ca824b9c9c66aea1b3b8536f670415af1fc9f')
SECRET_KEY = _load_secret_key()

COOKIE = "azs_local" if LOCAL else "__Host-azs"
