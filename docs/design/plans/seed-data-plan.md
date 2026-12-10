# 种子数据（seed-data）计划书

> **For agentic workers:** REQUIRED SUB-SKILL: 用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐任务实现。步骤用 `- [ ]` 复选框。**必须同时携带** `docs/prd/PROJECT_SPEC_V2.md` 与 `docs/design/plans/overview-plan.md`。

**Goal：** 把 `init_data.py` 的认证种子从"12 条粗粒度权限 + 2 角色 + 1 账号"重建为权威口径——51 条权限、3 角色（admin/operator/viewer）、3 演示账号，并提供 `--force-auth` 强制重建入口使既有 `chenguang.db` 可升级到新权限目录。

**Architecture：** 仅重写 `init_data.py` 的 `seed_auth`（权限/角色/演示账号）与 CLI 入口；业务演示数据种子（providers/models/prompts/knowledge/tools/agents）逻辑不动。权限目录从 `src.core.permissions_catalog.ALL_PERMISSION_CODES` 导入，杜绝第三份拷贝。

**Tech Stack：** Python 3.13、SQLAlchemy 2.0 async、argparse、pytest + pytest-asyncio（复用 permission-core-backend 计划书 Task 1 的 conftest fixtures）。

**Spec：** `docs/prd/PROJECT_SPEC_V2.md` §5.3、§5.4、§6、§7.9。

**执行依赖：** 前置：permission-core-backend-plan.md（`PERMISSION_CATALOG`/`ALL_PERMISSION_CODES`、`test/conftest.py` 的 `session_factory` 与造数 helpers）。可与 api-permission-wiring 计划书并行。

## Global Constraints

见 overview-plan.md §3。本计划书额外强调：

- 权限/角色/账号定义逐字对照 PRD §5.3/§5.4：51 条目录、operator = 20 条（业务 6 模块 read/create/update 共 18 + `conversation:read` + `analytics:read`，不含 publish/delete/系统编码）、viewer = 8 条 read。
- 演示账号：`admin/123456`（`is_superuser=True`，email `admin@example.com`）、`operator/111111`、`viewer/111111`。
- 非 force 模式下保持现状幂等语义：users 表非空则 auth 种子整体跳过（既有库不受误伤）。
- force 模式**不得**删除用户或业务演示数据，只重建权限目录与 3 内置角色的权限关联。
- 无 alembic 迁移（种子更新不是迁移）。

## File Structure

| 文件 | 职责 |
|------|------|
| Modify `init_data.py` | 替换 `ROLE_DEFS`/`PERM_DEFS`；重写 `seed_auth(db, force=False)`；新增 `--force-auth` CLI |
| Create `test/test_seed_auth.py` | 全新库种子、幂等、force 升级三组测试 |

## 用例详细设计

### UC-S01 全新库种子（`python init_data.py`）

| 步骤 | 操作 | 结果 |
|------|------|------|
| 1 | `Base.metadata.create_all` | 建表 |
| 2 | `seed_auth(db)`：users 表为空 → 插入 51 Permission（目录原序） | permissions=51 |
| 3 | 插入 3 Role，按 scope 写 role_permissions：admin=51、operator=20、viewer=8 | role_permissions=79 行 |
| 4 | 插入 3 User（bcrypt 哈希）+ user_roles：admin→admin 角色（且 is_superuser=True）、operator→operator、viewer→viewer | users=3 |
| 5 | 业务演示种子照旧执行（各自 count 守卫） | 演示数据不变 |

### UC-S02 既有库升级（`python init_data.py --force-auth`）

```mermaid
sequenceDiagram
    participant Ops as 运维/开发者
    participant Script as init_data.py --force-auth
    participant D as chenguang.db(旧目录)
    Ops->>Script: 执行
    Script->>D: DELETE role_permissions WHERE role_id IN (3内置角色)
    Script->>D: DELETE permissions WHERE code NOT IN (51目录)   ← 旧粗粒度编码清除
    Script->>D: UPSERT 51 Permission（缺失的插入，已有保留其 id/name）
    Script->>D: UPSERT 3 Role（code 存在则保留，补缺失）+ 重写 role_permissions(51/20/8)
    Script->>D: UPSERT 3 演示账号（缺失创建；已存在仅确保 admin 的 admin 角色与 is_superuser=True）
    Script-->>Ops: 打印各表计数
    Note over Script,D: 其他用户与业务演示数据不受影响
```

## Review Focus

- **force 误删**：`test_force_rebuild_preserves_other_users_and_business_rows`——legacy 库预置非演示用户与一条 Agent，force 后二者仍在。
- **旧编码残留**：`test_force_rebuild_replaces_legacy_codes`——`user:list`、`agent:*` 等旧编码 force 后不存在，总数恰 51。
- **误触发**：不带 `--force-auth` 且 users 非空时种子必须整体跳过（`test_seed_skipped_when_users_exist_without_force`），防止日常启动覆盖运维改过的授权。
- **operator 范围**：恰 20 条且不含 `agent:publish`/`prompt:publish`/任何 `:delete`/任何系统编码（PRD §5.4 的排除项逐一断言）。

---

### Task 1: seed_auth 重写（全新库路径）

**Files:**
- Modify: `init_data.py`（`ROLE_DEFS`、`PERM_DEFS` 替换为 `ROLE_DEFS`、`DEMO_ACCOUNTS`、角色权限 scope 计算；`seed_auth` 重写）
- Test: `test/test_seed_auth.py`

**Interfaces:**
- Consumes: `src.core.permissions_catalog.PERMISSION_CATALOG`/`ALL_PERMISSION_CODES`；conftest `session_factory`；`src.utils.password_utils.verify_password`。
- Produces: `async def seed_auth(db: AsyncSession, force: bool = False) -> None`（Task 2 与手工验收复用）。

- [ ] **Step 1: 写失败测试** `test/test_seed_auth.py`

```python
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
```

- [ ] **Step 2: 运行确认失败** — Run: `pytest test/test_seed_auth.py -v`；Expected: FAIL（旧 PERM_DEFS 只建 12 条权限、无 operator/viewer 账号）。

- [ ] **Step 3: 重写种子定义**（`init_data.py`）：删除 `PERM_DEFS`；`ROLE_DEFS` 为 3 元组 `(code, name, description)`：`("admin","管理员","系统管理员,拥有全部权限")`、`("operator","运营人员","日常业务操作人员")`、`("viewer","只读访客","仅查看的只读账号")`；新增 `DEMO_ACCOUNTS = [("admin","123456","admin@example.com",True), ("operator","111111","operator@example.com",False), ("viewer","111111","viewer@example.com",False)]`；新增 scope 函数：

```python
def _role_permission_codes(role_code: str) -> set[str]:
    # admin → set(ALL_PERMISSION_CODES)
    # operator → OPERATOR 规则（与测试 OPERATOR_EXPECTED 同源公式）
    # viewer → VIEWER 规则
```

（OPERATOR/VIEWER 规则与本任务测试的期望集合用同一集合表达式实现，避免两处漂移。）

- [ ] **Step 4: 重写 `seed_auth(db, force=False)`**：非 force 保持 `if await _count(db, User): return` 守卫；随后按目录插入 51 Permission → 按 `_role_permission_codes` 写 3 角色关联（沿用 `sa_insert(role_permissions)`）→ 按 `DEMO_ACCOUNTS` 建 3 用户并挂对应角色 → 打印 `[auth] 权限 51, 角色 3, 演示账号 3`。移除旧 `viewer_perms` 逻辑与 `ADMIN_CREDENTIALS` 常量（被 DEMO_ACCOUNTS 取代）。

- [ ] **Step 5: 运行确认通过** — Run: `pytest test/test_seed_auth.py -v`；Expected: 4 PASS。

- [ ] **Step 6: 提交**

```bash
git add init_data.py test/test_seed_auth.py
git commit -m "<用户指定摘要>"
```

---

### Task 2: --force-auth 强制重建入口（既有库升级）

**Files:**
- Modify: `init_data.py`（`seed_auth` 的 force 分支 + `main()` argparse）
- Test: `test/test_seed_auth.py`（追加）

**Interfaces:**
- Consumes: Task 1 的 `seed_auth`、`_role_permission_codes`、`ALL_PERMISSION_CODES`。
- Produces: CLI `python init_data.py --force-auth`（PRD §7.9 验收入口）；`seed_auth(db, force=True)` 语义。

- [ ] **Step 1: 写失败测试**（追加）

```python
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
        db.add(Agent(name="演示Agent", status="draft", created_by="admin"))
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
```

- [ ] **Step 2: 运行确认失败** — Run: `pytest test/test_seed_auth.py -v`；Expected：force 相关 2 个 FAIL（当前 `seed_auth` 无 force 参数或行为不符）。

- [ ] **Step 3: 实现 force 分支**（`init_data.py` 的 `seed_auth`，`force=True` 时依次执行；算法由 UC-S02 固定）：

```python
# 1. await db.execute(delete(role_permissions).where(role_permissions.c.role_id.in_(内置3角色id)))
# 2. await db.execute(delete(Permission).where(Permission.code.notin_(ALL_PERMISSION_CODES)))
# 3. 对 51 目录逐条：不存在则 insert（存在保留）
# 4. Role 按 code upsert（保留已有 id），再按 _role_permission_codes 重新 insert role_permissions
# 5. 演示账号按 username upsert：缺失则创建（DEMO_ACCOUNTS 的哈希/邮箱/superuser）；
#    已存在仅确保 admin 挂 admin 角色且 is_superuser=True（不改密码、不碰其他用户）
# 6. 打印 "[auth] force 重建完成: 权限 51, 角色权限 79, 演示账号 3"
```

- [ ] **Step 4: 实现 CLI**：`main()` 改用 `argparse`：`--force-auth`（action="store_true"，help="强制重建权限/角色/演示账号种子（既有库升级）"`）。带该 flag 时：`create_all` → `seed_auth(db, force=True)` → commit → 打印统计并返回（**不执行**业务演示种子）；不带时行为与现状完全一致。

- [ ] **Step 5: 运行确认通过** — Run: `pytest test/test_seed_auth.py -v`；Expected: 7 PASS。

- [ ] **Step 6: 真实库手工验收（PRD §7.9）**

```bash
# a) 全新库：删除/移走 chenguang.db 后
python init_data.py            # Expected: [auth] 权限 51, 角色 3, 演示账号 3
# b) 既有库升级
python init_data.py --force-auth   # Expected: force 重建完成计数；演示数据保留
# c) 登录验证三账号（后端启动后 GET /api/v1/users/me/permissions 各返回 51/20/8 条）
```

- [ ] **Step 7: 提交**

```bash
git add init_data.py test/test_seed_auth.py
git commit -m "<用户指定摘要>"
```

## 完成判据（DoD）

- `test/test_seed_auth.py` 7 测试全绿；`init_data.py` 不再含 `PERM_DEFS`/`ADMIN_CREDENTIALS`/通配符编码。
- 全新库与 `--force-auth` 两条路径按 §7.9 手工验收通过。
- operator/viewer 权限集与 PRD §5.4 逐条一致（测试公式即 PRD 集合）。
