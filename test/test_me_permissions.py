import pytest
from src.core.permissions_catalog import ALL_PERMISSION_CODES
from test.conftest import _make_user, _make_role, _assign_role, _login_headers


@pytest.mark.asyncio
async def test_me_permissions_returns_union_for_normal_user(client, session_factory):
    u = await _make_user(session_factory, "opx", "pw-123456")
    r = await _make_role(session_factory, "rx", "角色X", ["agent:read", "conversation:read"])
    await _assign_role(session_factory, u, r)
    headers = await _login_headers(client, "opx", "pw-123456")
    body = (await client.get("/api/v1/users/me/permissions", headers=headers)).json()
    assert body["code"] == 200
    assert set(body["data"]["permissions"]) == {"agent:read", "conversation:read"}


@pytest.mark.asyncio
async def test_me_permissions_superuser_gets_full_catalog(client, session_factory):
    await _make_user(session_factory, "rootx", "pw-123456", is_superuser=True)
    headers = await _login_headers(client, "rootx", "pw-123456")
    body = (await client.get("/api/v1/users/me/permissions", headers=headers)).json()
    assert body["data"]["permissions"] == ALL_PERMISSION_CODES   # 全目录且保持目录顺序


@pytest.mark.asyncio
async def test_me_permissions_requires_login(client):
    body = (await client.get("/api/v1/users/me/permissions")).json()
    assert body["code"] == 401


@pytest.mark.asyncio
async def test_me_permissions_not_swallowed_by_user_id_route(client, session_factory):
    # 路由顺序守护：/users/me/permissions 不得被 GET /users/{user_id} 捕获（否则 422/业务错误）
    await _make_user(session_factory, "opsy", "pw-123456")
    headers = await _login_headers(client, "opsy", "pw-123456")
    resp = await client.get("/api/v1/users/me/permissions", headers=headers)
    assert resp.status_code == 200
    assert resp.json()["code"] == 200