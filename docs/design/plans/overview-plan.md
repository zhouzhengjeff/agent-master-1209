# RBAC V2 概要设计计划书

> **For agentic workers:** 本文件是概要设计（只读文档，不直接产生代码），是其余 6 份模块计划书的输入。执行任何模块计划书时，必须同时携带本文件与 `docs/prd/PROJECT_SPEC_V2.md`。步骤使用 `- [ ]` 复选框语法。

**Goal：** 把 RBAC 从"数据表齐全"升级为"真正生效的访问控制"——前端按权限渲染菜单/按钮/路由，后端对全部业务接口强制权限校验，越权一律业务码 403。

**Architecture：** 沿用既有前后端分离架构。后端 FastAPI 依赖链 `require_permissions → get_current_user → get_db` 在每个路由上强制生效，权限每请求实时聚合；前端在 `AuthGuard`（登录门，保持现状）之后插入 `PermissionProvider`（权限 Context）与 `RoutePermissionGate`（权限门），菜单与按钮读取同一 Context。三表模型 User—user_roles—Role—role_permissions—Permission 不变，无 schema 迁移。

**Tech Stack：** 后端 Python 3.13 / FastAPI 0.135 / SQLAlchemy 2.0 async (aiosqlite) / Pydantic v2 / PyJWT / fakeredis / pytest + pytest-asyncio + httpx；前端 React 19 + TypeScript 5.9 (strict) + Vite 7 + react-router-dom 7。

**Spec：** `docs/prd/PROJECT_SPEC_V2.md`（V2.1）。

---

## 1. 概要设计

### 1.1 架构总览

```mermaid
graph TB
    subgraph 前端 React SPA
        LOGIN[Login 页] --> AUTH[authService<br/>token 管理 现状保持]
        AUTH --> AG[AuthGuard<br/>登录门 现状保持]
        AG --> PP[PermissionProvider<br/>GET /users/me/permissions 一次拉取<br/>React Context 不落 localStorage]
        PP --> GATE[RoutePermissionGate<br/>路由→权限判定 缺失渲染 403 页]
        PP --> MENU[DashboardLayout 菜单<br/>无权限整项不渲染]
        PP --> BTN[Authorized / usePermission<br/>按钮无权限不渲染]
        CLIENT[apiClient<br/>识别业务码401→跳登录 403→toast]
    end
    subgraph 后端 FastAPI src/
        CHECK[require_permissions*codes<br/>src/core/deps.py 新增] --> CU[get_current_user<br/>登录态 现状保持]
        CHECK --> AGG[get_user_permission_codes<br/>每请求实时聚合 新增]
        CU --> DB[(users/user_roles/<br/>roles/role_permissions/<br/>permissions 三表不变)]
        AGG --> DB
        CHECK -->|缺失| BIZ[BizException 403<br/>HTTP 200 + code:403]
        ROUTES[11 个模块 api.py<br/>全部业务接口挂接] --> CHECK
    end
    GATE -->|Bearer| ROUTES
    MENU -.->|Bearer| ROUTES
```

### 1.2 强制点（双层防线，对应 PRD 4.1 方案 B）

| 层 | 位置 | 行为 |
|----|------|------|
| 前端菜单 | `DashboardLayout` | 菜单项声明所需 `:read` 编码；缺失 → 整项不渲染；系统管理子项全隐则分组标题也隐 |
| 前端按钮 | 各页面 `Authorized` 包装 | 写操作按钮所需编码缺失 → 不渲染（非置灰） |
| 前端路由 | `RoutePermissionGate` | 直达 URL 所需权限缺失 → 渲染 403 页面组件，不重定向、不闪跳 |
| 后端接口 | `require_permissions(*codes)` 挂到每个业务路由的 `dependencies` | 未登录 → 401；越权 → 403；超管绕过 |

前端三层只是体验优化；**后端依赖是唯一安全边界**（PRD 反目标：只做前端显隐即失败）。

### 1.3 模块划分（计划书地图）

| 模块 | 计划书 | 交付物 | 边界 |
|------|--------|--------|------|
| 权限内核 | permission-core-backend-plan.md | 权限目录常量、聚合函数、`require_permissions`、`GET /users/me/permissions`、测试基建 conftest | 不挂具体业务路由 |
| 种子数据 | seed-data-plan.md | 51 权限 / 3 角色 / 3 演示账号种子 + `--force-auth` 强制重建入口 | 不改业务演示数据逻辑 |
| 接口挂接 | api-permission-wiring-plan.md | 11 模块约 70 个既有接口逐一挂权限、认证业务码 40001–40004 规范化、路由全覆盖守护测试 | 不改 service/repository 业务逻辑 |
| 前端基础 | frontend-permission-foundation-plan.md | 目录镜像、permission 服务、PermissionContext、`usePermission`/`Authorized`/`Forbidden`、apiClient 业务码 401 | 不改菜单/路由/按钮 |
| 前端菜单与守卫 | frontend-menu-guard-plan.md | 路由→权限映射、RoutePermissionGate、菜单过滤、面包屑同步 | 不改按钮 |
| 前端按钮 | frontend-button-controls-plan.md | 全部页面写操作按钮挂接 | 不改菜单/路由 |

### 1.4 执行顺序

见 README.md 依赖图：`1 → (2 ∥ 3) → 4 → (5 ∥ 6)`。1 与 4 各自内部严格 TDD 顺序；跨计划书仅共享 §5 契约，无其他耦合。

---

## 2. 权限模型与编码规范

- 三表结构不变：`User ──< user_roles >── Role ──< role_permissions >── Permission`；权限 = 用户各角色权限**并集去重**。
- `Permission.code` 全局唯一，格式 `模块:操作`（小写，允许下划线，如 `user:assign_roles`），**禁止通配符**；模块归属从前缀解析，不加字段（PRD 4.1C 否决）。
- 权限目录 **51 条**（PRD §5.3 业务 28 + 系统 23）是唯一权威清单；前后端各有一份字面量目录（`permissions_catalog.py` / `permissions-catalog.ts`），两者必须逐条一致。
- 超管 `is_superuser=True` 绕过一切权限校验。
- 内置角色权限集（PRD §5.4）：

| 角色 | 权限数 | 范围 |
|------|--------|------|
| `admin` | 51（全目录） | 演示账号 `admin` 同时 `is_superuser=True` |
| `operator` | 20 | 6 业务模块各 `read/create/update`（18）+ `conversation:read` + `analytics:read`；**不含** `agent:publish`/`prompt:publish`/全部 `:delete`/全部系统编码 |
| `viewer` | 8 | 业务 8 条 `:read`（agent/provider/model/prompt/knowledge/tool/conversation/analytics） |

- 演示账号：`admin/123456`（superuser）、`operator/111111`、`viewer/111111`。

## 3. Global Constraints（全局约束，每个任务隐含遵守）

- 权限编码 51 条清单以 PRD §5.3 逐字为准；命名 `模块:操作`，无通配符。
- 无权限响应：`BizException(code=403, message="无权限")` → **HTTP 200** + `{"code":403,"message":"无权限","data":null}`（项目异常惯例）。
- 未登录/token 过期：`BizException(code=401,...)` → HTTP 200 + `{"code":401,...}`；前端 `apiClient` 识别**业务码 401**（不只 HTTP 401）→ 清 token 跳 `/login`；业务码 403 **不得**跳转登录。
- `require_permissions` 多编码语义 = **AND**（须全部满足）。
- 权限**每请求实时聚合**：不写 JWT、不做登录快照、不做 Redis 缓存；变更自下一次请求起生效。
- 无数据库 schema 变化、无 alembic 迁移（种子数据更新不是迁移）。
- 前端权限列表只存 React Context：**不落 localStorage**；App 挂载且已登录时拉取一次；刷新页面重取；登出清空。
- 前端按钮无权限 → 不渲染（非置灰）；菜单无权限 → 整项不渲染。
- Mock 模式（`VITE_USE_MOCK`）权限服务返回全部 51 条，保持"全部可见"的开发体验。
- 后端必须类型提示（PEP 8/PEP 257）；前端 TS strict（`noUnusedLocals`/`noUnusedParameters`）。
- 提交：本地 git，单行中文摘要，消息**由用户指定**；结尾 `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`。
- 本期不新增：数据行级权限、动态菜单配置、SSO、Refresh Token、API Key 后端、重置密码接口/按钮。

---

## 4. 用例目录与序列图（详细设计·全局）

完整用例目录（模块级逐一接口交互见 api-permission-wiring-plan.md §3；前端交互见前端各计划书）：

| 用例 | 名称 | 序列图位置 | 交互规格位置 |
|------|------|-----------|--------------|
| UC-G01 | 登录并拉取权限 | 本文 §4.1 | overview + auth/captcha 现状 |
| UC-G02 | 授权业务请求（放行管线） | 本文 §4.2 | wiring 映射表 |
| UC-G03 | 越权直连接口 | 本文 §4.3 | wiring 映射表 |
| UC-G04 | 直达无权限路由 | 本文 §4.4 | menu-guard 映射表 |
| UC-G05 | 未登录/token 过期 | 本文 §4.5 | core + foundation |
| UC-G06 | 权限变更实时生效 | 本文 §4.6 | core + seed |
| UC-B01–B09 | 查看/新建/编辑/删除/启停/发布回滚/文档处理/测试/分配角色 | api-permission-wiring-plan.md §3–§4 | wiring 逐接口表 |
| UC-F01–F03 | 权限加载失败重试 / 403 toast / 登出清空 | frontend-permission-foundation-plan.md §3 | foundation |

### 4.1 UC-G01 登录并拉取权限

```mermaid
sequenceDiagram
    actor U as 用户
    participant B as 浏览器(React)
    participant API as FastAPI
    participant R as Redis(fakeredis)
    participant D as SQLite
    U->>B: 打开 /login
    B->>API: GET /api/v1/captcha
    API->>R: SET captcha:{uuid}=CODE EX 300
    API-->>B: {key, image(base64)}
    U->>B: 输入账号+密码+验证码
    B->>API: POST /api/v1/auth/login {username,password,captcha_key,captcha_code}
    API->>R: GET+DEL captcha:{key}
    API->>D: SELECT users WHERE username=:u
    API->>API: bcrypt 校验 / is_active 判定
    API->>API: encode_jwt(sub=user_id, exp=30min)
    API-->>B: HTTP200 {code:200, data:{access_token}}
    B->>B: tokenStorage.set → navigate('/')
    Note over B: AuthGuard 放行 → PermissionProvider 挂载
    B->>API: GET /api/v1/users/me/permissions (Bearer)
    API->>D: join 聚合 user→roles→permissions（超管返回全目录）
    API-->>B: {code:200, data:{permissions:[...]}}
    B->>B: 存入 Context → 菜单/按钮/路由判定全部就绪
```

失败分支：验证码不存在/过期 → `40001`；验证码错误 → `40002`；账号不存在或密码错误 → `40003`；账号禁用 → `40004`（均 HTTP 200；Login 页内联提示，不跳转）。

### 4.2 UC-G02 授权业务请求（operator 新建 Agent，放行管线）

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant G as require_permissions("agent:create")
    participant CU as get_current_user
    participant AG as get_user_permission_codes
    participant S as AgentService/Repository
    participant D as SQLite
    Note over B: operator Context 含 agent:create → 「新建」按钮已渲染
    B->>G: POST /api/v1/agents (Bearer operator)
    G->>CU: Depends 解析
    CU->>D: db.get(User, sub)（校验存在/is_active）
    CU-->>G: User(roles 已 selectin 加载)
    G->>AG: 实时聚合
    AG->>D: SELECT role_permissions JOIN roles JOIN permissions（显式查询，不走懒加载）
    AG-->>G: set[str] 含 agent:create
    G->>S: 放行, 返回 User
    S->>D: INSERT agents
    S-->>B: {code:200, data:AgentRead}
```

每个受保护接口的管线与之一致，仅权限编码不同。

### 4.3 UC-G03 越权直连接口（operator DELETE Agent）

```mermaid
sequenceDiagram
    actor C as 调用方(curl 或绕过前端的请求)
    participant G as require_permissions("agent:delete")
    participant AG as get_user_permission_codes
    participant H as BizException 处理器
    C->>G: DELETE /api/v1/agents/{id} (Bearer operator)
    G->>AG: 聚合 → 20 条编码
    AG-->>G: 不含 agent:delete
    G->>H: raise BizException(403, "无权限")
    H-->>C: HTTP 200 {"code":403,"message":"无权限","data":null}
    Note over C: 记录未被删除（校验发生在 service 之前）
```

若该 403 来自 UI 内请求：`apiClient` 抛出 `Error("无权限")`，页面按现有 catch 展示 toast，**停留当前页、不跳登录**。

### 4.4 UC-G04 直达无权限路由（operator 输入 /system/users）

```mermaid
sequenceDiagram
    actor U as 用户
    participant B as 浏览器
    participant AG as AuthGuard
    participant PP as PermissionProvider
    participant GT as RoutePermissionGate
    U->>B: 直接输入 URL /system/users
    B->>AG: 路由匹配
    AG->>AG: token 存在 → 放行(现状行为不变)
    B->>PP: 挂载, GET /users/me/permissions
    PP-->>GT: permissions Set（不含 user:read）, loading=false
    GT->>GT: requiredPermissionFor('/system/users') = 'user:read'
    GT-->>U: 渲染 Forbidden 403 页面（"无权限访问该页面，请联系管理员"）
    Note over GT: 不重定向、不闪跳；菜单中该项本就未渲染
```

### 4.5 UC-G05 未登录 / token 过期

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant CU as get_current_user
    participant H as 异常处理器
    B->>CU: GET /api/v1/agents (无 Bearer 或过期 token)
    CU->>CU: verify_jwt 失败
    CU->>H: raise BizException(401, "未登录或 token 已过期")
    H-->>B: HTTP 200 {"code":401,...}
    B->>B: apiClient.handleResponse 识别业务码 401<br/>tokenStorage.remove() → location.href='/login'
```

### 4.6 UC-G06 权限变更实时生效

```mermaid
sequenceDiagram
    actor A as admin
    actor O as operator
    participant API as FastAPI
    participant D as SQLite
    A->>API: PUT /api/v1/roles/{operator_role_id}/permissions (role:assign_permissions)
    API->>D: 重写 role_permissions
    Note over API: 无缓存 → 立即持久生效
    O->>API: 下一次任意请求
    API->>D: 聚合读到新权限集
    O->>API: （或）刷新页面 → GET /users/me/permissions
    API-->>O: 新权限列表 → 菜单/按钮即时更新
```

---

## 5. 跨模块接口契约（唯一权威，各计划书必须一致）

### 5.1 后端

| 契约 | 位置 | 签名 |
|------|------|------|
| 权限目录 | `src/core/permissions_catalog.py` | `PERMISSION_CATALOG: list[tuple[str, str, str]]`（51 条 `(code, name, description)`，逐字照 PRD §5.3）；`ALL_PERMISSION_CODES: list[str]` |
| 聚合函数 | `src/core/deps.py` | `async def get_user_permission_codes(db: AsyncSession, user: User) -> set[str]`（显式 join 查询，**不得**迭代 `user.roles[*].permissions` 懒加载属性） |
| 校验工厂 | `src/core/deps.py` | `def require_permissions(*codes: str) -> Callable[..., Awaitable[User]]`；内部 `checker(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db))`；放行返回 User；拒绝 `raise BizException(403, "无权限")`；超管绕过；checker 函数对象上设置属性 `_required_permissions: tuple[str, ...]`（供守护测试识别） |
| 权限下发接口 | `src/modules/user/api.py` | `GET /users/me/permissions` → `ResponseSchema[PermissionsRead]`；必须声明在 `GET /users/{user_id}` **之前**（现有 `/me` 在前，紧随其后即可） |
| 下发 Schema | `src/modules/user/schema.py` | `class PermissionsRead(BaseModel): permissions: list[str]`；`UserRead` 新增 `is_superuser: bool` |
| 认证业务码常量 | `src/core/exceptions.py` | `ERR_CAPTCHA_INVALID=40001`（不存在/过期）、`ERR_CAPTCHA_WRONG=40002`、`ERR_LOGIN_FAILED=40003`（账号不存在或密码错误，统一码防枚举）、`ERR_ACCOUNT_DISABLED=40004` |

用法（挂接形态，PRD 5.5）：

```python
@router.delete("/{agent_id}", response_model=ResponseSchema, summary="删除Agent",
               dependencies=[Depends(require_permissions("agent:delete"))])
```

需要当前用户的接口改用返回值注入：`user: User = Depends(require_permissions("knowledge:update"))`。

免登录/仅需登录白名单：`POST /auth/login`、`GET /captcha`、`POST /captcha`、`GET /users/me`、`GET /users/me/permissions`。

### 5.2 前端

| 契约 | 位置 | 签名 |
|------|------|------|
| 目录镜像 | `src/services/permissions-catalog.ts` | `export interface PermissionDef { code: string; name: string; description: string }`；`PERMISSION_CATALOG: PermissionDef[]`（51 条，与后端逐条一致）；`ALL_PERMISSION_CODES: string[]` |
| API 服务 | `src/services/api/permission.ts` | `apiPermissionService.getMyPermissions(): Promise<PermissionsPayload>`，`PermissionsPayload = { permissions: string[] }`，走 `apiClient.get('/users/me/permissions')` |
| Mock 服务 | `src/services/mock/permission.ts` | `mockPermissionService.getMyPermissions(): Promise<PermissionsPayload>`，返回 `{ permissions: ALL_PERMISSION_CODES }` |
| 门面 | `src/services/permission.ts` | `export const permissionService = USE_MOCK ? mockPermissionService : apiPermissionService` |
| Context | `src/contexts/PermissionContext.tsx` | `PermissionProvider({ children })`；`usePermissions(): { permissions: Set<string>; loading: boolean; error: string | null; refresh(): void }`；`usePermission(code: string): boolean`（超管无需特判——接口已返回全目录） |
| 按钮组件 | `src/components/Authorized.tsx` | `Authorized({ code, children }: { code: string; children: React.ReactNode })`；`usePermission(code)` 为 false 时返回 `null` |
| 403 页面 | `src/components/Forbidden.tsx` | 无 props；文案"无权限访问该页面，请联系管理员" |
| 路由映射 | `src/config/routePermissions.ts` | `ROUTE_PERMISSIONS: Array<{ pattern: string; code: string }>`（有序，具体在前）；`requiredPermissionFor(pathname: string): string | null`（`*` 匹配单段；未命中 → null 即仅需登录） |
| 权限门 | `src/components/RoutePermissionGate.tsx` | `RoutePermissionGate({ children })`；loading → 全屏骨架；error → 错误提示 + 重试按钮（调 `refresh()`）；缺权限 → `<Forbidden />` |
| 组合 | `src/App.tsx` | `<AuthGuard><PermissionProvider><RoutePermissionGate><DashboardLayout /></RoutePermissionGate></PermissionProvider></AuthGuard>`；AuthGuard 本身不改 |
| 401 识别 | `src/services/api/client.ts` | `handleResponse` 解析 json 后：`json.code === 401` → `tokenStorage.remove(); window.location.href = '/login'; throw new Error('Unauthorized')`；`json.code === 403` 维持现状仅抛错（页面 toast） |

---

## 6. 文件结构总览（新建 N / 修改 M）

| 文件 | 类型 | 所属计划书 |
|------|------|-----------|
| `test/conftest.py` | N | permission-core-backend |
| `test/test_permissions_catalog.py` | N | permission-core-backend |
| `test/test_permissions.py` | N | permission-core-backend |
| `test/test_me_permissions.py` | N | permission-core-backend |
| `src/core/permissions_catalog.py` | N | permission-core-backend |
| `src/core/deps.py` | M | permission-core-backend |
| `src/modules/user/schema.py` | M（PermissionsRead、UserRead.is_superuser） | permission-core-backend |
| `src/modules/user/api.py` | M（/me/permissions；其余挂接在 wiring） | permission-core-backend → api-permission-wiring |
| `test/test_seed_auth.py` | N | seed-data |
| `init_data.py` | M（ROLE_DEFS/PERM_DEFS 替换、seed_auth 重写、--force-auth） | seed-data |
| `test/test_api_permissions.py` | N | api-permission-wiring |
| `test/test_auth_codes.py` | N | api-permission-wiring |
| `src/core/exceptions.py` | M（40001–40004 常量） | api-permission-wiring |
| `src/modules/captcha/service.py`、`src/modules/auth/service.py` | M（业务码常量替换） | api-permission-wiring |
| `src/modules/{agent,provider,model,prompt,knowledge,tool,user,role,permission}/api.py` | M（挂 require_permissions） | api-permission-wiring |
| `test/test_jwt.py` | M（test_my_token 动态 token） | api-permission-wiring |
| `test/test_file_uploader.py` | M（skipif MinIO） | api-permission-wiring |
| `src/services/permissions-catalog.ts` | N | frontend-permission-foundation |
| `src/services/api/permission.ts`、`src/services/mock/permission.ts`、`src/services/permission.ts` | N | frontend-permission-foundation |
| `src/contexts/PermissionContext.tsx` | N | frontend-permission-foundation |
| `src/components/Authorized.tsx`、`src/components/Forbidden.tsx` | N | frontend-permission-foundation |
| `src/services/api/client.ts` | M（业务码 401） | frontend-permission-foundation |
| `src/services/mock/data/system.ts` | M（权限目录对齐 51 条） | frontend-permission-foundation |
| `src/services/types/system.ts` | M（User 类型加 `is_superuser?: boolean`） | frontend-permission-foundation |
| `src/config/routePermissions.ts` | N | frontend-menu-guard |
| `src/components/RoutePermissionGate.tsx` | N | frontend-menu-guard |
| `src/App.tsx` | M（组合权限门） | frontend-menu-guard |
| `src/layouts/DashboardLayout.tsx` | M（菜单过滤、面包屑同步） | frontend-menu-guard |
| 各页面 `src/pages/**`（agent/model/prompt/knowledge/tool/system） | M（按钮挂接） | frontend-button-controls |

数据库：无 schema 变更；`chenguang.db` 既有权限行将被种子重建替换（PRD §9.5）。

---

## 7. Review Focus（全局——各任务测试不完全覆盖、但最可能咬人的输入/行为）

| # | 风险 | 期望行为 | 落点（测试所在） |
|---|------|---------|------------------|
| 1 | 后端 401/403 走 HTTP 200 + 业务码（项目惯例），前端只认 HTTP 401 | 业务码 401 → 清 token 跳 `/login`；业务码 403 → 停留当前页 toast"无权限"，**绝不**跳登录 | wiring Task1 匿名断言 401、Task1 operator 断言 403 不跳转（浏览器验收步骤）；foundation Task5 手工验收 |
| 2 | `get_user_permission_codes` 迭代 `user.roles[i].permissions` 触发 MissingGreenlet（异步 session 懒加载） | 聚合一律显式 join 查询（user_roles→roles→role_permissions→permissions 两查或一读） | core Task3 单元测试 `test_get_user_permission_codes_union`（session expire_on_commit=False 仍通过显式查询取数） |
| 3 | `GET /users/me/permissions` 若声明在 `GET /users/{user_id}` 之后会被路径参数路由吞掉（`me` 当作 int 解析报 422） | `/me/permissions` 先于 `/{user_id}` 声明 | core Task5 接口测试 + wiring Task10 守护测试 |
| 4 | 路由映射通配顺序：`/agents/create` 若被 `/agents/*`→`agent:read` 先匹配，viewer 能直达创建页外壳 | 有序规则具体在前，先匹配 `/agents/create`→`agent:create` | menu-guard Task1 顺序断言步骤（浏览器验收：viewer 直达 /agents/create 见 403） |
| 5 | 登录返回 token 后、权限尚未拉完时渲染，可能闪现 403 或闪现全菜单 | loading 期间渲染骨架，权限就绪后才判定 | guard Task2 浏览器验收步骤 |
| 6 | auth 模块现状「用户不存在」码 10002 与 captcha「验证码错误」10002 冲突 | 统一为 40001/40002/40003/40004，且账号不存在与密码错误合并为 40003（防用户枚举） | wiring Task11 `test_login_error_business_codes` |

## 8. 验收追溯矩阵（PRD §7 → 计划书任务）

| PRD 验收 | 由哪些任务保证 |
|----------|----------------|
| 1 登录与业务码 | wiring Task11；core Task1-2（登录链路现状回归） |
| 2 operator 菜单与按钮 | seed Task1（20 条）+ guard Task3（菜单）+ buttons Task1-6 |
| 3 operator 越权直连 DELETE 403 | wiring Task1（agent 矩阵测试） |
| 4 operator 直达 /system/users 见 403 | guard Task1+2 |
| 5 viewer 全只读 | wiring Task1-9（read 200/write 403 矩阵）+ buttons Task1-6 |
| 6 admin 全可见 | core Task3/4（superuser 绕过）+ Task5（全目录下发）+ seed Task1 |
| 7 未登录直连 401（含现无保护写接口） | wiring Task1-9 + Task10 守护测试；foundation Task5 |
| 8 权限变更刷新即生效 | core Task3/5（实时聚合）+ UC-G06；README 总验收手工步骤 |
| 9 种子脚本全新/既有库 | seed Task1+2 |
| 10 lint + pytest 全绿 | 各后端任务测试步骤 + wiring Task12（test_jwt 动态 token、test_file_uploader skipif）+ 前端各任务 `npm run build`/`lint` |
