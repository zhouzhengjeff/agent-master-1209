# 程光 Agent 平台 API 文档

> **版本**: v1.0.0 | **文档生成时间**: 2026-12-11
> **依据**: 后端 FastAPI 运行时 `app.openapi()` 实际导出（50 个 OpenAPI path / 78 个 operation），并与 `docs/test/backend/RBAC_TEST_REPORT.md`、`docs/design/plans/overview-plan.md`（§5 跨模块契约）交叉验证。
> **机读规范**: [openapi.json](openapi.json)（OpenAPI 3.1.0，与代码实时一致；服务运行时可访问 `/openapi.json`、`/docs`（Swagger UI）、`/redoc`）

---

## 1. 概述

| 项 | 值 |
|----|----|
| 框架 | FastAPI + SQLAlchemy async + Pydantic v2。`requirements.txt` 声明：FastAPI 0.135.1 / Starlette 0.52.1 / SQLAlchemy 2.0.48 / Pydantic 2.12.5；本机实际解释器为 Python 3.14.11，已安装 FastAPI 0.115.6 / Starlette 0.41.3 / SQLAlchemy 2.1.6（见 §7.14） |
| Base URL | `http://localhost:8080/api/v1`（`/health` 位于根路径，不带前缀） |
| 数据格式 | `application/json`（文件上传除外，为 `multipart/form-data`） |
| 认证 | JWT Bearer：`Authorization: Bearer <access_token>`（HS256，有效期 **30 分钟**，claims: `sub`=user_id、`username`、`email`、`iat`、`exp`） |
| 授权 | RBAC 权限编码（`module:action`，51 条目录），每请求实时聚合，不写 JWT、不缓存 |
| CORS | 允许 `http://localhost:3000`、`http://localhost:5173`（携带凭证） |
| 演示账号 | `admin/123456`（superuser，绕过全部权限校验）、`operator/111111`（20 条权限）、`viewer/111111`（8 条 `:read` 权限） |

## 2. 文档索引

| 文档 | 模块 | 路由数 |
|------|------|--------|
| [01-auth.md](01-auth.md) | 认证与验证码（Auth / Captcha） | 3 |
| [02-user.md](02-user.md) | 用户管理（User） | 9 |
| [03-role.md](03-role.md) | 角色管理（Role） | 7 |
| [04-permission.md](04-permission.md) | 权限管理（Permission） | 6 |
| [05-provider.md](05-provider.md) | 模型供应商（Provider） | 6 |
| [06-model.md](06-model.md) | 模型管理（Model） | 5 |
| [07-prompt.md](07-prompt.md) | Prompt 管理（Prompt） | 8 |
| [08-knowledge.md](08-knowledge.md) | 知识库管理（Knowledge） | 15 |
| [09-tool.md](09-tool.md) | 工具管理（Tool） | 8 |
| [10-agent.md](10-agent.md) | Agent 管理（Agent） | 10 |
| [11-system-misc.md](11-system-misc.md) | 健康检查与文档端点（System） | 1 |

## 3. 全局约定

### 3.1 统一响应信封

所有 `/api/v1` 接口（以及业务错误）都返回同一信封：

```json
{ "code": 200, "message": "success", "data": <T 或 null> }
```

**重要（项目异常惯例）**：业务失败（未登录、越权、资源不存在、认证业务码 40001–40004 等）的 **HTTP 状态码仍为 200**，失败信息通过信封中的 `code` 字段表达。调用方必须读取 `code` 判断成败，不能只看 HTTP 状态码。

仅两类例外走真实 HTTP 状态码：

| 场景 | HTTP | 响应体 |
|------|------|--------|
| Pydantic 入参校验失败（缺字段、类型错误、`page_size>100` 等） | 422 | FastAPI 默认 `{"detail":[{"loc":[...],"msg":"...","type":"..."}]}` |
| 未捕获的服务器内部错误 | 500 | `{"code":500,"message":"服务器内部错误","data":null}` |

`GET /health`（根路径）返回裸 JSON `{"status":"ok"}`，不带信封。

### 3.2 认证与权限模型

依赖链：`require_permissions(*codes) → get_current_user → get_db`。

- **未登录 / token 缺失或过期 / 用户不存在 / 账号被禁用** → 业务码 `401`
- **已登录但缺少所需权限编码** → 业务码 `403`（`message: "无权限"`），校验先于业务逻辑执行，不触达 service，数据不会被修改
- 多编码 `require_permissions("a","b")` 语义为 **AND**（须全部满足）
- 权限 = 用户所有角色权限的**并集去重**；每请求实时聚合，权限变更自下一次请求起生效
- 超管 `is_superuser=True` 绕过校验，`GET /users/me/permissions` 返回全目录 51 条（按目录序）

**白名单**（免登录）：`POST /api/v1/auth/login`、`GET|POST /api/v1/captcha`、`GET /health`。
**仅需登录、无权限编码**：`GET /api/v1/users/me`、`GET /api/v1/users/me/permissions`。

内置角色权限集（详见 [§5 权限目录](#5-权限目录51-条)）：

| 角色 | 权限数 | 范围 |
|------|--------|------|
| admin | 51（且账号 `is_superuser=True`） | 全部 |
| operator | 20 | 6 业务模块 `read/create/update`（18）+ `conversation:read` + `analytics:read`；**不含**任何 `:delete`、`agent:publish`、`prompt:publish` 及全部系统编码 |
| viewer | 8 | agent/provider/model/prompt/knowledge/tool/conversation/analytics 的 `:read` |

### 3.3 分页

列表类接口统一注入 `PageParams`：

| 参数 | 类型 | 默认 | 约束 | 说明 |
|------|------|------|------|------|
| page | int | 1 | ≥1 | 页码，从 1 开始 |
| page_size | int | 10 | 1–100 | 每页条数 |
| keyword | string | null | - | 搜索关键词（模糊匹配） |

分页响应 `data` 为 `PageResult<T>`：

```json
{ "items": [ /* T* */ ], "total": 42, "page": 1, "page_size": 10 }
```

例外：`GET /api/v1/users`（legacy 列表）使用 `offset`（默认 0）/`limit`（默认 100），返回 `list<UserRead>` 而非 PageResult。

### 3.4 命名与版本约定

- URL 资源名用复数（`/agents`、`/knowledge-bases`），动作挂在子路径（`/{id}/publish`）
- **结尾斜杠敏感**：只有 `GET /api/v1/roles/`、`GET /api/v1/permissions/` 需要结尾斜杠（写成 `/roles`、`/permissions` 实测返回 HTTP 405）；其余列表接口 `/agents`、`/models`、`/tools`、`/prompts`、`/knowledge-bases`、`/providers`、`/users` 不带斜杠即可
- Agent / Prompt 使用语义化版本字符串（初始 `v0.1`），发布产生版本快照，可按 `version_id` 回滚
- 所有 `*Read` schema 为响应模型；`*Create` / `*Update` 为请求模型；Update 字段全部可选（PATCH 语义：只更新提交的字段）

### 3.5 最小调用链（curl）

```bash
# 1) 取验证码（本地开发可直接从 fakeredis / 返回的 image 读码）
curl -s http://localhost:8080/api/v1/captcha          # -> data.key / data.image

# 2) 登录换 token（captcha_key + captcha_code）
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"123456","captcha_key":"<key>","captcha_code":"<code>"}' \
  | python -c "import sys,json;print(json.load(sys.stdin)['data']['access_token'])")

# 3) 取当前用户权限集（前端菜单/按钮/路由的依据）
curl -s http://localhost:8080/api/v1/users/me/permissions -H "Authorization: Bearer $TOKEN"

# 4) 调用业务接口
curl -s http://localhost:8080/api/v1/agents?page=1&page_size=10 -H "Authorization: Bearer $TOKEN"
```

> Windows PowerShell 下 `$TOKEN` 语法不同；也可直接用 Swagger UI（`/docs`）点 Authorize 后试调。

## 4. API 总表

图例：🔓 免登录 · 🔑 仅需登录 · 其余为所需权限编码（多个为 AND）。

### 认证与验证码 → [01-auth.md](01-auth.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| GET | /api/v1/captcha | 获取验证码 | 🔓 |
| POST | /api/v1/captcha | 验证验证码 | 🔓 |
| POST | /api/v1/auth/login | 用户登录 | 🔓 |

### 用户 → [02-user.md](02-user.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| POST | /api/v1/users | 创建用户 | user:create |
| GET | /api/v1/users/search | 分页搜索用户 | user:read |
| GET | /api/v1/users/me | 获取当前登录用户信息 | 🔑 |
| GET | /api/v1/users/me/permissions | 获取当前用户权限编码列表 | 🔑 |
| GET | /api/v1/users/{user_id} | 获取用户详情（含角色） | user:read |
| GET | /api/v1/users | 用户列表（legacy offset/limit） | user:read |
| PUT | /api/v1/users/{user_id}/roles | 给用户分配角色 | user:assign_roles |
| GET | /api/v1/users/{user_id}/roles | 查看用户的角色列表 | user:read |
| DELETE | /api/v1/users/{user_id} | 删除用户 | user:delete |

### 角色 → [03-role.md](03-role.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| GET | /api/v1/roles/search | 分页搜索角色 | role:read |
| POST | /api/v1/roles | 创建角色 | role:create |
| GET | /api/v1/roles/{role_id} | 获取角色详情 | role:read |
| GET | /api/v1/roles/ | 获取所有角色列表 | role:read |
| PUT | /api/v1/roles/{role_id} | 更新角色 | role:update |
| DELETE | /api/v1/roles/{role_id} | 删除角色 | role:delete |
| PUT | /api/v1/roles/{role_id}/permissions | 给角色分配权限 | role:assign_permissions |

### 权限 → [04-permission.md](04-permission.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| GET | /api/v1/permissions/search | 分页搜索权限 | permission:read |
| GET | /api/v1/permissions/{permission_id} | 获取权限详情 | permission:read |
| GET | /api/v1/permissions/ | 获取所有权限列表 | permission:read |
| POST | /api/v1/permissions | 创建权限 | permission:create |
| PUT | /api/v1/permissions/{permission_id} | 更新权限（编码不可改） | permission:update |
| DELETE | /api/v1/permissions/{permission_id} | 删除权限 | permission:delete |

### 模型供应商 → [05-provider.md](05-provider.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| POST | /api/v1/providers | 创建供应商 | provider:create |
| GET | /api/v1/providers | 供应商列表 | provider:read |
| GET | /api/v1/providers/{provider_id} | 供应商详情 | provider:read |
| PUT | /api/v1/providers/{provider_id} | 更新供应商 | provider:update |
| DELETE | /api/v1/providers/{provider_id} | 删除供应商 | provider:delete |
| POST | /api/v1/providers/{provider_id}/test | 测试连接 | provider:update |

### 模型 → [06-model.md](06-model.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| POST | /api/v1/models | 添加模型 | model:create |
| GET | /api/v1/models | 模型列表（可按 provider_id 过滤） | model:read |
| GET | /api/v1/models/{model_id} | 模型详情 | model:read |
| PUT | /api/v1/models/{model_id} | 更新模型 | model:update |
| DELETE | /api/v1/models/{model_id} | 删除模型 | model:delete |

### Prompt → [07-prompt.md](07-prompt.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| POST | /api/v1/prompts | 创建 Prompt | prompt:create |
| GET | /api/v1/prompts | Prompt 列表 | prompt:read |
| GET | /api/v1/prompts/{prompt_id} | Prompt 详情 | prompt:read |
| PUT | /api/v1/prompts/{prompt_id} | 更新 Prompt | prompt:update |
| DELETE | /api/v1/prompts/{prompt_id} | 删除 Prompt | prompt:delete |
| POST | /api/v1/prompts/{prompt_id}/publish | 发布新版本 | prompt:publish |
| GET | /api/v1/prompts/{prompt_id}/versions | 版本列表 | prompt:read |
| POST | /api/v1/prompts/{prompt_id}/rollback | 回滚版本 | prompt:publish |

### 知识库 → [08-knowledge.md](08-knowledge.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| POST | /api/v1/knowledge-bases | 创建知识库 | knowledge:create |
| GET | /api/v1/knowledge-bases | 知识库列表 | knowledge:read |
| GET | /api/v1/knowledge-bases/{kb_id} | 知识库详情 | knowledge:read |
| PUT | /api/v1/knowledge-bases/{kb_id} | 更新知识库 | knowledge:update |
| PUT | /api/v1/knowledge-bases/{kb_id}/config | 更新分段/检索配置 | knowledge:update |
| DELETE | /api/v1/knowledge-bases/{kb_id} | 删除知识库 | knowledge:delete |
| POST | /api/v1/knowledge-bases/{kb_id}/documents | 上传文档（multipart） | knowledge:update |
| GET | /api/v1/knowledge-bases/{kb_id}/documents | 文档列表 | knowledge:read |
| DELETE | /api/v1/knowledge-bases/{kb_id}/documents/{doc_id} | 删除文档 | knowledge:delete |
| POST | /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/retry | 重试失败文档 | knowledge:update |
| GET | /api/v1/knowledge-bases/{kb_id}/documents/{doc_id}/segments | 文档分段列表 | knowledge:read |
| GET | /api/v1/knowledge-bases/{kb_id}/segments | 分段列表 | knowledge:read |
| PUT | /api/v1/knowledge-bases/{kb_id}/segments/{seg_id} | 编辑分段 | knowledge:update |
| DELETE | /api/v1/knowledge-bases/{kb_id}/segments/{seg_id} | 删除分段 | knowledge:delete |
| POST | /api/v1/knowledge-bases/{kb_id}/retrieval-test | 检索测试 | knowledge:read |

### 工具 → [09-tool.md](09-tool.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| POST | /api/v1/tools | 注册工具 | tool:create |
| GET | /api/v1/tools | 工具列表 | tool:read |
| GET | /api/v1/tools/{tool_id} | 工具详情 | tool:read |
| PUT | /api/v1/tools/{tool_id} | 更新工具 | tool:update |
| DELETE | /api/v1/tools/{tool_id} | 删除工具 | tool:delete |
| POST | /api/v1/tools/{tool_id}/enable | 启用工具 | tool:update |
| POST | /api/v1/tools/{tool_id}/disable | 禁用工具 | tool:update |
| POST | /api/v1/tools/{tool_id}/test | 测试工具 | tool:read |

### Agent → [10-agent.md](10-agent.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| POST | /api/v1/agents | 创建 Agent | agent:create |
| GET | /api/v1/agents | Agent 列表 | agent:read |
| GET | /api/v1/agents/{agent_id} | Agent 详情 | agent:read |
| PUT | /api/v1/agents/{agent_id} | 更新 Agent | agent:update |
| DELETE | /api/v1/agents/{agent_id} | 删除 Agent | agent:delete |
| POST | /api/v1/agents/{agent_id}/start | 启动 Agent | agent:update |
| POST | /api/v1/agents/{agent_id}/stop | 停止 Agent | agent:update |
| POST | /api/v1/agents/{agent_id}/publish | 发布版本 | agent:publish |
| GET | /api/v1/agents/{agent_id}/versions | 版本列表 | agent:read |
| POST | /api/v1/agents/{agent_id}/rollback | 回滚版本 | agent:publish |

### 系统 → [11-system-misc.md](11-system-misc.md)

| 方法 | 路径 | 摘要 | 权限 |
|------|------|------|------|
| GET | /health | 健康检查 | 🔓 |

## 5. 权限目录（51 条）

唯一权威来源：`src/core/permissions_catalog.py`（与前端 `app/src/services/permissions-catalog.ts` 逐条一致；需求出处 PRD §5.3）。格式 `module:action`，小写、允许下划线、**无通配符**。`GET /users/me/permissions` 按本表顺序下发。

### 业务模块（28 条）

| 编码 | 名称 | 说明 |
|------|------|------|
| agent:read | Agent查看 | Agent 列表/详情/版本查看 |
| agent:create | Agent创建 | 新建 Agent |
| agent:update | Agent编辑 | 编辑 Agent 配置 |
| agent:delete | Agent删除 | 删除 Agent |
| agent:publish | Agent发布/回滚 | 发布、下线、版本回滚 |
| provider:read | 供应商查看 | 模型供应商列表/详情 |
| provider:create | 供应商创建 | 新增供应商 |
| provider:update | 供应商编辑 | 编辑供应商、连接测试 |
| provider:delete | 供应商删除 | 删除供应商 |
| model:read | 模型查看 | 模型列表/详情 |
| model:create | 模型创建 | 添加模型 |
| model:update | 模型编辑 | 编辑模型配置、设为默认 |
| model:delete | 模型删除 | 删除模型 |
| prompt:read | Prompt查看 | Prompt 列表/详情/版本 |
| prompt:create | Prompt创建 | 新建 Prompt |
| prompt:update | Prompt编辑 | 编辑 Prompt |
| prompt:delete | Prompt删除 | 删除 Prompt |
| prompt:publish | Prompt发布/回滚 | 发布、版本回滚 |
| knowledge:read | 知识库查看 | 知识库/文档/分段查看、检索测试 |
| knowledge:create | 知识库创建 | 新建知识库 |
| knowledge:update | 知识库编辑 | 编辑配置、文档上传/重试/重新索引 |
| knowledge:delete | 知识库删除 | 删除知识库/文档 |
| tool:read | 工具查看 | 工具列表/详情、工具测试 |
| tool:create | 工具创建 | 注册工具 |
| tool:update | 工具编辑 | 编辑工具、启用/禁用 |
| tool:delete | 工具删除 | 删除工具 |
| conversation:read | 对话日志查看 | 对话列表/详情/标注查看（接口未实现） |
| analytics:read | 数据统计查看 | 用量/费用/评估报表（接口未实现） |

### 系统模块（23 条）

| 编码 | 名称 | 说明 |
|------|------|------|
| user:read | 用户查看 | 用户列表/详情 |
| user:create | 用户创建 | 新建用户 |
| user:update | 用户编辑 | 编辑用户（无"重置密码"接口，本期不新增） |
| user:delete | 用户删除 | 删除用户 |
| user:assign_roles | 分配角色 | 给用户分配角色 |
| role:read | 角色查看 | 角色列表/详情 |
| role:create | 角色创建 | 新建角色 |
| role:update | 角色编辑 | 编辑角色 |
| role:delete | 角色删除 | 删除角色 |
| role:assign_permissions | 分配权限 | 给角色分配权限 |
| permission:read | 权限查看 | 权限列表 |
| permission:create | 权限创建 | 新建权限 |
| permission:update | 权限编辑 | 编辑权限（编码不可改） |
| permission:delete | 权限删除 | 删除权限 |
| api_key:read / create / update / delete | API密钥* | 后端未实现，编码预留 |
| audit:read | 审计日志查看 | 后端未实现，编码预留 |
| alert:read | 告警查看 | 后端未实现，编码预留 |
| alert:manage | 告警管理 | 后端未实现，编码预留 |
| settings:read | 系统配置查看 | 编码预留 |
| settings:update | 系统配置编辑 | 编码预留 |

## 6. 业务错误码总表

失败均为 HTTP 200 + 信封 `code`。

### 全局

| code | message | 触发场景 |
|------|---------|----------|
| 200 | success | 成功 |
| 400 | 请求参数错误 | `BizException` 默认码；角色重名/无效 ID（角色模块）、用户名/邮箱已存在（用户模块） |
| 401 | 未登录或 token 已过期 / 用户不存在 / 账号已被禁用 | 所有受保护接口的登录态校验 |
| 403 | 无权限 | 权限校验失败（唯一越权出口） |
| 404 | 资源不存在 / 用户不存在 / 权限不存在 | 用户、权限模块的"不存在" |
| 422 | （FastAPI detail 数组） | Pydantic 入参校验失败（HTTP 422） |
| 500 | 服务器内部错误 | 未捕获异常（HTTP 500） |

### 认证（40001–40004，`src/core/exceptions.py`）

| code | message | 触发场景 |
|------|---------|----------|
| 40001 | 验证码不存在或已过期 | 登录/验证验证码时 key 无效（验证码 TTL 5 分钟） |
| 40002 | 验证码错误 | 验证码 code 不匹配 |
| 40003 | 用户名或密码错误 | 账号不存在与密码错误**合并**为此码（防账号枚举） |
| 40004 | 账号已被禁用 | `is_active=False` 的账号登录 |

> ⚠️ 已知冲突：供应商模块的历史错误码复用了 40001（供应商已存在）/ 40002（供应商不存在），与认证语义撞码（见 §7）。

### 按模块

| 模块 | code | message |
|------|------|----------|
| 用户 | 400 | 用户名已存在 / 邮箱已存在 |
| 用户 | 404 | 用户不存在（详情、角色列表） |
| 用户 | 30001 | 用户不存在（分配角色） |
| 用户 | 30002 | 有部分角色不存在（分配角色） |
| 角色 | *（字符串）* | `code` 字段直接是消息文本（如 `"角色 viewer-dup 已经存在"`、`"角色 999 不存在"`、`"权限 ID 列表中包含无效 ID"`），`message` 固定为 `"业务异常"` ⚠️见 §7.2 |
| 权限 | 30001 | 权限码已存在 |
| 权限 | 40003 | 权限不存在 ⚠️与登录 40003 撞码 |
| 供应商 | 40001 | 供应商 '{name}' 已存在 ⚠️撞码 |
| 供应商 | 40002 | 供应商不存在 ⚠️撞码 |
| 模型 | 41001 | 模型 '{model_id}' 已存在 |
| 模型 | 41002 | 供应商不存在 |
| 模型 | 41003 | 模型不存在 |
| Prompt | 42001 | Prompt 不存在 |
| Prompt | 42002 | 版本不存在 |
| 知识库 | 43001 | 知识库不存在 |
| 知识库 | 43002 | 文档不存在 / 不支持的文件类型: {mime} |
| 知识库 | 43003 | 分段不存在 |
| 知识库 | 43011 | 只有失败的文档才能重试 |
| 工具 | 44001 | 工具 '{name}' 已存在 |
| 工具 | 44002 | 工具不存在 |
| Agent | 45001 | Agent 不存在 |
| Agent | 45002 | Agent 已在运行中（start 时已 active） |
| Agent | 45003 | Agent 已停止（stop 时已 inactive） |
| Agent | 45004 | 版本不存在 |

> 实测校验方式：以内存 SQLite + 种子（51 权限 / 3 角色 / 3 账号）驱动 `app.openapi()` 同一套路由，逐一调用上述失败路径，返回码与本表一致（`ERR_PERM_NOT_FOUND = 40003` 见 `src/core/exceptions.py:15`）。

## 7. 已知问题与实现备注（与实现保持一致，不粉饰）

1. **供应商撞码**：`provider/service.py` 使用 40001（供应商已存在）/ 40002（供应商不存在），与认证业务码语义冲突；`permission/service.py` 使用 40003（权限不存在），与登录失败码冲突。前端按接口上下文解读可正常工作，统一整改待排期。
2. **角色模块把消息写进了 code**：`role/service.py` 用 `BizException(f"角色 {id} 不存在")` 单参数形式，字符串落到 `code` 字段、`message` 保持默认 `"业务异常"`。因此角色相关失败响应形如 `{"code":"角色 999 不存在","message":"业务异常","data":null}`——前端不能把该 `code` 当数字解析。
3. **用户模块内部混用码**：`assign_roles` 用 30001 表示"用户不存在"，其余用 404。
4. **删除类接口普遍不校验存在性**（实测）：`DELETE /users/{user_id}`、`DELETE /roles/{role_id}`、`DELETE /permissions/{permission_id}` 对不存在的 id 均返回成功信封（分别为 `data: null` / `data: null` / `data: null`，权限模块 message 为 `"permission 删除成功"`）。幂等，但无法据此判断是否真的删到了东西。
5. **`/roles/` 与 `/permissions/` 必须带结尾斜杠**：不带斜杠的 `GET /api/v1/roles`、`GET /api/v1/permissions` 返回 HTTP 405 `{"detail":"Method Not Allowed"}`（同路径已注册 `/search`、`/{id}` 子路由，FastAPI 不再自动重定向）。
6. **`GET /users/{user_id}` 路由顺序守护**：`/me`、`/me/permissions` 必须先于 `/{user_id}` 声明，否则 `me` 会被当作 int 解析报 422（矩阵测试已守护）。
7. **对话/统计/密钥/审计/告警/配置接口未实现**：conversation、analytics、api_key、audit、alert、settings 的权限编码已预留，无对应路由。
8. **`docs/openapi.json`（仓库根）为旧快照**（17 个 path，不含权限挂接），最新机读规范是本目录下的 [openapi.json](openapi.json)。
9. **验证码 TTL 5 分钟**存储于 Redis（本地开发为 fakeredis 内存实现），登录成功即消费（GET+DEL）。
10. **`created_by` / `published_by` 多数未注入**：只有 `POST /knowledge-bases/{kb_id}/documents` 通过 `user = Depends(require_permissions(...))` 注入当前用户；Prompt / Agent / Tool 的 create 与 publish handler 仅用 `dependencies=[...]`，service 侧默认 `current_user=None`，因此这些字段落库为 `null`（需要审计可追溯时改用返回值注入形态）。
11. **未校验主体存在性的接口**：`POST /knowledge-bases/{kb_id}/retrieval-test`（实现为 TODO）与 `GET /agents/{agent_id}/versions` 不校验主体存在，分别返回 `data: null` / `data: []`。
12. **启停/测试类接口为模拟实现**：`POST /providers/{id}/test`、`POST /tools/{id}/test` 的真实探活/执行逻辑在 service 中为 TODO，正常路径恒返回成功（供应商 test 恒返回 `latency_ms: 128`）。
13. **登录侧遗留写法**：`auth/service.py` 以 `message=ERR_LOGIN_FAILED`（常量整数）作为 message 传入，`BizException` 默认值不参与；实测响应 `code` 正确（40003/40004），但 `message` 字段是整数而非文案（测试 `test/test_auth_codes.py` 只断言 code）。
14. **依赖声明与本机环境不一致**：`requirements.txt` 钉 FastAPI 0.135.1 / Starlette 0.52.1 / SQLAlchemy 2.0.48，本机实际解析到 FastAPI 0.115.6 / Starlette 0.41.3 / SQLAlchemy 2.1.6（Python 3.14.11）。本文档描述的行为在两个版本组合下均实测通过（路由/信封/权限判定不依赖新版特性），但若按 `requirements.txt` 全新装环境，OpenAPI 版本号字段可能与本目录快照有细微差异，用 §8 的方式重新导出即可。

## 8. 重新生成本文档的机读规范

服务启动后（`uvicorn src.main:app --port 8080`），任一方式：

```bash
# 方式一：直接落盘
curl -s http://localhost:8080/openapi.json -o docs/apis/openapi.json

# 方式二：离线导出（无需启动服务）
python -c "import sys; sys.path.insert(0,'.'); from src.main import app; \
  import json; json.dump(app.openapi(), open('docs/apis/openapi.json','w',encoding='utf-8'), ensure_ascii=False, indent=2)"
```

## 9. 测试与验收依据

- 后端测试：47 passed, 1 skipped（MinIO 未启动）——详见 [RBAC_TEST_REPORT.md](../test/backend/RBAC_TEST_REPORT.md)
- 权限矩阵：11 模块全部业务接口挂 `require_permissions`，白名单外全路由守护测试通过；所有接口所需编码 ⊆ 51 条目录
- PRD §7 验收标准 1–10 全部达成（后端侧）
