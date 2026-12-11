# 02 用户管理（User）

> 前缀：`/api/v1/users` · 标签：`User`
> 路由顺序约定：`/me`、`/me/permissions` 声明在 `/{user_id}` 之前（否则 `me` 会被当作 int 解析报 422）

## 数据模型

### UserRead（列表/当前用户视图）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| username | string | 用户名（唯一） |
| email | string | 邮箱（唯一） |
| is_active | bool | 是否启用；禁用账号无法登录（40004）、无法调用受保护接口（401） |
| is_superuser | bool | 超管标记；`True` 时绕过全部权限校验 |

### UserWithRolesRead（详情/分配角色视图）

| 字段 | 类型 | 说明 |
|------|------|------|
| id / username / email / is_active | - | 同上 |
| roles | RoleRead[] | 该用户的角色列表（默认 `[]`） |

### UserCreate

| 字段 | 类型 | 必填 |
|------|------|------|
| username | string | ✅ |
| email | string | ✅ |
| password | string | ✅（服务端 bcrypt 哈希存储） |

### UserAssignRoles

| 字段 | 类型 | 必填 |
|------|------|------|
| role_ids | int[] | ✅ |

---

## 1. POST /users — 创建用户

- **权限**：`user:create`
- **请求体**：`UserCreate`

**响应** `ResponseSchema[UserRead]`

```json
{ "code": 200, "message": "success",
  "data": { "id": 4, "username": "alice", "email": "alice@example.com",
            "is_active": true, "is_superuser": false } }
```

**业务错误**：`400 用户名已存在`、`400 邮箱已存在`

---

## 2. GET /users/search — 分页搜索用户

- **权限**：`user:read`
- **Query**：`page`、`page_size`、`keyword`（模糊匹配 username/email）

**响应** `ResponseSchema[PageResult[UserRead]]`

```json
{ "code": 200, "message": "success",
  "data": { "items": [ { "id": 1, "username": "admin", "email": "admin@example.com",
                         "is_active": true, "is_superuser": true } ],
            "total": 3, "page": 1, "page_size": 10 } }
```

---

## 3. GET /users/me — 获取当前登录用户信息

- **权限**：仅需登录（无权限编码）

**响应** `ResponseSchema[UserRead]`（示例为 operator 登录）

```json
{ "code": 200, "message": "success",
  "data": { "id": 2, "username": "operator", "email": "operator@example.com",
            "is_active": true, "is_superuser": false } }
```

---

## 4. GET /users/me/permissions — 获取当前用户权限编码列表

- **权限**：仅需登录（无权限编码）
- **实现**：`get_user_permission_codes` 每请求实时聚合 `user_roles → role_permissions → permissions`（显式 JOIN 查询，不走 ORM 懒加载）；不写 JWT、不缓存；下发顺序遵循 51 条目录序。
- **用途**：前端 `PermissionProvider` 登录后拉取一次，驱动菜单/按钮/路由权限门。

**响应** `ResponseSchema[PermissionsRead]`

| 字段 | 类型 | 说明 |
|------|------|------|
| data.permissions | string[] | 权限编码数组（并集去重；超管为全目录 51 条） |

operator 示例（20 条）：

```json
{ "code": 200, "message": "success",
  "data": { "permissions": [ "agent:read", "agent:create", "agent:update",
    "provider:read", "provider:create", "provider:update",
    "model:read", "model:create", "model:update",
    "prompt:read", "prompt:create", "prompt:update",
    "knowledge:read", "knowledge:create", "knowledge:update",
    "tool:read", "tool:create", "tool:update",
    "conversation:read", "analytics:read" ] } }
```

viewer 示例（8 条）：

```json
{ "code": 200, "message": "success",
  "data": { "permissions": [ "agent:read", "provider:read", "model:read", "prompt:read",
    "knowledge:read", "tool:read", "conversation:read", "analytics:read" ] } }
```

未登录 → `{"code":401,"message":"未登录或 token 已过期","data":null}`

---

## 5. GET /users/{user_id} — 获取用户详情（含角色）

- **权限**：`user:read`
- **Path**：`user_id: int`

**响应** `ResponseSchema[UserWithRolesRead]`

```json
{ "code": 200, "message": "success",
  "data": { "id": 2, "username": "operator", "email": "operator@example.com",
            "is_active": true,
            "roles": [ { "id": 2, "code": "operator", "name": "运营", "description": "...", "permissions": [] } ] } }
```

**业务错误**：`404 用户不存在`

---

## 6. GET /users — 用户列表（legacy）

- **权限**：`user:read`
- **Query**：`offset`（默认 0）、`limit`（默认 100）——注意此接口**不使用** PageParams，也不返回 PageResult
- **建议**：新代码请用 `GET /users/search`

**响应** `ResponseSchema[list[UserRead]]`

---

## 7. PUT /users/{user_id}/roles — 给用户分配角色

- **权限**：`user:assign_roles`
- **Path**：`user_id: int`
- **请求体** `UserAssignRoles`：`{ "role_ids": [1, 2] }`（全量替换）

**响应** `ResponseSchema[UserWithRolesRead]`

```json
{ "code": 200, "message": "success",
  "data": { "id": 4, "username": "alice", "email": "alice@example.com", "is_active": true,
            "roles": [ { "id": 2, "code": "operator", "name": "运营" },
                       { "id": 3, "code": "viewer", "name": "访客" } ] } }
```

**业务错误**：`30001 用户不存在`、`30002 有部分角色不存在`

> 生效方式：分配后**无需**该用户重新登录——其下一次请求（或刷新页面重新拉取 `/users/me/permissions`）即读到新权限集。

---

## 8. GET /users/{user_id}/roles — 查看用户的角色列表

- **权限**：`user:read`
- **Path**：`user_id: int`

**响应** `ResponseSchema[list[RoleRead]]`（无角色时 `data: []`）

**业务错误**：`404 用户不存在`

---

## 9. DELETE /users/{user_id} — 删除用户

- **权限**：`user:delete`（operator/viewer 均无此编码 → 403）
- **Path**：`user_id: int`

**响应** `ResponseSchema[bool]`，实际返回 `data: null`

```json
{ "code": 200, "message": "success", "data": null }
```

> ⚠️ 实现备注（实测）：删除**不校验用户是否存在**，删除不存在的 `user_id` 同样返回成功信封；也**不会**联动清理该用户的 `user_roles` 行。

---

## 越权行为示例

| 调用方 | 请求 | 结果 |
|--------|------|------|
| 匿名 | GET /api/v1/users/search | `{"code":401,"message":"未登录或 token 已过期","data":null}` |
| viewer | POST /api/v1/users | `{"code":403,"message":"无权限","data":null}`（校验先于 service，用户未被创建） |
| operator | DELETE /api/v1/users/4 | `{"code":403,"message":"无权限","data":null}`（用户未被删除） |
| operator | GET /api/v1/users/search | `{"code":403,"message":"无权限","data":null}`（operator 无 `user:read`） |
| admin | 任意 | 通过（`is_superuser=True` 绕过） |
