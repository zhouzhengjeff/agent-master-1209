import pytest
from sqlalchemy import select, func
from init_data import seed_auth
from src.core.permissions_catalog import ALL_PERMISSION_CODES
from src.modules.user.model import User
from src.modules.role.model import Role
from src.modules.permission.model import Permission
from src.utils.password_utils import verify_password

OPERATOR_EXPECTED = {f"{m}:{o}" for m in
                     ("agent", "provider", "model", "prompt", "knowledge", "tool")
                     for o in ("read", "create", "update")} | {"conversation:read", "analytics:read"}
VIEWER_EXPECTED = {f"{m}:read" for m in
                   ("agent", "provider", "model", "prompt", "knowledge", "tool", "conversation", "analytics")}

async def _role_codes(db, role_code):
    from src.modules.role.model import role_permissions
    rows = await db.execute(
        select(Permission.code).join(role_permissions,
                                     role_permissions.c.permission_id == Permission.id)
        .join(Role, Role.id == role_permissions.c.role_id).where(Role.code == role_code))
    return {r[0] for r in rows}


@pytest.mark.asyncio
async def test_seed_auth_fresh_db(session_factory):
    async with session_factory() as db:
        await seed_auth(db)
        await db.commit()
        assert (await db.execute(select(func.count()).select_from(Permission))).scalar() == 51
        assert (await db.execute(select(func.count()).select_from(Role))).scalar() == 3
        assert (await db.execute(select(func.count()).select_from(User))).scalar() == 3
        assert await _role_codes(db, "admin") == set(ALL_PERMISSION_CODES)
        assert await _role_codes(db, "operator") == OPERATOR_EXPECTED            # 恰 20 条
        assert await _role_codes(db, "viewer") == VIEWER_EXPECTED                # 恰 8 条


@pytest.mark.asyncio
async def test_seed_auth_demo_accounts_credentials(session_factory):
    async with session_factory() as db:
        await seed_auth(db); await db.commit()
        admin = (await db.execute(select(User).where(User.username == "admin"))).scalar()
        operator = (await db.execute(select(User).where(User.username == "operator"))).scalar()
        viewer = (await db.execute(select(User).where(User.username == "viewer"))).scalar()
        assert admin.is_superuser is True
        assert operator.is_superuser is False and viewer.is_superuser is False
        assert verify_password("123456", admin.hashed_password)
        assert verify_password("111111", operator.hashed_password)
        assert verify_password("111111", viewer.hashed_password)


@pytest.mark.asyncio
async def test_seed_auth_idempotent(session_factory):
    async with session_factory() as db:
        await seed_auth(db); await db.commit()
    async with session_factory() as db:          # 第二次：users 非空 → 整体跳过
        await seed_auth(db); await db.commit()
        assert (await db.execute(select(func.count()).select_from(Permission))).scalar() == 51
        assert (await db.execute(select(func.count()).select_from(User))).scalar() == 3


@pytest.mark.asyncio
async def test_operator_scope_exclusions(session_factory):
    async with session_factory() as db:
        await seed_auth(db); await db.commit()
        codes = await _role_codes(db, "operator")
        assert "agent:publish" not in codes and "prompt:publish" not in codes
        assert not any(c.endswith(":delete") for c in codes)
        assert not any(c.split(":")[0] in ("user", "role", "permission", "api_key",
                                           "audit", "alert", "settings") for c in codes)


from sqlalchemy import insert, delete
from src.modules.role.model import role_permissions
from src.modules.permission.model import Permission
from src.modules.agent.model import Agent

async def _seed_legacy(session_factory):
    """模拟旧库：粗粒度权限 + 仅 admin 角色/账号 + 无关用户与业务行"""
    async with session_factory() as db:
        for code in ("user:list", "agent:*", "role:assign"):
            db.add(Permission(code=code, name=code))
        admin_role = Role(code="admin", name="管理员", description=None)
        db.add(admin_role)
        db.add(User(username="admin", email="admin@example.com",
                    hashed_password="legacy-hash", is_superuser=True))
        legacy_user = User(username="biz_user", email="biz@test.local", hashed_password="x")
        db.add(legacy_user)
        await db.flush()
        db.add(Agent(name="演示Agent", type="conversation", status="draft", created_by="admin"))
        await db.commit()


@pytest.mark.asyncio
async def test_force_rebuild_replaces_legacy_codes(session_factory):
    await _seed_legacy(session_factory)
    async with session_factory() as db:
        await seed_auth(db, force=True); await db.commit()
        codes = {c for (c,) in await db.execute(select(Permission.code))}
        assert codes == set(ALL_PERMISSION_CODES)          # 旧编码全部清除、总数 51


@pytest.mark.asyncio
async def test_force_rebuild_preserves_other_users_and_business_rows(session_factory):
    await _seed_legacy(session_factory)
    async with session_factory() as db:
        await seed_auth(db, force=True); await db.commit()
        users = {u.username for u in (await db.execute(select(User))).scalars()}
        assert {"admin", "operator", "viewer", "biz_user"} == users     # 无关用户保留
        agents = (await db.execute(select(Agent.name))).scalars().all()
        assert "演示Agent" in agents                                     # 业务演示数据保留
        admin = (await db.execute(select(User).where(User.username == "admin"))).scalar()
        assert admin.is_superuser is True


@pytest.mark.asyncio
async def test_seed_skipped_when_users_exist_without_force(session_factory):
    await _seed_legacy(session_factory)
    async with session_factory() as db:
        await seed_auth(db)          # 无 force：整体跳过
        codes = {c for (c,) in await db.execute(select(Permission.code))}
        assert codes == {"user:list", "agent:*", "role:assign"}