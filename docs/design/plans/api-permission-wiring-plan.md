# 接口权限挂接（api-permission-wiring）计划书

> **For agentic workers:** REQUIRED SUB-SKILL: 用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐任务实现。步骤用 `- [ ]` 复选框。**必须同时携带** `docs/prd/PROJECT_SPEC_V2.md` 与 `docs/design/plans/overview-plan.md`。

**Goal：** 把 `require_permissions` 逐一挂到 9 个既有业务模块的全部约 70 个接口（含当前无认证保护的安全缺口），规范化认证业务码为 40001–40004，并以守护测试保证 `/api/v1` 下不存在漏挂路由；顺带修复 2 个既有失败测试，使 pytest 全绿。

**Architecture：** 只在各模块 `api.py` 的路由装饰器上加 `dependencies=[Depends(require_permissions("模块:操作"))]`；需要当前用户的接口把 `Depends(get_current_user)` 替换为 `Depends(require_permissions(...))`（返回值仍是 User）。不改 service/repository/模型逻辑。挂接完成后可用守护测试枚举全部路由依赖验证覆盖率。

**Tech Stack：** FastAPI、pytest + pytest-asyncio + httpx（复用 permission-core-backend 计划书 Task 1 的 conftest）。

**Spec：** `docs/prd/PROJECT_SPEC_V2.md` §5.1、§5.5、§5.10、§6、§7.3/7.7。

**执行依赖：** 前置：permission-core-backend-plan.md（`require_permissions`、conftest helpers）。可与 seed-data 计划书并行；Task 11 的登录测试不依赖种子（用 conftest 造数）。

## Global Constraints

见 overview-plan.md §3。本计划书额外强调：

- 挂接映射以本文件 §「挂接总表」为唯一执行依据（由 PRD §5.5 规则 + 实际路由枚举生成，二者冲突时先核对 PRD 再修正本表并在提交说明中注明）。
- 免鉴权白名单（不挂任何依赖）：`POST /auth/login`、`GET /captcha`、`POST /captcha`、`/health`。
- 仅需登录白名单（保持 `get_current_user`，不挂编码）：`GET /users/me`、`GET /users/me/permissions`。
- 认证业务码：40001 验证码不存在/过期、40002 验证码错误、40003 账号不存在或密码错误（合并防枚举）、40004 账号禁用。
- 越权响应必须是 `{"code":403,"message":"无权限"}`（HTTP 200）；权限校验先于业务逻辑（越权 DELETE 不得触达 service）。

## File Structure

| 文件 | 职责 |
|------|------|
| Modify 9 × `src/modules/{agent,provider,model,prompt,knowledge,tool,user,role,permission}/api.py` | 挂 `require_permissions` |
| Create `test/test_api_permissions.py` | 每模块路由矩阵测试（匿名/只读/超管三角色）+ 全路由守护测试 |
| Modify `src/core/exceptions.py` | 认证业务码常量 40001–40004 |
| Modify `src/modules/captcha/service.py`、`src/modules/auth/service.py` | 硬编码码替换为常量 |
| Create `test/test_auth_codes.py` | 认证业务码测试 |
| Modify `test/test_jwt.py`、`test/test_file_uploader.py` | 修复既有 2 个失败 |

## 详细设计：挂接总表（权威清单）

矩阵测试断言模式（全模块统一，helper 在 Task 1 定义）：对表中每条 `(method, path, code)`——**匿名**请求 → `json.code == 401`；**viewer**（持有 8 条 `:read`）→ 表内 code ∈ viewer 集则 `json.code != 403`，否则 `json.code == 403`；**admin**（superuser）→ `json.code != 403`（200/404/422 均视为已越过权限门）。path 中 id 一律用不存在的大数（如 999999），权限失败应先于"资源不存在"。

### agent（`src/modules/agent/api.py`）

| 路由 | 权限 |
|------|------|
| POST `/agents` | `agent:create` |
| GET `/agents`、GET `/agents/{agent_id}`、GET `/agents/{agent_id}/versions` | `agent:read` |
| PUT `/agents/{agent_id}`、POST `/agents/{agent_id}/start`、POST `/agents/{agent_id}/stop` | `agent:update` |
| DELETE `/agents/{agent_id}` | `agent:delete` |
| POST `/agents/{agent_id}/publish`、POST `/agents/{agent_id}/rollback` | `agent:publish` |

### provider（`src/modules/provider/api.py`）

| 路由 | 权限 |
|------|------|
| POST `/providers` | `provider:create` |
| GET `/providers`、GET `/providers/{provider_id}` | `provider:read` |
| PUT `/providers/{provider_id}`、POST `/providers/{provider_id}/test`（连接测试=编辑类操作） | `provider:update` |
| DELETE `/providers/{provider_id}` | `provider:delete` |

### model（`src/modules/model/api.py`，实际无 test 路由；前端 ModelTest 页复用 provider 测试或 mock）

| 路由 | 权限 |
|------|------|
| POST `/models` | `model:create` |
| GET `/models`、GET `/models/{model_id}` | `model:read` |
| PUT `/models/{model_id}` | `model:update` |
| DELETE `/models/{model_id}` | `model:delete` |

### prompt（`src/modules/prompt/api.py`）

| 路由 | 权限 |
|------|------|
| POST `/prompts` | `prompt:create` |
| GET `/prompts`、GET `/prompts/{prompt_id}`、GET `/prompts/{prompt_id}/versions` | `prompt:read` |
| PUT `/prompts/{prompt_id}` | `prompt:update` |
| DELETE `/prompts/{prompt_id}` | `prompt:delete` |
| POST `/prompts/{prompt_id}/publish`、POST `/prompts/{prompt_id}/rollback` | `prompt:publish` |

### knowledge（`src/modules/knowledge/api.py`；文档上传现为 `Depends(get_current_user)` → 替换为 `Depends(require_permissions("knowledge:update"))` 并沿用返回的 User 作 uploaded_by）

| 路由 | 权限 |
|------|------|
| POST `/knowledge/{kb_id}/documents`、PUT `/knowledge/{kb_id}`、PUT `/knowledge/{kb_id}/config`、POST `/knowledge/{kb_id}/documents/{doc_id}/retry`、PUT `/knowledge/{kb_id}/segments/{seg_id}` | `knowledge:update` |
| GET `/knowledge`、GET `/knowledge/{kb_id}`、GET `/knowledge/{kb_id}/documents`、GET `/knowledge/{kb_id}/documents/{doc_id}/segments`、GET `/knowledge/{kb_id}/segments`、POST `/knowledge/{kb_id}/retrieval-test`（只读操作） | `knowledge:read` |
| POST `/knowledge` | `knowledge:create` |
| DELETE `/knowledge/{kb_id}`、DELETE `/knowledge/{kb_id}/documents/{doc_id}`、DELETE `/knowledge/{kb_id}/segments/{seg_id}` | `knowledge:delete` |

### tool（`src/modules/tool/api.py`）

| 路由 | 权限 |
|------|------|
| POST `/tools` | `tool:create` |
| GET `/tools`、GET `/tools/{tool_id}`、POST `/tools/{tool_id}/test`（只读操作） | `tool:read` |
| PUT `/tools/{tool_id}`、POST `/tools/{tool_id}/enable`、POST `/tools/{tool_id}/disable` | `tool:update` |
| DELETE `/tools/{tool_id}` | `tool:delete` |

### user（`src/modules/user/api.py`；`/me`、`/me/permissions` 保持仅需登录）

| 路由 | 权限 |
|------|------|
| POST `/users` | `user:create` |
| GET `/users/search`、GET `/users`、GET `/users/{user_id}`、GET `/users/{user_id}/roles` | `user:read` |
| PUT `/users/{user_id}/roles` | `user:assign_roles` |
| DELETE `/users/{user_id}` | `user:delete` |

### role（`src/modules/role/api.py`）

| 路由 | 权限 |
|------|------|
| GET `/roles/search`、GET `/roles`、GET `/roles/{role_id}` | `role:read` |
| POST `/roles` | `role:create` |
| PUT `/roles/{role_id}` | `role:update` |
| DELETE `/roles/{role_id}` | `role:delete` |
| PUT `/roles/{role_id}/permissions` | `role:assign_permissions` |

### permission（`src/modules/permission/api.py`）

| 路由 | 权限 |
|------|------|
| GET `/permissions/search`、GET `/permissions`、GET `/permissions/{permission_id}` | `permission:read` |
| POST `/permissions` | `permission:create` |
| PUT `/permissions/{permission_id}` | `permission:update` |
| DELETE `/permissions/{permission_id}` | `permission:delete` |

### UC-W01 越权矩阵（viewer 删除 Agent；与 overview UC-G03 同管线，此处为验收口径）

```mermaid
sequenceDiagram
    participant T as 测试(client=viewer)
    participant R as DELETE /api/v1/agents/999999
    participant G as require_permissions("agent:delete")
    participant S as AgentService
    T->>R: Bearer viewer
    G->>G: viewer 8 条不含 agent:delete
    G-->>R: BizException(403) ✗ 未进入 S（记录不被动）
    R-->>T: {"code":403,"message":"无权限"}
    Note over T: 同一请求 admin → 404(业务码,已过权限门)；匿名 → 401
```

### UC-W02 认证业务码规范化

| 场景 | 现状码 | 目标码 | 位置 |
|------|--------|--------|------|
| 验证码不存在/过期 | 10001 | `ERR_CAPTCHA_INVALID=40001` | captcha/service.py verify_captcha |
| 验证码错误 | 10002 | `ERR_CAPTCHA_WRONG=40002` | captcha/service.py |
| 用户不存在 | 10002（与验证码错误冲突） | `ERR_LOGIN_FAILED=40003` | auth/service.py login |
| 密码错误 | 10003 | `ERR_LOGIN_FAILED=40003`（与"用户不存在"合并） | auth/service.py |
| 账号禁用 | 10004 | `ERR_ACCOUNT_DISABLED=40004` | auth/service.py |

```mermaid
sequenceDiagram
    participant B as 客户端
    participant A as POST /auth/login
    participant C as CaptchaService
    participant U as AuthService
    B->>A: 错误验证码
    A->>C: verify_captcha
    C-->>B: {"code":40002,"message":"验证码错误"}
    B->>A: 正确验证码 + 不存在用户名
    A->>C: 通过
    A->>U: login
    U-->>B: {"code":40003,"message":"用户名或密码错误"}
    B->>A: 正确验证码 + 禁用账号
    U-->>B: {"code":40004,"message":"账号已被禁用"}
```

## Review Focus

- **漏挂**：任何 `/api/v1` 路由未挂权限依赖即安全缺口 → Task 10 全路由守护测试（白名单外必须能发现 `_required_permissions` 或仅需登录标记）。
- **校验先于业务**：越权 DELETE 不得把"资源不存在"当成功——矩阵用不存在 id 断言 viewer 得 403 而非 404（证明 service 未被触达）。
- **码冲突**：40003 合并"用户不存在/密码错误"（现状 10002 冲突且可枚举账号）→ Task 11 断言两场景同码。
- **GET 类误挂写编码**：viewer 对表内 `:read` 路由不得得 403（如 retrieval-test、tool test 被误挂 update）→ 矩阵正向分支。
- **既有测试污染**：`test_my_token` 硬编码过期 token、`test_file_uploader` 依赖 MinIO → Task 12 修复，否则 §7.10 "pytest 全绿"无法达成。

---

### Task 1: 矩阵测试基建 + agent 模块挂接

**Files:**
- Modify: `src/modules/agent/api.py`
- Test: `test/test_api_permissions.py`（新建）

**Interfaces:**
- Consumes: conftest `client`/`session_factory`/`_make_user`/`_make_role`/`_assign_role`/`_login_headers`；`require_permissions`；viewer 8 条编码（seed-data 计划的 VIEWER_EXPECTED 公式，在本测试文件内以同名常量定义）。
- Produces: 本文件内的共享 helper `check_route_matrix(client, session_factory, routes)`（Task 2–9 全部复用）；`require_permissions` 已挂在 agent 全部 10 条路由。

- [ ] **Step 1: 写失败测试** `test/test_api_permissions.py`

```python
import pytest
from test.conftest import _make_user, _make_role, _assign_role, _login_headers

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

@pytest.mark.asyncio
async def test_agent_route_matrix(client, session_factory):
    await check_route_matrix(client, session_factory, AGENT_ROUTES)
```

- [ ] **Step 2: 运行确认失败** — Run: `pytest test/test_api_permissions.py -v`；Expected: FAIL（agent 路由现无鉴权：匿名得 200/404 而非 401）。

- [ ] **Step 3: 挂接** `src/modules/agent/api.py`：按 §挂接总表 agent 节，对 10 条路由装饰器追加 `dependencies=[Depends(require_permissions("<code>"))]`；导入 `from src.core.deps import require_permissions`（PageParams 导入行已在文件顶部，合并）。

- [ ] **Step 4: 运行确认通过** — Run: `pytest test/test_api_permissions.py -v`；Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/modules/agent/api.py test/test_api_permissions.py
git commit -m "<用户指定摘要>"
```

---

### Task 2–9: 其余 8 模块挂接（同一 TDD 循环）

**Files:**
- Modify: 各模块 `api.py`（见总表；user 模块保留 `/me`、`/me/permissions` 仅需登录；knowledge 文档上传把 `Depends(get_current_user)` 替换为 `user: User = Depends(require_permissions("knowledge:update"))`）
- Test: `test/test_api_permissions.py`（每任务追加 `test_<module>_route_matrix` + `<MODULE>_ROUTES` 常量，逐字照总表）

**Interfaces:**
- Consumes: Task 1 的 `check_route_matrix`、总表。
- Produces: 全部业务路由受控；`PUT /users/{id}/roles`→`user:assign_roles`、`PUT /roles/{id}/permissions`→`role:assign_permissions` 供 admin 在 UI 内调整授权（UC-G06 前提）。

- [ ] **Step 1（每个模块）: 写失败测试**——追加该模块 `*_ROUTES`（路径与编码逐字照总表）与 `async def test_<module>_route_matrix(client, session_factory): await check_route_matrix(...)`。user 模块额外断言仅需登录对：`GET /api/v1/users/me` 匿名 → 401、viewer → 200（不受矩阵约束，单独两行断言）。
- [ ] **Step 2: 运行确认失败** — Run: `pytest test/test_api_permissions.py -k <module> -v`；Expected: FAIL。
- [ ] **Step 3: 按总表挂接该模块 api.py**（仅动装饰器 `dependencies=` 与必要 import）。
- [ ] **Step 4: 运行确认通过** — Expected: 该模块矩阵 PASS 且此前模块不回归（`pytest test/test_api_permissions.py -v`）。
- [ ] **Step 5: 提交**（每模块一次；消息由用户指定）。

任务清单（顺序执行，粒度=模块）：

| Task | 模块 | 路由数 | 特别核对 |
|------|------|--------|----------|
| 2 | provider | 6 | `POST /{id}/test` → `provider:update`（非 read） |
| 3 | model | 5 | 无 test 路由，勿臆造 |
| 4 | prompt | 8 | publish/rollback → `prompt:publish` |
| 5 | knowledge | 15 | 上传替换现有 get_current_user；retrieval-test → read；segments PUT → update、DELETE → delete |
| 6 | tool | 8 | enable/disable → update；test → read |
| 7 | user | 6（另 2 条仅需登录） | `/search` 与 `""` 都挂 `user:read`；`PUT roles` → assign_roles |
| 8 | role | 7 | `PUT /{id}/permissions` → assign_permissions |
| 9 | permission | 6 | — |

---

### Task 10: 全路由守护测试（防漏挂）

**Files:**
- Test: `test/test_api_permissions.py`（追加）

**Interfaces:**
- Consumes: `src.main.create_app` 的 `app.routes`；Task 1–9 挂接产物（`checker._required_permissions`）。
- Produces: CI 级守护——新增路由若漏挂直接失败（PRD 风险 4 的机制化防线）。

- [ ] **Step 1: 写守护测试**

```python
from src.core.deps import get_current_user

PUBLIC_PATHS = {("/POST", "/api/v1/auth/login"), ("/GET", "/api/v1/captcha"),
                ("/POST", "/api/v1/captcha")}
LOGIN_ONLY_PATHS = {("/GET", "/api/v1/users/me"), ("/GET", "/api/v1/users/me/permissions")}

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
        found_codes.extend(c2); found_login = found_login or l2
    return found_codes, found_login

def test_every_api_route_declares_permission(app_for_guard):
    missing = []
    for route in app_for_guard.routes:
        if not getattr(route, "path", "").startswith("/api/v1"):
            continue
        key = (route.methods.__iter__().__next__(), route.path)  # 每路由取自身 method
        if key in PUBLIC_PATHS:
            continue
        codes, login = _collect_permission_deps(route.dependant)
        if key in LOGIN_ONLY_PATHS:
            if not login:
                missing.append(key)
            continue
        if not codes:
            missing.append(key)
    assert missing == [], f"未挂权限的路由: {missing}"
```

（fixture `app_for_guard`：`import src.main; yield src.main.create_app()`——放入 conftest 或本文件均可，放入本文件。）

- [ ] **Step 2: 运行** — Run: `pytest test/test_api_permissions.py::test_every_api_route_declares_permission -v`；Expected: PASS（Task 1–9 已完成）。若 FAIL，按 `missing` 清单回到对应模块补挂，再重跑。
- [ ] **Step 3: 编码一致性断言**（追加）：守护测试补充——所有 `_required_permissions` 出现的编码必须 ⊆ `ALL_PERMISSION_CODES`（防手滑拼错/新增目录外编码）；Run 同上，Expected: PASS。
- [ ] **Step 4: 提交**

```bash
git add test/test_api_permissions.py
git commit -m "<用户指定摘要>"
```

---

### Task 11: 认证业务码规范化（40001–40004）

**Files:**
- Modify: `src/core/exceptions.py`（新增 4 常量）
- Modify: `src/modules/captcha/service.py`、`src/modules/auth/service.py`
- Test: `test/test_auth_codes.py`

**Interfaces:**
- Consumes: conftest `_make_user`、`client`、fakeredis `_redis_client`。
- Produces: `ERR_CAPTCHA_INVALID=40001`、`ERR_CAPTCHA_WRONG=40002`、`ERR_LOGIN_FAILED=40003`、`ERR_ACCOUNT_DISABLED=40004`（`src/core/exceptions.py`）。

- [ ] **Step 1: 写失败测试** `test/test_auth_codes.py`

```python
import pytest
from src.infra.redis_cache import _redis_client
from test.conftest import _make_user

async def _captcha_key(client):
    cap = (await client.get("/api/v1/captcha")).json()["data"]
    return cap["key"]

async def _login(client, username, password="pw-123456", captcha_code="XXXX"):
    key = await _captcha_key(client)
    return (await client.post("/api/v1/auth/login", json={
        "username": username, "password": password,
        "captcha_key": key, "captcha_code": captcha_code})).json()

@pytest.mark.asyncio
async def test_login_captcha_missing_key(client):
    resp = await client.post("/api/v1/auth/login", json={
        "username": "x", "password": "y", "captcha_key": "no-such-key", "captcha_code": "ABCD"})
    assert resp.json()["code"] == 40001

@pytest.mark.asyncio
async def test_login_captcha_wrong(client):
    assert (await _login(client, "anyone", captcha_code="WRNG"))["code"] == 40002

@pytest.mark.asyncio
async def test_login_unknown_user_and_wrong_password_share_40003(client, session_factory):
    await _make_user(session_factory, "known", "right-pw")
    from src.infra.redis_cache import _redis_client
    # 正确验证码：取 key 后直接写入正确 code
    key = await _captcha_key(client)
    await _redis_client.set(f"captcha:{key}", "GOOD")
    r1 = await client.post("/api/v1/auth/login", json={
        "username": "no-such-user", "password": "x", "captcha_key": key, "captcha_code": "GOOD"})
    assert r1.json()["code"] == 40003
    key = await _captcha_key(client); await _redis_client.set(f"captcha:{key}", "GOOD")
    r2 = await client.post("/api/v1/auth/login", json={
        "username": "known", "password": "wrong", "captcha_key": key, "captcha_code": "GOOD"})
    assert r2.json()["code"] == 40003

@pytest.mark.asyncio
async def test_login_disabled_account_40004(client, session_factory):
    u = await _make_user(session_factory, "disabled", "pw-123456")
    from src.modules.user.model import User
    async with session_factory() as s:
        db_user = await s.get(User, u.id); db_user.is_active = False
        await s.commit()
    key = await _captcha_key(client); await _redis_client.set(f"captcha:{key}", "GOOD")
    r = await client.post("/api/v1/auth/login", json={
        "username": "disabled", "password": "pw-123456", "captcha_key": key, "captcha_code": "GOOD"})
    assert r.json()["code"] == 40004
```

- [ ] **Step 2: 运行确认失败** — Run: `pytest test/test_auth_codes.py -v`；Expected: FAIL（现行为 10001/10002/10003/10004）。

- [ ] **Step 3: 实现**：`exceptions.py` 增常量（值与命名见 Interfaces）；`captcha/service.py` 两处 `BizException(code=10001/10002)` → `ERR_CAPTCHA_INVALID`/`ERR_CAPTCHA_WRONG`；`auth/service.py`：用户不存在 `10002` → `ERR_LOGIN_FAILED`（message 改为"用户名或密码错误"）、密码错误 `10003` → `ERR_LOGIN_FAILED`、禁用 `10004` → `ERR_ACCOUNT_DISABLED`。登录成功路径不变。

- [ ] **Step 4: 运行确认通过** — Expected: 4 PASS；回归 `pytest test/test_api_permissions.py -v` 仍全绿（`_login_headers` 走真实登录，成功路径不受影响）。

- [ ] **Step 5: 提交**

```bash
git add src/core/exceptions.py src/modules/captcha/service.py src/modules/auth/service.py test/test_auth_codes.py
git commit -m "<用户指定摘要>"
```

---

### Task 12: 修复既有失败测试（§7.10 基线）

**Files:**
- Modify: `test/test_jwt.py`（`test_my_token`）
- Modify: `test/test_file_uploader.py`（skipif）

**Interfaces:**
- Consumes: 无。
- Produces: `pytest` 全绿基线（前端计划书开工与 §7.10 验收的前提）。

- [ ] **Step 1: 修复 test_my_token**：删除硬编码过期 token 的测试体，替换为动态生成——`token = encode_jwt({"sub": 2, "username": "leifengyang", "email": "lfx@example.com"}); payload = verify_jwt(token); assert payload["sub"] == 2`（保留原断言语义：sub 为 2）。

- [ ] **Step 2: 修复 test_file_uploader**：在 `test_upload` 上加 `@pytest.mark.skipif(not _minio_available(), reason="MinIO 未启动，跳过")`；`_minio_available()` 用 `Minio("localhost:9000", ...).bucket_exists("python-test-bucket")` 包 `try/except (OSError, S3Error)` 返回 False——连接失败即跳过而非失败。测试主体不改。

- [ ] **Step 3: 验证** — Run: `pytest -v`；Expected: 全部 PASS 或 SKIP（test_upload 在 MinIO 未启动时 SKIP）。

- [ ] **Step 4: 提交**

```bash
git add test/test_jwt.py test/test_file_uploader.py
git commit -m "<用户指定摘要>"
```

## 完成判据（DoD）

- `pytest -v` 全绿（无 FAIL；MinIO 测试允许 SKIP）。
- Task 10 守护测试通过：白名单外全部 `/api/v1` 路由均有权限依赖或仅需登录标记，且全部编码 ∈ 51 目录。
- 手工抽查（curl，operator token）：`DELETE /api/v1/agents/{真实id}` → `{"code":403}` 且随后 GET 确认记录仍在（PRD §7.3）。
