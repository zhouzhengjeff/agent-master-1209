import pytest
from src.core.permissions_catalog import ALL_PERMISSION_CODES


@pytest.mark.asyncio
async def test_health_smoke(client):
    assert (await client.get("/health")).json() == {"status": "ok"}


@pytest.mark.asyncio
async def test_get_user_permission_codes_union(session_factory):
    from test.conftest import _make_user, _make_role, _assign_role
    from src.core.deps import get_user_permission_codes
    from src.modules.user.model import User

    u = await _make_user(session_factory, "op1")
    r1 = await _make_role(session_factory, "r1", "角色1", ["agent:read", "agent:create"])
    r2 = await _make_role(session_factory, "r2", "角色2", ["agent:read", "conversation:read"])
    await _assign_role(session_factory, u, r1)
    await _assign_role(session_factory, u, r2)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        perms = await get_user_permission_codes(s, user)
    assert perms == {"agent:read", "agent:create", "conversation:read"}


@pytest.mark.asyncio
async def test_get_user_permission_codes_empty_for_user_without_roles(session_factory):
    from test.conftest import _make_user
    from src.core.deps import get_user_permission_codes
    from src.modules.user.model import User

    u = await _make_user(session_factory, "lonely")
    async with session_factory() as s:
        user = await s.get(User, u.id)
        assert await get_user_permission_codes(s, user) == set()


@pytest.mark.asyncio
async def test_get_user_permission_codes_superuser_returns_full_catalog(session_factory):
    from test.conftest import _make_user
    from src.core.deps import get_user_permission_codes
    from src.modules.user.model import User

    u = await _make_user(session_factory, "root", is_superuser=True)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        assert await get_user_permission_codes(s, user) == set(ALL_PERMISSION_CODES)


@pytest.mark.asyncio
async def test_require_permissions_allows_holder(session_factory):
    from test.conftest import _make_user, _make_role, _assign_role
    from src.core.deps import require_permissions
    from src.modules.user.model import User

    u = await _make_user(session_factory, "op2")
    r = await _make_role(session_factory, "r3", "角色3", ["agent:delete"])
    await _assign_role(session_factory, u, r)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        checker = require_permissions("agent:delete")
        result = await checker(user=user, db=s)
        assert result.id == u.id


@pytest.mark.asyncio
async def test_require_permissions_raises_403(session_factory):
    from test.conftest import _make_user
    from src.core.deps import require_permissions
    from src.core.exceptions import BizException
    from src.modules.user.model import User

    u = await _make_user(session_factory, "op3")
    async with session_factory() as s:
        user = await s.get(User, u.id)
        with pytest.raises(BizException) as ei:
            await require_permissions("agent:delete")(user=user, db=s)
        assert ei.value.code == 403 and ei.value.message == "无权限"


@pytest.mark.asyncio
async def test_require_permissions_multi_codes_are_AND(session_factory):
    from test.conftest import _make_user, _make_role, _assign_role
    from src.core.deps import require_permissions
    from src.core.exceptions import BizException
    from src.modules.user.model import User

    u = await _make_user(session_factory, "op4")
    r = await _make_role(session_factory, "r4", "角色4", ["agent:read"])
    await _assign_role(session_factory, u, r)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        with pytest.raises(BizException) as ei:
            await require_permissions("agent:read", "agent:delete")(user=user, db=s)
        assert ei.value.code == 403


@pytest.mark.asyncio
async def test_require_permissions_superuser_bypass(session_factory):
    from test.conftest import _make_user
    from src.core.deps import require_permissions
    from src.modules.user.model import User

    u = await _make_user(session_factory, "root2", is_superuser=True)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        assert (await require_permissions("settings:update")(user=user, db=s)).id == u.id


def test_require_permissions_records_codes_on_checker_for_guard_test():
    from src.core.deps import require_permissions

    checker = require_permissions("agent:read", "agent:create")
    assert checker._required_permissions == ("agent:read", "agent:create")