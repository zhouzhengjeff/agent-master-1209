# 03 角色管理（Role）

> 前缀：`/api/v1/roles` · 标签：`角色`
> 角色是权限的载体：`User ──< user_roles >── Role ──< role_permissions >── Permission`

## 数据模型

### RoleRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| code | string | 角色编码（唯一，如 `admin`/`operator`/`viewer`） |
| name | string | 角色名称 |
| description | string? | 描述 |
| permissions | PermissionRead[] | 权限列表，默认 `[]`（仅"角色详情"与"分配权限"接口填充） |

### RoleCreate / RoleUpdate / RoleAssignPermissions

| Schema | 字段 |
|--------|------|
| RoleCreate | `code: string` ✅ · `name: string` ✅ · `description: string?` |
| RoleUpdate | `name: string?` · `description: string?`（`code` 不可改） |
| RoleAssignPermissions | `permission_ids: int[]` ✅（全量替换） |

---

## 1. GET /roles/search — 分页搜索角色

- **权限**：`role:read`
- **Query**：`page`、`page_size`、`keyword`

**响应** `ResponseSchema[PageResult[RoleRead]]`

```json
{ "code": 200, "message": "success",
  "data": { "items": [ { "id": 1, "code": "admin", "name": "管理员", "description": "全部权限" },
                       { "id": 2, "code": "operator", "name": "运营", "description": "业务读写，无删除/发布" },
                       { "id": 3, "code": "viewer", "name": "访客", "description": "只读" } ],
            "total": 3, "page": 1, "page_size": 10 } }
```

---

## 2. POST /roles — 创建角色

- **权限**：`role:create`
- **请求体** `RoleCreate`

```json
{ "code": "auditor", "name": "审计员", "description": "只读全模块" }
```

**响应** `ResponseSchema[RoleRead]`（`permissions: []`）

**业务错误**（⚠️ 该模块 `code` 字段是消息文本，`message` 恒为 `"业务异常"`）

```json
{ "code": "角色 viewer-审计员 已经存在", "message": "业务异常", "data": null }
```

---

## 3. GET /roles/{role_id} — 获取角色详情（含权限列表）

- **权限**：`role:read`
- **Path**：`role_id: int`

**响应** `ResponseSchema[RoleRead]`，`data.permissions` 为该角色当前权限全集：

```json
{ "code": 200, "message": "success",
  "data": { "id": 3, "code": "viewer", "name": "访客", "description": "只读",
            "permissions": [ { "id": 1, "code": "agent:read", "name": "Agent查看", "description": "..." },
                             { "id": 6, "code": "provider:read", "name": "供应商查看", "description": "..." } ] } }
```

**业务错误**：`{"code":"角色 {role_id} 不存在","message":"业务异常"}`

---

## 4. GET /roles/ — 获取所有角色列表

- **权限**：`role:read`
- **路径注意**：**必须带结尾斜杠** `/api/v1/roles/`。不带斜杠的 `GET /api/v1/roles` 实测返回 **HTTP 405** `{"detail":"Method Not Allowed"}`（该路径下已注册 `/search`、`/{role_id}` 子路由，FastAPI 不会自动重定向补斜杠）
- **响应** `ResponseSchema[list[RoleRead]]`（不分页，无权限明细）

---

## 5. PUT /roles/{role_id} — 更新角色

- **权限**：`role:update`
- **Path**：`role_id: int`
- **请求体** `RoleUpdate`（字段可选；未提交的字段保持不变）

```json
{ "name": "高级运营", "description": "含发布权限" }
```

**响应** `ResponseSchema[RoleRead]`

**业务错误**：`{"code":"角色 {role_id} 不存在","message":"业务异常"}`

---

## 6. DELETE /roles/{role_id} — 删除角色

- **权限**：`role:delete`
- **Path**：`role_id: int`

**响应** `ResponseSchema[None]`

```json
{ "code": 200, "message": "success", "data": null }
```

> ⚠️ 实现备注（实测）：service 未做存在性校验，删除不存在的 `role_id` 同样返回成功信封；也不校验该角色是否仍被用户引用。

---

## 7. PUT /roles/{role_id}/permissions — 给角色分配权限

- **权限**：`role:assign_permissions`
- **Path**：`role_id: int`
- **请求体** `RoleAssignPermissions`：`{ "permission_ids": [1, 2, 3] }`（全量替换该角色的权限集）

**响应** `ResponseSchema[RoleRead]`，`data.permissions` 为分配后的权限集。

```json
{ "code": 200, "message": "success",
  "data": { "id": 2, "code": "operator", "name": "运营", "description": "...",
            "permissions": [ { "id": 1, "code": "agent:read", "name": "Agent查看" },
                             { "id": 4, "code": "agent:delete", "name": "Agent删除" } ] } }
```

**业务错误**：`{"code":"权限 ID 列表中包含无效 ID","message":"业务异常"}`

> **实时生效**（PRD §7 验收 8）：本接口写库后无缓存，持有该角色的用户**下一次请求**即按新权限集判定；前端刷新页面重新拉取 `/users/me/permissions` 后菜单与按钮即时更新。
