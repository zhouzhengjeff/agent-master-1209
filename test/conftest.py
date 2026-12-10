# test/conftest.py
import pytest
import pytest_asyncio
from sqlalchemy import select, insert
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from httpx import AsyncClient, ASGITransport

from src.core.base_model import Base
# 注册全部 ORM 表（与 init_data.py 同样的清单）
import src.modules.provider.model  # noqa: F401
import src.modules.model.model     # noqa: F401
import src.modules.prompt.model    # noqa: F401
import src.modules.knowledge.model # noqa: F401
import src.modules.tool.model      # noqa: F401
import src.modules.agent.model     # noqa: F401
from src.modules.user.model import User, user_roles
from src.modules.role.model import Role, role_permissions
from src.modules.permission.model import Permission
from src.utils.password_utils import hash_password

import src.main as _main_mod  # 仅取 create_app，不共用其模块级 app


@pytest_asyncio.fixture
async def session_factory():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    await engine.dispose()


async def _make_user(sf, username: str, password: str = "pw-123456",
                     is_superuser: bool = False) -> User:
    async with sf() as s:
        u = User(username=username, email=f"{username}@test.local",
                 hashed_password=hash_password(password), is_superuser=is_superuser)
        s.add(u)
        await s.commit()
        await s.refresh(u)
        return u


async def _make_role(sf, code: str, name: str, permission_codes: list[str]) -> Role:
    async with sf() as s:
        existing = {p.code: p for p in (await s.execute(select(Permission))).scalars()}
        for pc in permission_codes:
            if pc not in existing:
                p = Permission(code=pc, name=pc, description=None)
                s.add(p)
                existing[pc] = p
                await s.flush()
        role = Role(code=code, name=name, description=None,
                    permissions=[existing[pc] for pc in permission_codes])
        s.add(role)
        await s.commit()
        await s.refresh(role)
        return role


async def _assign_role(sf, user: User, role: Role) -> None:
    from sqlalchemy import insert
    async with sf() as s:
        await s.execute(insert(user_roles).values(user_id=user.id, role_id=role.id))
        await s.commit()


async def _login_headers(client, username: str, password: str) -> dict:
    """经由真实登录链路取 Bearer 头；验证码从 fakeredis 实例直接读取"""
    from src.infra.redis_cache import _redis_client
    cap = (await client.get("/api/v1/captcha")).json()["data"]
    code = await _redis_client.get(f"captcha:{cap['key']}")
    resp = await client.post("/api/v1/auth/login", json={
        "username": username, "password": password,
        "captcha_key": cap["key"], "captcha_code": code})
    token = resp.json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def client(session_factory):
    from src.infra.database import get_db
    app = _main_mod.create_app()
    async def _override():
        async with session_factory() as s:
            yield s
    app.dependency_overrides[get_db] = _override
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as c:
        yield c
    app.dependency_overrides.clear()