# 权限内核（permission-core-backend）计划书

> **For agentic workers:** REQUIRED SUB-SKILL: 用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐任务实现本计划。步骤用 `- [ ]` 复选框。**必须同时携带** `docs/prd/PROJECT_SPEC_V2.md` 与 `docs/design/plans/overview-plan.md`（§5 契约、§7 Review Focus 以 overview 为准）。

**Goal：** 交付后端授权内核——51 条权限目录常量、每请求实时权限聚合、`require_permissions` 校验工厂、`GET /users/me/permissions` 下发接口，以及供其余计划书复用的测试基建（conftest）。

**Architecture：** 在 `src/core/deps.py` 增加聚合函数与校验工厂，依赖链 `require_permissions → get_current_user → get_db`；权限下发接口挂在 user 模块。不改任何业务路由（挂接属于 api-permission-wiring 计划书），不改 schema 之外的模型，无 alembic 迁移。

**Tech Stack：** FastAPI 0.135、SQLAlchemy 2.0 async（测试用 `sqlite+aiosqlite:///:memory:`）、Pydantic v2、pytest 9 + pytest-asyncio 1.3 + httpx（`ASGITransport`）。

**Spec：** `docs/prd/PROJECT_SPEC_V2.md` §5.5、§5.6、§6。

**执行依赖：** 无前置计划书（第一份执行）。产物被 seed-data 与 api-permission-wiring 计划书消费。

## Global Constraints

见 overview-plan.md §3（全部适用）。本计划书额外强调：

- 聚合**每请求实时**执行：不写 JWT、不做登录快照、不做缓存。
- `GET /users/me/permissions` 必须声明在 `GET /users/{user_id}` 之前（user/api.py 中紧跟 `/me`）。
- 权限目录测试断言逐字对照 PRD §5.3（51 条、编码格式、名称）。
- 无 schema 变更；`User`/`Role`/`Permission` 模型不动。

## File Structure

| 文件 | 职责 |
|------|------|
| Create `src/core/permissions_catalog.py` | 51 条权限目录常量（后端唯一来源），供种子与守护测试引用 |
| Create `test/conftest.py` | 内存库 engine/session/client fixtures、造数 helpers（用户/角色/权限/登录） |
| Create `test/test_permissions_catalog.py` | 目录完整性测试 |
| Create `test/test_permissions.py` | 聚合与 require_permissions 单元测试 |
| Create `test/test_me_permissions.py` | 下发接口测试 |
| Modify `src/core/deps.py` | 新增 `get_user_permission_codes`、`require_permissions` |
| Modify `src/modules/user/schema.py` | 新增 `PermissionsRead`；`UserRead` 加 `is_superuser` |
| Modify `src/modules/user/api.py` | 新增 `GET /users/me/permissions`（/me 之后、/{user_id} 之前） |

## 用例详细设计

### UC-C01 权限聚合与校验（内核管线）

接口交互（内部函数级）：

| 步骤 | 调用 | 输入 | 输出 |
|------|------|------|------|
| 1 | FastAPI 路由 `dependencies=[Depends(require_permissions(*codes))]` | HTTP 请求 + Bearer | 触发 checker |
| 2 | `get_current_user`（现状不变） | token | `User`（`is_active` 校验；失败 BizException 401） |
| 3 | `get_user_permission_codes(db, user)` | User | `set[str]`：`is_superuser` → 全目录；否则两条显式查询（user→role ids→permission codes，经 user_roles/role_permissions 联查），**不迭代懒加载关系属性** |
| 4 | 判定 | `codes ⊆ perms` | 放行（返回 User）或 `BizException(403, "无权限")` |

```mermaid
sequenceDiagram
    participant R as 受保护路由
    participant C as checker(require_permissions)
    participant CU as get_current_user
    participant AG as get_user_permission_codes
    participant D as SQLite
    R->>C: Depends 触发
    C->>CU: Depends
    CU-->>C: User 或 BizException(401)
    C->>AG: (db, user)
    alt is_superuser
        AG-->>C: set(ALL_PERMISSION_CODES)
    else 普通用户
        AG->>D: SELECT user_roles.role_id WHERE user_id=:uid
        AG->>D: SELECT permissions.code JOIN role_permissions ON ... WHERE role_id IN (:rids)
        AG-->>C: 并集去重 set[str]
    end
    alt codes 全部命中
        C-->>R: User（放行）
    else 缺失
        C-->>R: raise BizException(403,"无权限") → HTTP200+{"code":403}
    end
```

### UC-C02 权限下发 GET /users/me/permissions

| 项 | 内容 |
|----|------|
| 方法与路径 | `GET /api/v1/users/me/permissions`（仅需登录，无权限编码） |
| 请求 | `Authorization: Bearer <token>` |
| 成功响应 | HTTP 200 `{"code":200,"message":"success","data":{"permissions":["agent:read",...]}}`（超管 = 全 51 条） |
| 失败 | 未登录 → `{"code":401,...}` |
| 排序 | 按 PRD §5.3 目录顺序输出（便于前端 diff 与测试断言） |

## Review Focus

全局 6 条见 overview §7；本模块重点承接：

- **#2 懒加载陷阱**：`test_get_user_permission_codes_union` 用全新 session 造数后**立即**在另一 session 调用聚合，确保不依赖 `user.roles[*].permissions` 懒加载（overview 契约已禁止）。
- **#3 路由顺序**：`test_me_permissions.py` 断言 `GET /users/me/permissions` 返回 200 而非 `/{user_id}` 的 422。
- 补充：**空角色用户**聚合返回空集且任何受保护接口 403（`test_get_user_permission_codes_empty_for_user_without_roles`）。

---

### Task 1: 测试基建（conftest）+ 权限目录常量

**Files:**
- Create: `test/conftest.py`
- Create: `src/core/permissions_catalog.py`
- Test: `test/test_permissions_catalog.py`

**Interfaces:**
- Consumes: 既有 `src.core.base_model.Base`、各模块 model（import 即注册表）、`src.main.create_app`、`src.infra.database.get_db`、`src.infra.redis_cache._redis_client`。
- Produces: fixtures `session_factory`、`client`；helpers `_make_user/_make_role/_assign_role/_login_headers`（Task 2-5 与 api-permission-wiring、seed 计划书全部复用）；`PERMISSION_CATALOG: list[tuple[str, str, str]]`、`ALL_PERMISSION_CODES: list[str]`。

- [ ] **Step 1: 写失败测试** `test/test_permissions_catalog.py`

```python
import re
import pytest
from src.core.permissions_catalog import PERMISSION_CATALOG, ALL_PERMISSION_CODES

def test_catalog_has_51_unique_codes():
    assert len(PERMISSION_CATALOG) == 51
    codes = [c for c, _, _ in PERMISSION_CATALOG]
    assert len(set(codes)) == 51
    assert ALL_PERMISSION_CODES == codes

def test_catalog_code_format_module_action_no_wildcard():
    for code, _, _ in PERMISSION_CATALOG:
        assert re.fullmatch(r"[a-z_]+:[a-z_]+", code), code
        assert "*" not in code

def test_catalog_contains_anchor_entries():
    codes = set(ALL_PERMISSION_CODES)
    for anchor in ("agent:read", "agent:publish", "user:assign_roles",
                   "role:assign_permissions", "api_key:read", "settings:update",
                   "analytics:read", "prompt:publish", "knowledge:update", "alert:manage"):
        assert anchor in codes

def test_catalog_module_counts():
    # PRD 5.3: 业务 28 条 + 系统 23 条；按前缀统计
    from collections import Counter
    counter = Counter(code.split(":")[0] for code in ALL_PERMISSION_CODES)
    assert counter == Counter({"agent": 5, "provider": 4, "model": 4, "prompt": 5,
                               "knowledge": 4, "tool": 4, "conversation": 1, "analytics": 1,
                               "user": 5, "role": 5, "permission": 4, "api_key": 4,
                               "audit": 1, "alert": 2, "settings": 2})
```

- [ ] **Step 2: 运行确认失败** — Run: `pytest test/test_permissions_catalog.py -v`；Expected: ModuleNotFoundError（`src.core.permissions_catalog` 不存在）。

- [ ] **Step 3: 实现 `src/core/permissions_catalog.py`** — 两个常量：`PERMISSION_CATALOG` 为 51 个 `(code, name, description)` 元组，**逐字转录 PRD §5.3 两张表**（业务 28 条在前、系统 23 条在后，保持 PRD 行序——下发排序以此为准）；`ALL_PERMISSION_CODES = [c for c, _, _ in PERMISSION_CATALOG]`。模块顶部注释注明权威来源 `docs/prd/PROJECT_SPEC_V2.md §5.3`。

- [ ] **Step 4: 实现 `test/conftest.py`**（共享基建，一次性给出；无独立测试周期，由 Step 5 冒烟验证）

```python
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
        s.add(u); await s.commit(); await s.refresh(u)
        return u

async def _make_role(sf, code: str, name: str, permission_codes: list[str]) -> Role:
    async with sf() as s:
        existing = {p.code: p for p in (await s.execute(select(Permission))).scalars()}
        for pc in permission_codes:
            if pc not in existing:
                p = Permission(code=pc, name=pc, description=None)
                s.add(p); existing[pc] = p
                await s.flush()
        role = Role(code=code, name=name, description=None,
                    permissions=[existing[pc] for pc in permission_codes])
        s.add(role); await s.commit(); await s.refresh(role)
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
```

- [ ] **Step 5: 运行测试全绿（含冒烟）** — Run: `pytest test/test_permissions_catalog.py -v`；Expected: 5 PASS。再加冒烟：在 `test/test_permissions.py` 先写入 `@pytest.mark.asyncio async def test_health_smoke(client): assert (await client.get("/health")).json() == {"status": "ok"}`，Run: `pytest test/test_permissions.py -v`；Expected: PASS（验证 client fixture 可用）。

- [ ] **Step 6: 提交**（消息由用户指定）

```bash
git add src/core/permissions_catalog.py test/conftest.py test/test_permissions_catalog.py test/test_permissions.py
git commit -m "<用户指定的单行中文摘要，例如：RBAC权限目录常量与测试基建>"
```

---

### Task 2: 权限聚合函数 get_user_permission_codes

**Files:**
- Modify: `src/core/deps.py`
- Test: `test/test_permissions.py`（追加）

**Interfaces:**
- Consumes: Task 1 的 `session_factory`、`_make_user/_make_role/_assign_role`；`ALL_PERMISSION_CODES`。
- Produces: `async def get_user_permission_codes(db: AsyncSession, user: User) -> set[str]`（overview 契约 §5.1）。

- [ ] **Step 1: 写失败测试**（追加到 `test/test_permissions.py`）

```python
import pytest
from src.core.deps import get_user_permission_codes
from src.core.permissions_catalog import ALL_PERMISSION_CODES
from src.modules.user.model import User
from test.conftest import _make_user, _make_role, _assign_role   # conftest 只自动注入 fixtures，helpers 需显式 import

@pytest.mark.asyncio
async def test_get_user_permission_codes_union(session_factory):
    u = await _make_user(session_factory, "op1")
    r1 = await _make_role(session_factory, "r1", "角色1", ["agent:read", "agent:create"])
    r2 = await _make_role(session_factory, "r2", "角色2", ["agent:read", "conversation:read"])
    await _assign_role(session_factory, u, r1); await _assign_role(session_factory, u, r2)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        perms = await get_user_permission_codes(s, user)
    assert perms == {"agent:read", "agent:create", "conversation:read"}

@pytest.mark.asyncio
async def test_get_user_permission_codes_empty_for_user_without_roles(session_factory):
    u = await _make_user(session_factory, "lonely")
    async with session_factory() as s:
        user = await s.get(User, u.id)
        assert await get_user_permission_codes(s, user) == set()

@pytest.mark.asyncio
async def test_get_user_permission_codes_superuser_returns_full_catalog(session_factory):
    u = await _make_user(session_factory, "root", is_superuser=True)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        assert await get_user_permission_codes(s, user) == set(ALL_PERMISSION_CODES)
```

- [ ] **Step 2: 运行确认失败** — Run: `pytest test/test_permissions.py -v`；Expected: ImportError（`get_user_permission_codes` 未定义），Step 5 的 smoke 仍 PASS。

- [ ] **Step 3: 实现**（`src/core/deps.py`；查询算法如下，其余自写；注意 Review Focus #2——不得读 `user.roles[i].permissions`）

```python
async def get_user_permission_codes(db: AsyncSession, user: User) -> set[str]:
    if user.is_superuser:
        return set(ALL_PERMISSION_CODES)
    # 查询一：用户的角色 id 集合（select user_roles.role_id where user_id=...）
    # 角色 id 为空 → 返回 set()
    # 查询二：SELECT DISTINCT permissions.code
    #          FROM permissions JOIN role_permissions ON role_permissions.permission_id = permissions.id
    #          WHERE role_permissions.role_id IN (:role_ids)
    # 返回 set[str]
```

- [ ] **Step 4: 运行确认通过** — Run: `pytest test/test_permissions.py -v`；Expected: 全部 PASS（含 smoke）。

- [ ] **Step 5: 提交**

```bash
git add src/core/deps.py test/test_permissions.py
git commit -m "<用户指定摘要>"
```

---

### Task 3: 校验工厂 require_permissions

**Files:**
- Modify: `src/core/deps.py`
- Test: `test/test_permissions.py`（追加）

**Interfaces:**
- Consumes: Task 2 `get_user_permission_codes`、既有 `get_current_user`、`BizException`。
- Produces: `def require_permissions(*codes: str)` → 返回 checker（可作 `Depends`；签名 `checker(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> User`；属性 `_required_permissions: tuple[str, ...]`）——overview 契约 §5.1，wiring 计划书全量复用。

- [ ] **Step 1: 写失败测试**

```python
import pytest
from src.core.deps import require_permissions
from src.core.exceptions import BizException
from src.modules.user.model import User
from test.conftest import _make_user, _make_role, _assign_role

@pytest.mark.asyncio
async def test_require_permissions_allows_holder(session_factory):
    u = await _make_user(session_factory, "op2")
    r = await _make_role(session_factory, "r3", "角色3", ["agent:delete"])
    await _assign_role(session_factory, u, r)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        checker = require_permissions("agent:delete")
        result = await checker(user=user, db=s)   # 直接调用：Depends 默认值被实参覆盖
        assert result.id == u.id

@pytest.mark.asyncio
async def test_require_permissions_raises_403(session_factory):
    u = await _make_user(session_factory, "op3")   # 无任何角色
    async with session_factory() as s:
        user = await s.get(User, u.id)
        with pytest.raises(BizException) as ei:
            await require_permissions("agent:delete")(user=user, db=s)
        assert ei.value.code == 403 and ei.value.message == "无权限"

@pytest.mark.asyncio
async def test_require_permissions_multi_codes_are_AND(session_factory):
    u = await _make_user(session_factory, "op4")
    r = await _make_role(session_factory, "r4", "角色4", ["agent:read"])
    await _assign_role(session_factory, u, r)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        with pytest.raises(BizException) as ei:      # AND 语义：缺一即 403
            await require_permissions("agent:read", "agent:delete")(user=user, db=s)
        assert ei.value.code == 403

@pytest.mark.asyncio
async def test_require_permissions_superuser_bypass(session_factory):
    u = await _make_user(session_factory, "root2", is_superuser=True)
    async with session_factory() as s:
        user = await s.get(User, u.id)
        assert (await require_permissions("settings:update")(user=user, db=s)).id == u.id

def test_require_permissions_records_codes_on_checker_for_guard_test():
    checker = require_permissions("agent:read", "agent:create")
    assert checker._required_permissions == ("agent:read", "agent:create")
```

- [ ] **Step 2: 运行确认失败** — Run: `pytest test/test_permissions.py -v`；Expected: ImportError（`require_permissions` 未定义）。

- [ ] **Step 3: 实现**（`src/core/deps.py`）：闭包工厂——`def require_permissions(*codes: str): async def checker(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> User: perms = await get_user_permission_codes(db, user); if not set(codes) <= perms: raise BizException(code=403, message="无权限"); return user`；`checker._required_permissions = tuple(codes)`；返回 checker。

- [ ] **Step 4: 运行确认通过** — Run: `pytest test/test_permissions.py -v`；Expected: 全 PASS。

- [ ] **Step 5: 提交**

```bash
git add src/core/deps.py test/test_permissions.py
git commit -m "<用户指定摘要>"
```

---

### Task 4: 权限下发接口 GET /users/me/permissions（含 Schema）

**Files:**
- Modify: `src/modules/user/schema.py`（新增 `PermissionsRead`；`UserRead` 新增 `is_superuser: bool`）
- Modify: `src/modules/user/api.py`（新增接口，位置：`get_current_user`(/me) 之后、`/{user_id}` 之前）
- Test: `test/test_me_permissions.py`

**Interfaces:**
- Consumes: Task 2 `get_user_permission_codes`、Task 1 `client`/`_login_headers`/造数 helpers。
- Produces: `GET /api/v1/users/me/permissions` → `ResponseSchema[PermissionsRead]`（overview 契约 §5.1；前端计划书与 wiring 守护测试复用）；`UserRead.is_superuser`（前端展示与登录用户信息用）。

- [ ] **Step 1: 写失败测试** `test/test_me_permissions.py`

```python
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
```

- [ ] **Step 2: 运行确认失败** — Run: `pytest test/test_me_permissions.py -v`；Expected: 404（路由不存在）。

- [ ] **Step 3: 实现 Schema**：`src/modules/user/schema.py` 新增 `class PermissionsRead(BaseModel): permissions: list[str]`；`UserRead` 增加 `is_superuser: bool`（`from_attributes` 已开启，自动取 ORM 字段）。

- [ ] **Step 4: 实现接口**：`src/modules/user/api.py`，紧跟现有 `/me` 端点之后：

```python
@router.get("/me/permissions", response_model=ResponseSchema[PermissionsRead],
            summary="获取当前用户权限编码列表")
async def get_my_permissions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    codes = await get_user_permission_codes(db, current_user)
    ordered = [c for c in ALL_PERMISSION_CODES if c in codes]   # 超管即全目录原序
    return ResponseSchema(data=PermissionsRead(permissions=ordered))
```

- [ ] **Step 5: 运行确认通过** — Run: `pytest test/test_me_permissions.py -v`；Expected: 4 PASS。

- [ ] **Step 6: 全量回归** — Run: `pytest test/ -v`；Expected: 除既有已知失败 2 个（`test_jwt.py::test_my_token`、`test_file_uploader.py::test_upload`，由 wiring 计划书 Task 修复）外全部 PASS；确认新测试文件全绿。

- [ ] **Step 7: 提交**

```bash
git add src/modules/user/schema.py src/modules/user/api.py test/test_me_permissions.py
git commit -m "<用户指定摘要>"
```

---

## 完成判据（DoD）

- `pytest test/test_permissions_catalog.py test/test_permissions.py test/test_me_permissions.py` 全绿。
- 契约产物名与 overview §5.1 完全一致：`get_user_permission_codes`、`require_permissions`（含 `_required_permissions`）、`PermissionsRead`、`UserRead.is_superuser`、`PERMISSION_CATALOG`、`ALL_PERMISSION_CODES`。
- 未改动任何业务模块 api.py 的既有路由（挂接是下一份计划书的事）。
- 浏览器手验（开发服务器 `uvicorn src.main:app --port 8080 --reload`）：登录 `admin/123456` 后 `GET /api/v1/users/me/permissions` 返回 51 条——为 seed 计划书的就绪信号。
