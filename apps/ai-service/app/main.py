import asyncio
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.responses import JSONResponse
from redis.asyncio import Redis

from app.api.chat import router as chat_router
from app.config import Settings, get_settings

settings = get_settings()
app = FastAPI(
    title="FARTA AI Service",
    version="0.1.0",
    docs_url="/docs" if settings.app_env == "development" else None,
    redoc_url=None,
    openapi_url="/openapi.json" if settings.app_env == "development" else None,
)
app.include_router(chat_router)


def redis_client(url: str) -> Redis:
    return Redis.from_url(url, socket_connect_timeout=1, socket_timeout=1)


@app.get("/health/live", tags=["health"])
def liveness() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/ready", tags=["health"])
async def readiness(current: Annotated[Settings, Depends(get_settings)]) -> JSONResponse:
    if not current.enabled:
        return JSONResponse({"status": "ok", "mode": "disabled"})
    mode = "provider" if current.gemini_enabled or current.groq_enabled else "deterministic"
    client = None
    try:
        # Every chat request claims a replay nonce, so Redis is required.
        client = redis_client(current.provider_budget_redis_url.get_secret_value())
        async with asyncio.timeout(2):
            await client.ping()
    except Exception:
        # The exception text may carry the connection URL; never return it.
        return JSONResponse(
            {"status": "not_ready", "mode": mode, "redis": "unavailable"}, status_code=503
        )
    finally:
        if client is not None:
            await client.aclose()
    return JSONResponse({"status": "ok", "mode": mode, "redis": "ok"})
