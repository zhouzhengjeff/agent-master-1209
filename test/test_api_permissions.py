import pytest
from test.conftest import _make_user, _make_role, _assign_role, _login_headers
from src.core.deps import get_current_user
from src.core.permissions_catalog import ALL_PERMISSION_CODES

VIEWER_CODES = {f"{m}:read" for m in
                ("agent", "provider", "model", "prompt", "knowledge", "tool",
                 "conversation", "analytics")}

async def _role_headers(client, sf, username, role_code, codes, superuser=False):
    u = await _make_user(sf, username, "pw-123456", is_superuser=superuser)
    if codes or not superuser:
        r = await _make_role(sf, role_code, role_code, codes)
        await _assign_role(sf, u, r)
    return await _login_headers(client, username, "pw-123456")

async def check_route_matrix(client, session_factory, routes):
    """routes: list[(method, path, required_code)]；path 用不存在 id。"""
    viewer = await _role_headers(client, session_factory, f"viewer_{id(routes)}",
                                 "viewer_matrix", sorted(VIEWER_CODES))
    admin = await _role_headers(client, session_factory, f"admin_{id(routes)}",
                                "admin_matrix", [], superuser=True)
    for method, path, code in routes:
        # 1) 匿名 → 401
        resp = await client.request(method, path)
        assert resp.json()["code"] == 401, f"anon {method} {path}"
        # 2) viewer → 有编码则过门，无编码则 403
        resp = await client.request(method, path, headers=viewer)
        if code in VIEWER_CODES:
            assert resp.json().get("code") != 403, f"viewer blocked {method} {path} ({code} is read)"
        else:
            assert resp.json().get("code") == 403, f"viewer NOT blocked {method} {path}"
        # 3) admin superuser → 过门（200/404/422 均可，不得 401/403）
        resp = await client.request(method, path, headers=admin)
        assert resp.json().get("code") not in (401, 403), f"admin blocked {method} {path}"

AGENT_ROUTES = [
    ("POST", "/api/v1/agents", "agent:create"),
    ("GET", "/api/v1/agents", "agent:read"),
    ("GET", "/api/v1/agents/999999", "agent:read"),
    ("GET", "/api/v1/agents/999999/versions", "agent:read"),
    ("PUT", "/api/v1/agents/999999", "agent:update"),
    ("POST", "/api/v1/agents/999999/start", "agent:update"),
    ("POST", "/api/v1/agents/999999/stop", "agent:update"),
    ("DELETE", "/api/v1/agents/999999", "agent:delete"),
    ("POST", "/api/v1/agents/999999/publish", "agent:publish"),
    ("POST", "/api/v1/agents/999999/rollback", "agent:publish"),
]

PROVIDER_ROUTES = [
    ("POST", "/api/v1/providers", "provider:create"),
    ("GET", "/api/v1/providers", "provider:read"),
    ("GET", "/api/v1/providers/999999", "provider:read"),
    ("PUT", "/api/v1/providers/999999", "provider:update"),
    ("POST", "/api/v1/providers/999999/test", "provider:update"),
    ("DELETE", "/api/v1/providers/999999", "provider:delete"),
]

MODEL_ROUTES = [
    ("POST", "/api/v1/models", "model:create"),
    ("GET", "/api/v1/models", "model:read"),
    ("GET", "/api/v1/models/999999", "model:read"),
    ("PUT", "/api/v1/models/999999", "model:update"),
    ("DELETE", "/api/v1/models/999999", "model:delete"),
]

PROMPT_ROUTES = [
    ("POST", "/api/v1/prompts", "prompt:create"),
    ("GET", "/api/v1/prompts", "prompt:read"),
    ("GET", "/api/v1/prompts/999999", "prompt:read"),
    ("GET", "/api/v1/prompts/999999/versions", "prompt:read"),
    ("PUT", "/api/v1/prompts/999999", "prompt:update"),
    ("DELETE", "/api/v1/prompts/999999", "prompt:delete"),
    ("POST", "/api/v1/prompts/999999/publish", "prompt:publish"),
    ("POST", "/api/v1/prompts/999999/rollback", "prompt:publish"),
]

KNOWLEDGE_ROUTES = [
    ("POST", "/api/v1/knowledge-bases", "knowledge:create"),
    ("GET", "/api/v1/knowledge-bases", "knowledge:read"),
    ("GET", "/api/v1/knowledge-bases/999999", "knowledge:read"),
    ("GET", "/api/v1/knowledge-bases/999999/documents", "knowledge:read"),
    ("GET", "/api/v1/knowledge-bases/999999/documents/999999/segments", "knowledge:read"),
    ("GET", "/api/v1/knowledge-bases/999999/segments", "knowledge:read"),
    ("POST", "/api/v1/knowledge-bases/999999/retrieval-test", "knowledge:read"),
    ("PUT", "/api/v1/knowledge-bases/999999", "knowledge:update"),
    ("PUT", "/api/v1/knowledge-bases/999999/config", "knowledge:update"),
    ("POST", "/api/v1/knowledge-bases/999999/documents", "knowledge:update"),
    ("POST", "/api/v1/knowledge-bases/999999/documents/999999/retry", "knowledge:update"),
    ("PUT", "/api/v1/knowledge-bases/999999/segments/999999", "knowledge:update"),
    ("DELETE", "/api/v1/knowledge-bases/999999", "knowledge:delete"),
    ("DELETE", "/api/v1/knowledge-bases/999999/documents/999999", "knowledge:delete"),
    ("DELETE", "/api/v1/knowledge-bases/999999/segments/999999", "knowledge:delete"),
]

TOOL_ROUTES = [
    ("POST", "/api/v1/tools", "tool:create"),
    ("GET", "/api/v1/tools", "tool:read"),
    ("GET", "/api/v1/tools/999999", "tool:read"),
    ("POST", "/api/v1/tools/999999/test", "tool:read"),
    ("PUT", "/api/v1/tools/999999", "tool:update"),
    ("POST", "/api/v1/tools/999999/enable", "tool:update"),
    ("POST", "/api/v1/tools/999999/disable", "tool:update"),
    ("DELETE", "/api/v1/tools/999999", "tool:delete"),
]

USER_ROUTES = [
    ("POST", "/api/v1/users", "user:create"),
    ("GET", "/api/v1/users/search", "user:read"),
    ("GET", "/api/v1/users", "user:read"),
    ("GET", "/api/v1/users/999999", "user:read"),
    ("GET", "/api/v1/users/999999/roles", "user:read"),
    ("PUT", "/api/v1/users/999999/roles", "user:assign_roles"),
    ("DELETE", "/api/v1/users/999999", "user:delete"),
]

ROLE_ROUTES = [
    ("GET", "/api/v1/roles/search", "role:read"),
    ("GET", "/api/v1/roles/", "role:read"),
    ("GET", "/api/v1/roles/999999", "role:read"),
    ("POST", "/api/v1/roles", "role:create"),
    ("PUT", "/api/v1/roles/999999", "role:update"),
    ("DELETE", "/api/v1/roles/999999", "role:delete"),
    ("PUT", "/api/v1/roles/999999/permissions", "role:assign_permissions"),
]

PERMISSION_ROUTES = [
    ("GET", "/api/v1/permissions/search", "permission:read"),
    ("GET", "/api/v1/permissions/", "permission:read"),
    ("GET", "/api/v1/permissions/999999", "permission:read"),
    ("POST", "/api/v1/permissions", "permission:create"),
    ("PUT", "/api/v1/permissions/999999", "permission:update"),
    ("DELETE", "/api/v1/permissions/999999", "permission:delete"),
]

@pytest.mark.asyncio
async def test_agent_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, AGENT_ROUTES)

@pytest.mark.asyncio
async def test_provider_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, PROVIDER_ROUTES)

@pytest.mark.asyncio
async def test_model_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, MODEL_ROUTES)

@pytest.mark.asyncio
async def test_prompt_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, PROMPT_ROUTES)

@pytest.mark.asyncio
async def test_knowledge_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, KNOWLEDGE_ROUTES)

@pytest.mark.asyncio
async def test_tool_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, TOOL_ROUTES)

@pytest.mark.asyncio
async def test_user_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, USER_ROUTES)
    # 额外断言：/me 和 /me/permissions 仅需登录
    viewer = await _role_headers(client, session_factory, "viewer_user",
                                 "viewer_user", sorted(VIEWER_CODES))
    admin = await _role_headers(client, session_factory, "admin_user",
                                "admin_user", [], superuser=True)
    for path in ("/api/v1/users/me", "/api/v1/users/me/permissions"):
        # 匿名 → 401
        resp = await client.get(path)
        assert resp.json()["code"] == 401, f"anon GET {path}"
        # viewer → 200 (不受矩阵约束)
        resp = await client.get(path, headers=viewer)
        assert resp.json().get("code") == 200, f"viewer blocked GET {path}"
        # admin → 200
        resp = await client.get(path, headers=admin)
        assert resp.json().get("code") == 200, f"admin blocked GET {path}"

@pytest.mark.asyncio
async def test_role_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, ROLE_ROUTES)

@pytest.mark.asyncio
async def test_permission_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, PERMISSION_ROUTES)


# Task 10: 全路由守护测试（防漏挂）
PUBLIC_PATHS = {("POST", "/api/v1/auth/login"), ("GET", "/api/v1/captcha"),
                ("POST", "/api/v1/captcha")}
LOGIN_ONLY_PATHS = {("GET", "/api/v1/users/me"), ("GET", "/api/v1/users/me/permissions")}
HEALTH_PATH = {("GET", "/health")}


def _collect_permission_deps(dependant):
    """递归收集 dependant 树中的 _required_permissions 与 get_current_user 标记"""
    found_codes, found_login = [], False
    for sub in dependant.dependencies:
        codes = getattr(sub.call, "_required_permissions", None)
        if codes:
            found_codes.extend(codes)
        if sub.call is get_current_user:
            found_login = True
        c2, l2 = _collect_permission_deps(sub)
        found_codes.extend(c2)
        found_login = found_login or l2
    return found_codes, found_login


@pytest.fixture
def app_for_guard():
    import src.main
    yield src.main.create_app()


def test_every_api_route_declares_permission(app_for_guard):
    missing = []
    for route in app_for_guard.routes:
        if not getattr(route, "path", "").startswith("/api/v1"):
            continue
        # Get the first method (some routes may have multiple methods)
        methods = list(getattr(route, "methods", set()))
        if not methods:
            continue
        method = methods[0]
        key = (method, route.path)
        if key in PUBLIC_PATHS or key in LOGIN_ONLY_PATHS or key in HEALTH_PATH:
            continue
        codes, login = _collect_permission_deps(route.dependant)
        if key in LOGIN_ONLY_PATHS:
            if not login:
                missing.append(key)
            continue
        if not codes:
            missing.append(key)
    assert missing == [], f"未挂权限的路由: {missing}"


def test_all_required_permissions_in_catalog(app_for_guard):
    """所有出现的 _required_permissions 编码必须 ⊆ 51 目录"""
    bad = []
    for route in app_for_guard.routes:
        if not getattr(route, "path", "").startswith("/api/v1"):
            continue
        methods = list(getattr(route, "methods", set()))
        if not methods:
            continue
        method = methods[0]
        key = (method, route.path)
        if key in PUBLIC_PATHS or key in LOGIN_ONLY_PATHS or key in HEALTH_PATH:
            continue
        codes, _ = _collect_permission_deps(route.dependant)
        for code in codes:
            if code not in ALL_PERMISSION_CODES:
                bad.append((key, code))
    assert bad == [], f"目录外编码: {bad}"