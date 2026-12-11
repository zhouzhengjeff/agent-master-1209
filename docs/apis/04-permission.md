# 04 权限管理（Permission）

> 前缀：`/api/v1/permissions` · 标签：`权限`
> 权限目录的权威清单是 `src/core/permissions_catalog.py`（51 条）；数据库 `permissions` 表由种子脚本 `init_data.py --force-auth` 按目录写入。本模块的 CRUD 用于查询与自定义扩展权限。

## 数据模型

### PermissionRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| code | string | 权限编码，格式 `module:action`（全局唯一，创建后不可改） |
| name | string | 权限名称 |
| description | string? | 说明 |

### PermissionCreate / PermissionUpdate

| Schema | 字段 |
|--------|------|
| PermissionCreate | `code: string` ✅ · `name: string` ✅ · `description: string?` |
| PermissionUpdate | `name: string?` · `description: string?`（`code` 不可改） |

---

## 1. GET /permissions/ — 获取所有权限列表

- **权限**：`permission:read`
- **路径注意**：**必须带结尾斜杠** `/api/v1/permissions/`。不带斜杠的 `GET /api/v1/permissions` 实测返回 **HTTP 405** `{"detail":"Method Not Allowed"}`（该路径下已注册 `/search`、`/{permission_id}` 子路由，FastAPI 不会自动重定向补斜杠）
- **响应** `ResponseSchema[list[PermissionRead]]`（不分页；种子数据后为 51 条，按目录序）

```json
{ "code": 200, "message": "success",
  "data": [ { "id": 1, "code": "agent:read", "name": "Agent查看", "description": "Agent 列表/详情/版本查看" },
            { "id": 2, "code": "agent:create", "name": "Agent创建", "description": "新建 Agent" } ] }
```

---

## 2. GET /permissions/search — 分页搜索权限

- **权限**：`permission:read`
- **Query**：`page`、`page_size`、`keyword`（模糊匹配 code/name）

**响应** `ResponseSchema[PageResult[PermissionRead]]`

---

## 3. GET /permissions/{permission_id} — 获取权限详情

- **权限**：`permission:read`
- **Path**：`permission_id: int`
- **响应** `ResponseSchema[PermissionRead]`
- **业务错误**：`40003 权限不存在`（常量 `ERR_PERM_NOT_FOUND = 40003`，与登录失败码撞码，见 [README §7.1](README.md#7-已知问题与实现备注与实现保持一致不粉饰)）

---

## 4. POST /permissions — 创建权限

- **权限**：`permission:create`
- **请求体** `PermissionCreate`

```json
{ "code": "report:read", "name": "报表查看", "description": "自定义报表只读" }
```

**响应** `ResponseSchema[PermissionRead]`

**业务错误**：`30001 权限码已存在`

> 自定义编码不会自动授予任何角色；需通过 `PUT /roles/{role_id}/permissions` 分配。前端镜像目录 `app/src/services/permissions-catalog.ts` 需同步新增，否则按钮/路由不会识别该编码。

---

## 5. PUT /permissions/{permission_id} — 更新权限

- **权限**：`permission:update`
- **Path**：`permission_id: int`
- **请求体** `PermissionUpdate`（仅 `name`、`description` 可改）
- **响应** `ResponseSchema[PermissionRead]`
- **业务错误**：`40003 权限不存在`

---

## 6. DELETE /permissions/{permission_id} — 删除权限

- **权限**：`permission:delete`
- **Path**：`permission_id: int`

**响应**（message 为该模块特有的 `"permission 删除成功"`）

```json
{ "code": 200, "message": "permission 删除成功", "data": null }
```

> ⚠️ 实现备注（实测）：service 中"先查再删"的代码已被注释掉，改为 `delete_by_id` 直接删除——删除不存在的 `permission_id` 同样返回成功信封。

> ⚠️ 删除内置角色的权限会即时影响所有持有该角色的用户（下一次请求即失去该编码），生产上请谨慎。

---

## 与 `/users/me/permissions` 的区别

| 接口 | 作用 | 返回 |
|------|------|------|
| `GET /permissions/` | 权限**字典**（全平台 51 条） | `PermissionRead[]`（含 id/name/description） |
| `GET /users/me/permissions` | 当前用户**可用**权限（并集去重） | `PermissionsRead{ permissions: string[] }` |
