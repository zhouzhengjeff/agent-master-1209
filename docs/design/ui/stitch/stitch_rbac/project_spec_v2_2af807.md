# 辰光 Agent 平台 V2 PRD — RBAC 模块（认证与授权）

> 版本：V2.1（草案，已按自动 Review 修订）｜日期：2026-12-09｜状态：待终审
> 基线文档：`docs/PROJECT_SPEC.md`（V1）。本 PRD 聚焦 RBAC 模块的需求定义；V1 其余章节仍然有效，与本文冲突处以本文为准。

---

## 1. 意图与背景

辰光 Agent 平台面向企业多角色使用场景。当前系统**只有认证、没有授权**：登录链路（账号+密码+验证码+JWT）已实现，但登录后所有用户对全部功能和接口平等可见——前端菜单写死、按钮无控制，后端业务接口没有任何权限校验，部分写接口甚至不校验登录态。

V2 的目标是把 RBAC 从"数据表齐全"升级为"真正生效的访问控制"：

- **认证**：沿用并固化"账号 + 密码 + 图形验证码"登录；
- **授权**：基于角色的访问控制，前端实现左侧菜单过滤与按钮级控制，后端对所有业务接口做强制权限校验。

**成功标准**：三个内置角色（管理员/运营人员/只读访客）登录后看到不同的菜单和按钮；任何绕过前端直接调用接口的越权请求都被后端拒绝。

---

## 2. 目标 / 非目标 / 反目标

### 2.1 目标

1. 固化认证规则：账号+密码+验证码登录，JWT 会话。
2. 统一权限编码体系：前后端同一套细粒度 `模块:操作` 编码（详见 5.3 权限目录）。
3. 后端强制授权：所有业务接口挂权限校验依赖，越权返回业务码 403。
4. 前端菜单过滤：按权限渲染左侧菜单，无权限的菜单项**不渲染**（隐藏）。
5. 前端按钮级控制：无权限的操作按钮**隐藏**。
6. 路由直达防护：无权限用户直接输入 URL 访问受控页面时，渲染 403 页面。
7. 内置角色种子：admin / operator / viewer 三套角色及演示账号。

### 2.2 非目标

- **数据行级权限**：本期只做功能权限（能否执行某操作），不做"只能看自己创建的 Agent"这类资源级控制。
- **动态菜单配置**：菜单结构仍由前端定义，后端只下发权限编码，不下发菜单元数据。
- **权限聚合缓存**：权限校验**每请求实时聚合**（见 5.5），权限变更自下一次请求起生效；本期不做 Redis 缓存等性能优化，也不做 JWT 内嵌权限快照。
- **SSO / OAuth2 第三方登录、Refresh Token 机制**。
- **API Key 认证体系**：`/system/api-keys` 页面的后端实现不在本期（该页面本期仅做前端菜单/按钮过滤）。
- 未实现后端模块（对话日志、数据统计、API密钥、审计、告警、系统配置）的后端授权：权限编码本期预先定义，后端实现时按目录挂接。

### 2.3 反目标（做出来即算失败）

- 只做前端显隐、后端放行——权限形同虚设。
- 前后端权限编码再次分叉（两套命名）——授权体系无法对齐。
- 用通配符权限（`agent:*`）糊弄按钮级控制——按钮无处挂权限。

---

## 3. 现状盘点（侦查结论）

| 项 | 现状 | 结论 |
|----|------|------|
| 登录链路 | `POST /api/v1/auth/login`：验证码(Redis 5min) → bcrypt → JWT(HS256, 30min) | ✅ 已实现，V2 固化规则即可 |
| 用户/角色/权限 CRUD | 后端模块齐全；`user_roles`、`role_permissions` 分配接口齐全 | ✅ 已实现，但**接口未挂权限校验** |
| `Permission` 模型 | 仅 `code`/`name`/`description` 三字段 | ✅ 够用，V2 不加字段 |
| `get_current_user` | 只验证登录态，不携带权限信息 | ⚠️ 需新增权限聚合与校验依赖 |
| 权限编码 | 后端种子(`init_data.py`)：粗粒度带通配符（`user:list`、`agent:*`）；前端 mock：细粒度 31 条（`agent:read` 等，含 `agent:use`/`agent:write` 等目录外编码） | ❌ 两套并存，必须统一 |
| 前端菜单 | `DashboardLayout` 静态写死 8+7 个菜单项 | ❌ 需按权限过滤 |
| 前端按钮 | 全部无权限控制 | ❌ 需按权限隐藏 |
| 路由守卫 | `AuthGuard` 只判断 token 存在 | ⚠️ 需升级支持权限判定 |
| 安全缺口 | 用户创建/删除、角色/权限 CRUD 等接口**当前无需任何认证即可调用** | ❌ V2 必须一并修复 |
| 业务模块后端 | agent/model/provider/prompt/knowledge/tool 模块已存在于 `src/modules/`（V1 文档"待实现"已过时） | ⚠️ 已存在，本期挂权限校验 |

---

## 4. 方案选择（Approaches）

### 4.1 授权强制位置

| 方案 | 内容 | 取舍 | 结论 |
|------|------|------|------|
| A. 仅前端显隐 | 菜单/按钮按权限显隐，后端只验登录 | 实现最省；但直连接口即可越权，违反反目标 | ❌ 否决 |
| **B. 前端显隐 + 后端强制** | 前端按权限渲染；后端每个业务接口挂 `require_permissions` 依赖 | 工作量中等；权限前后端双保险，真正闭环 | ✅ **选定** |
| C. Permission 表加 `type`/`module` 字段 | 菜单权限、按钮权限作为两类数据分别管理 | 模型/管理页/种子全要改；当前需求用不到 | ❌ 否决（过度设计；模块从前缀解析，菜单可见性由 `:read` 推导） |

### 4.2 权限编码约定

| 方案 | 内容 | 取舍 | 结论 |
|------|------|------|------|
| **A. 细粒度 `模块:操作`** | 每模块 `read/create/update/delete`，特殊操作单独编码 | 前端现有 31 条 mock 编码多数可转正（少数目录外编码如 `agent:use` 将清理）；后端种子按它重建；按钮级控制可精确挂接 | ✅ **选定** |
| B. 粗粒度 `模块:*` | 一模块一条权限 | 按钮级控制名存实亡 | ❌ 否决 |

---

## 5. 详细设计

### 5.1 认证（固化现有实现）

沿用当前链路，规则如下：

1. `GET /api/v1/captcha`：生成 4 位随机字符 + UUID key，存 Redis（`captcha:{uuid}`，5 分钟过期），返回 base64 图片 + key。
2. `POST /api/v1/auth/login`：请求体 `{username, password, captcha_key, captcha_code}`。
   - 先校验验证码（不存在/过期 → 业务码 40001；错误 → 业务码 40002）；
   - 再校验用户名密码（bcrypt），失败 → 业务码 40003；
   - 账号被禁用（`is_active=False`）→ 业务码 40004；
   - 成功签发 JWT（HS256，`sub=user_id`，有效期 30 分钟）。
3. 前端 `tokenStorage` 存储 token，`Authorization: Bearer <token>` 随请求发送；退出登录清除本地 token。
4. 未登录/token 过期：接口返回业务码 401，前端 `apiClient` 跳转 `/login`（现状只识别 HTTP 401，需按 5.10 改造识别业务码 401）。

> 认证模块本期无新增开发需求；业务码建议按上表规范化（现状为随手数字，实现时统一即可，属实现细节）。

### 5.2 授权模型

沿用现有三表结构，不变：

```
User ──< user_roles >── Role ──< role_permissions >── Permission
```

- 权限 = 用户的角色所关联权限的**并集**（去重）。
- `Permission.code` 全局唯一，约定 `模块:操作`（小写冒号分隔），**不使用通配符**。
- 模块归属从前缀解析（`agent:delete` → 模块 `agent`），不新增字段。
- 超管（`is_superuser=True`）绕过一切权限校验。

### 5.3 权限目录（权威清单，共 51 条）

后端种子、前端按钮挂接、菜单过滤**都以本表为唯一来源**。

**业务模块（28 条）**

| 权限编码 | 名称 | 说明 |
|----------|------|------|
| `agent:read` | Agent查看 | Agent 列表/详情/版本查看 |
| `agent:create` | Agent创建 | 新建 Agent |
| `agent:update` | Agent编辑 | 编辑 Agent 配置 |
| `agent:delete` | Agent删除 | 删除 Agent |
| `agent:publish` | Agent发布/回滚 | 发布、下线、版本回滚 |
| `provider:read` | 供应商查看 | 模型供应商列表/详情 |
| `provider:create` | 供应商创建 | 新增供应商 |
| `provider:update` | 供应商编辑 | 编辑供应商、连接测试 |
| `provider:delete` | 供应商删除 | 删除供应商 |
| `model:read` | 模型查看 | 模型列表/详情 |
| `model:create` | 模型创建 | 添加模型 |
| `model:update` | 模型编辑 | 编辑模型配置、设为默认 |
| `model:delete` | 模型删除 | 删除模型 |
| `prompt:read` | Prompt查看 | Prompt 列表/详情/版本 |
| `prompt:create` | Prompt创建 | 新建 Prompt |
| `prompt:update` | Prompt编辑 | 编辑 Prompt |
| `prompt:delete` | Prompt删除 | 删除 Prompt |
| `prompt:publish` | Prompt发布/回滚 | 发布、版本回滚 |
| `knowledge:read` | 知识库查看 | 知识库/文档/分段查看、检索测试 |
| `knowledge:create` | 知识库创建 | 新建知识库 |
| `knowledge:update` | 知识库编辑 | 编辑配置、文档上传/重试/重新索引 |
| `knowledge:delete` | 知识库删除 | 删除知识库/文档 |
| `tool:read` | 工具查看 | 工具列表/详情、工具测试 |
| `tool:create` | 工具创建 | 注册工具 |
| `tool:update` | 工具编辑 | 编辑工具、启用/禁用 |
| `tool:delete` | 工具删除 | 删除工具 |
| `conversation:read` | 对话日志查看 | 对话列表/详情/标注查看 |
| `analytics:read` | 数据统计查看 | 用量/费用/评估报表 |

**系统模块（23 条）**

| 权限编码 | 名称 | 说明 |
|----------|------|------|
| `user:read` | 用户查看 | 用户列表/详情 |
| `user:create` | 用户创建 | 新建用户 |
| `user:update` | 用户编辑 | 编辑用户（现状无"重置密码"接口与按钮，本期不新增） |
| `user:delete` | 用户删除 | 删除用户 |
| `user:assign_roles` | 分配角色 | 给用户分配角色 |
| `role:read` | 角色查看 | 角色列表/详情 |
| `role:create` | 角色创建 | 新建角色 |
| `role:update` | 角色编辑 | 编辑角色 |
| `role:delete` | 角色删除 | 删除角色 |
| `role:assign_permissions` | 分配权限 | 给角色分配权限 |
| `permission:read` | 权限查看 | 权限列表 |
| `permission:create` | 权限创建 | 新建权限 |
| `permission:update` | 权限编辑 | 编辑权限（编码不可改） |
| `permission:delete` | 权限删除 | 删除权限 |
| `api_key:read` | API密钥查看 | 密钥列表（后端未实现，编码预留） |
| `api_key:create` | API密钥创建 | 同上 |
| `api_key:update` | API密钥编辑 | 同上 |
| `api_key:delete` | API密钥删除 | 同上 |
| `audit:read` | 审计日志查看 | 审计日志（后端未实现，编码预留） |
| `alert:read` | 告警查看 | 告警规则列表（后端未实现，编码预留） |
| `alert:manage` | 告警管理 | 新建/编辑/删除告警规则（编码预留） |
| `settings:read` | 系统配置查看 | 系统配置（编码预留） |
| `settings:update` | 系统配置编辑 | 系统配置（编码预留） |

### 5.4 内置角色与种子数据

替换 `init_data.py` 中现有的 `ROLE_DEFS` / `PERM_DEFS`：

| 角色 code | 名称 | 权限范围 |
|-----------|------|---------|
| `admin` | 管理员 | 全部 51 条（且演示账号 `admin` 保持 `is_superuser=True`） |
| `operator` | 运营人员 | 业务模块 `read/create/update` 全套（agent/provider/model/prompt/knowledge/tool 各 3 条，共 18 条）+ `agent:publish` 与 `prompt:publish` **不含** + 全部 `delete` **不含** + `conversation:read` + `analytics:read`（共 20 条）；系统管理**全无** |
| `viewer` | 只读访客 | 业务模块 `read` 8 条（agent/provider/model/prompt/knowledge/tool/conversation/analytics）；其余全无 |

演示账号（幂等种子）：

| 账号 | 角色 | 密码 | superuser |
|------|------|------|-----------|
| `admin` | admin | `123456` | ✅ |
| `operator`（新增） | operator | `111111` | ❌ |
| `viewer`（新增） | viewer | `111111` | ❌ |

种子更新策略（我的决定）：`init_data.py` 现逻辑在 users 表非空时整体跳过，无法更新既有库的权限数据。V2 要求提供权限/角色种子的**强制重建入口**（如 `init_data.py --force-auth` 或独立脚本），保证既有 `chenguang.db` 能升级到新权限目录；此为实现细节，构建者可自行选择形式。

### 5.5 后端强制校验机制

1. **权限聚合（实时，我的决定）**：新增 `get_user_permission_codes(user) -> set[str]`：**每请求实时**读取 user.roles（`selectin` 已加载）→ 各角色 permissions（需 `joinedload` 补充加载）并集；**不写入 JWT**、不做登录快照——权限变更自下一次请求起生效。超管直接放行。性能如需优化留待二期缓存，见风险 1。
2. **校验依赖**：新增工厂 `require_permissions(*codes)`（置于 `src/core/deps.py`），用法：

   ```python
   @router.delete("/{agent_id}", dependencies=[Depends(require_permissions("agent:delete"))])
   ```

   - 单接口通常挂 1 个编码；多编码时语义为 **AND**（须全部满足）——我的决定，构建者若有 OR 场景可自行扩展参数。
   - 无权限 → `raise BizException(code=403, message="无权限")` → HTTP 200 + `{"code":403,...}`（与项目异常惯例一致）。
3. **登录即可、无需权限编码的接口**：`POST /auth/login`、`GET /captcha`（免登录）；`GET /users/me`、`GET /users/me/permissions`、工作台 Dashboard 聚合接口（仅需登录）。
4. **挂接范围**：`src/modules/` 下全部业务模块的既有接口按 5.3 目录逐一挂接，映射规则：
   - 列表/详情/查询类 → `模块:read`
   - 创建 → `模块:create`，编辑/状态变更/文档处理 → `模块:update`，删除 → `模块:delete`
   - 特殊操作：版本回滚与发布 → `agent:publish` / `prompt:publish`；`PUT /users/{id}/roles` → `user:assign_roles`；`PUT /roles/{id}/permissions` → `role:assign_permissions`
   - 现有无认证保护的用户/角色/权限写接口（安全缺口）一并挂接。
5. **`get_current_user` 保持不变**（登录态校验），权限依赖叠加在其之上。

### 5.6 权限下发

- 新增接口 `GET /api/v1/users/me/permissions`，返回该用户权限编码扁平列表（合并去重）。响应示例：

  ```json
  {"code": 200, "message": "success", "data": {"permissions": ["agent:read", "agent:create", "conversation:read"]}}
  ```

  超管返回全目录编码（前端逻辑统一，无需特判；同时 `GET /users/me` 的 `is_superuser` 字段保留供展示）。
- 前端获取时机（我的决定）：App 挂载且已登录时拉取**一次**，存入 React Context（权限 Provider），**不落 localStorage**（避免陈旧权限）；刷新页面重新拉取；登出即清空。因此管理员变更权限后，用户**刷新页面**即见菜单/按钮变化（后端侧下一次请求即生效）。
- Mock 模式：返回全目录编码，保持现有"全部可见"的开发体验。

### 5.7 前端菜单过滤

`DashboardLayout` 的菜单项与权限映射（无权限 → **整项不渲染**）：

| 菜单 | 所需权限 |
|------|---------|
| 工作台 | 无需权限（登录即可见） |
| Agent管理 | `agent:read` |
| 模型管理（含子页 /models/providers） | `model:read`（子页另需 `provider:read`） |
| Prompt管理 | `prompt:read` |
| 知识库 | `knowledge:read` |
| 工具管理 | `tool:read` |
| 对话日志 | `conversation:read` |
| 数据统计 | `analytics:read` |
| 系统管理/用户管理 | `user:read` |
| 系统管理/角色管理 | `role:read` |
| 系统管理/权限管理 | `permission:read` |
| 系统管理/API密钥 | `api_key:read` |
| 系统管理/审计日志 | `audit:read` |
| 系统管理/告警规则 | `alert:read` |
| 系统管理/系统配置 | `settings:read` |

若系统管理子菜单**全部**无权限，则「系统管理」分组标题也不渲染。面包屑逻辑同步（不出现不可达菜单项）。

### 5.8 按钮级控制（隐藏）

- 规则：按钮所需权限缺失 → **不渲染**（非置灰）。
- 前端提供统一挂接方式（组件/hook 命名属实现细节，例如 `usePermission(code)` 或 `<Authorized code="agent:create">` 包装器）。
- 主要挂接点：
  - 各列表页「新建」→ `模块:create`；行内「编辑」→ `模块:update`；行内「删除」→ `模块:delete`
  - Agent/Prompt 详情页「发布」「回滚」→ `agent:publish` / `prompt:publish`
  - 知识库文档「上传/重试/重新索引」→ `knowledge:update`；文档「删除」→ `knowledge:delete`
  - 用户管理「分配角色」→ `user:assign_roles`；角色管理「分配权限」→ `role:assign_permissions`
  - 模型/供应商、工具页同理按 5.3 目录对应。

### 5.9 路由守卫升级

- `AuthGuard` 扩展为支持"权限判定"（沿用组件名或改名 `PermissionGuard`，实现细节自定）：
  1. 未登录 → 重定向 `/login`（现有行为不变）；
  2. 已登录但当前路由所需权限缺失 → 渲染 **403 无权限页面**（提示"无权限访问该页面，请联系管理员"），不重定向、不闪跳。
- 路由→权限映射规则（我的决定）：与 5.7 菜单映射一致——`create` 路由挂 `模块:create`，`edit` 路由挂 `模块:update`，**列表/详情/test/monitor/versions/segments 等只读子路由一律挂 `模块:read`**。完整映射：

  | 路由 | 权限 |
  |------|------|
  | `/agents`、`/agents/:id`、`/agents/:id/test`、`/agents/:id/versions`、`/agents/:id/monitor` | `agent:read` |
  | `/agents/create` | `agent:create` |
  | `/agents/:id/edit` | `agent:update` |
  | `/models` | `model:read` |
  | `/models/providers` | `provider:read` |
  | `/prompts`、`/prompts/:id/versions` | `prompt:read` |
  | `/prompts/create` | `prompt:create` |
  | `/prompts/:id`（编辑复用页） | `prompt:update` |
  | `/knowledge`、`/knowledge/:id`、`/knowledge/:id/documents`、`/knowledge/:id/segments`、`/knowledge/:id/test` | `knowledge:read` |
  | `/knowledge/create` | `knowledge:create` |
  | `/tools`、`/tools/:id` | `tool:read` |
  | `/tools/create` | `tool:create` |
  | `/conversations`、`/conversations/:id` | `conversation:read` |
  | `/analytics`、`/analytics/costs`、`/analytics/evaluation` | `analytics:read` |
  | `/system/users`、`/system/roles`、`/system/permissions`、`/system/api-keys`、`/system/audit`、`/system/alerts`、`/system/settings` | 见 5.7 各菜单对应的 `:read`（`settings` 对应 `settings:read`） |
- 403 页面为独立可复用组件。

### 5.10 错误语义汇总

| 场景 | 后端返回 | 前端行为 |
|------|---------|---------|
| 未登录 / token 过期 | `BizException` → HTTP 200 + `{"code":401,...}` | `apiClient` 须识别**业务码 401**（现状只识别 HTTP 401，需改造，见 6 变更清单）→ 跳转 `/login` |
| 已登录但接口无权限 | `{"code":403,"message":"无权限",...}`（HTTP 200） | 停留当前页，toast 提示"无权限"；不跳登录 |
| 路由直达无权限页面 | （前端本地判定） | 渲染 403 页面组件 |

---

## 6. 变更清单

### 后端

| 变更 | 类型 |
|------|------|
| `src/core/deps.py`：新增 `require_permissions` 依赖工厂、权限聚合函数 | 新增 |
| `GET /api/v1/users/me/permissions` | 新增接口 |
| 全部业务模块既有接口挂权限校验（含现存安全缺口） | 修改 |
| `init_data.py`：权限目录/角色/演示账号种子重建 + 强制重建入口 | 修改 |
| `src/modules/user/schema.py`：`UserRead` 新增 `is_superuser` 字段（前端展示与超管判定用） | 修改 |
| `test/test_jwt.py::test_my_token` 硬编码过期 token 改为动态生成；`test_file_uploader` 增加 `skipif`（MinIO 不可用时跳过）——修复既有 2 个失败测试 | 修改 |
| 数据库 schema | **无变化**（Permission 表不加字段 → 无需 alembic 迁移；种子数据更新不是迁移） |

### 前端

| 变更 | 类型 |
|------|------|
| `services/auth.ts`（或新 `permissions` 服务）：登录后拉取并缓存权限列表（Context） | 新增 |
| `layouts/DashboardLayout.tsx`：菜单按权限过滤渲染 | 修改 |
| 权限判断 hook / `Authorized` 包装组件 | 新增 |
| `AuthGuard.tsx`：升级支持权限判定 | 修改 |
| `services/api/client.ts`：`handleResponse` 识别业务码 401 → 跳转 `/login`（现状只识别 HTTP 401） | 修改 |
| 新增 403 无权限页面组件 | 新增 |
| 各页面写操作按钮按 5.8 挂接 | 修改 |
| `services/mock/`：mock 权限目录对齐 51 条权威清单 | 修改 |

---

## 7. 验收标准

1. **登录**：正确验证码+正确密码登录成功；验证码错误/过期、密码错误、账号禁用分别返回对应业务码（现状保持）。
2. **operator 登录**：菜单见「工作台+6 个业务模块+对话日志+数据统计」，**无系统管理**；Agent 列表页可见「新建/编辑」，**不可见「删除」**；Agent/Prompt 详情页无「发布/回滚」按钮。
3. **operator 越权直连**：直接 `DELETE /api/v1/agents/{id}`（携带 operator token）→ `{"code":403}`，记录不被删除。
4. **operator 直达 URL**：访问 `/system/users` → 403 页面，不进入用户管理页。
5. **viewer 登录**：全部业务页面只读（无任何 新建/编辑/删除/发布 按钮）；菜单仅只读项。
6. **admin 登录**：全部菜单、全部按钮可见（superuser 绕过校验）。
7. **未登录直连任何业务接口** → 业务码 401（含当前无保护的写接口）；前端自动跳 `/login`。
8. **权限变更时效**：admin 给 operator 增删权限后，operator **刷新页面**即见菜单/按钮变化，接口权限判定同步变化（实时生效，无需重新登录）。
9. **种子脚本**：全新库执行 `init_data.py` 得到 3 角色 51 权限 3 演示账号；既有库通过强制重建入口升级成功。
10. `npm run lint` 与后端 `pytest` 全绿（本期顺带修复既有 2 个失败：`test_jwt.py::test_my_token` 硬编码过期 token、`test_file_uploader` 依赖 MinIO）。

---

## 8. 我的决定清单（请审阅时重点核对）

| # | 决定 | 理由 |
|---|------|------|
| 1 | 权限目录 51 条（比对话中"约40条"略扩，补齐 api_key/alert/settings 预留编码） | 目录必须覆盖全部菜单与按钮，预留编码避免二期再改 |
| 2 | 无权限接口返回 HTTP 200 + 业务码 403 | 与项目 BizException 惯例一致 |
| 3 | `require_permissions` 多编码语义 = AND | 场景极少，先简单 |
| 4 | 权限存 React Context、不落 localStorage | 避免陈旧权限；每次刷新重取成本可接受 |
| 5 | 新增 operator/viewer 演示账号（密码 `111111`；admin 保持 `123456`）——用户审阅指定 | 验收三角色场景必需 |
| 6 | 权限编码不使用通配符 | 通配符使按钮级控制失效 |
| 7 | mock 层返回全目录编码 | 保持 Mock 模式全可见的开发体验 |
| 8 | 无 schema 变化、无 alembic 迁移 | Permission 模型不动 |
| 9 | 种子更新需提供强制重建入口 | 现有 init_data 幂等逻辑跳过非空库 |
| 10 | 权限校验每请求实时聚合（不写 JWT、不做登录快照），变更下一次请求即生效 | 符合"改权限立刻见效"的企业预期；实现最简单；性能留待二期缓存 |
| 11 | 前端 `apiClient` 识别业务码 401（不只 HTTP 401）→ 跳转登录 | 后端 BizException 惯例返回 HTTP 200 + code 401，现状前端不会跳转（Review 证实的断点） |
| 12 | 只读子路由（详情/test/monitor/versions/segments）一律挂 `模块:read`，见 5.9 映射表 | 避免为只读页面增设编码 |
| 13 | `user:update` 描述去掉"重置密码"，本期不新增该接口/按钮 | 现状无此接口与按钮（Review 证实），挂接点不存在 |
| 14 | 顺带修复既有 2 个失败测试（动态 token / skipif），使 pytest 全绿 | 为本期实现与验收提供干净基线 |

---

## 9. 风险与后续事项

1. **每请求权限聚合的查询开销**：角色已 `selectin` 加载，权限需 `joinedload`，开销可控；如成为瓶颈，二期对"用户→权限编码"加 Redis 缓存（角色变更时失效）。
2. **对话/分析权限粒度**：`conversation:read`、`analytics:read` 当前各一条；后端实现对话标注、导出、报表细分时再按需增编码（如 `conversation:annotate`）。
3. **前后端编码迁移**：前端旧 mock 31 条（含 `agent:use`/`agent:write` 等目录外编码）需对齐 51 条权威清单并清理，页面挂接时逐一核对。
4. **未实现模块的前端预过滤**：api_key/audit/alert/settings 后端不存在，前端菜单过滤先行；后端实现时必须按目录挂权限，防止遗漏。
5. **既有演示数据**：chenguang.db 中旧权限编码数据将被种子重建替换，历史演示数据不受影响。
