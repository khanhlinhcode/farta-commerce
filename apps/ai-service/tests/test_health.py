import httpx
import pytest

from app.config import Settings, get_settings
from app.main import app


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.mark.anyio
async def test_liveness() -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/health/live")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_only_health_and_internal_agent_routes_exist() -> None:
    paths = set(app.openapi()["paths"])
    assert paths == {"/health/live", "/health/ready", "/v1/chat"}


class FakeRedis:
    def __init__(self, *, fail: bool = False) -> None:
        self.fail = fail

    async def ping(self) -> bool:
        if self.fail:
            raise OSError("redis://user:secret@host is unreachable")
        return True

    async def aclose(self) -> None:
        return None


def enabled_settings() -> Settings:
    return Settings(
        enabled=True,
        gateway_shared_secret="g" * 32,
        tools_shared_secret="t" * 32,
        provider_budget_redis_url="redis://user:secret@localhost:6379/0",
    )


@pytest.mark.anyio
@pytest.mark.parametrize(
    "settings, redis, expected_status, expected_body",
    [
        (Settings(), FakeRedis(fail=True), 200, {"status": "ok", "mode": "disabled"}),
        (
            enabled_settings(),
            FakeRedis(),
            200,
            {"status": "ok", "mode": "deterministic", "redis": "ok"},
        ),
        (
            enabled_settings(),
            FakeRedis(fail=True),
            503,
            {"status": "not_ready", "mode": "deterministic", "redis": "unavailable"},
        ),
    ],
)
async def test_readiness_follows_the_required_dependency(
    monkeypatch, settings, redis, expected_status, expected_body
) -> None:
    app.dependency_overrides[get_settings] = lambda: settings
    monkeypatch.setattr("app.main.redis_client", lambda _url: redis)
    transport = httpx.ASGITransport(app=app)
    try:
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/health/ready")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == expected_status
    assert response.json() == expected_body
    assert "secret" not in response.text
