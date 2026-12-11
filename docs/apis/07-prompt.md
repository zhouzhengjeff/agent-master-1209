# 07 Prompt 管理（Prompt）

> 前缀：`/api/v1/prompts` · 标签：`Prompt管理`
> 版本模型：语义化版本字符串（初始 `v0.1`），`publish` 递增次版本（`v1.2 → v1.3`）并生成 `PromptVersion` 快照；`rollback` 按 `version_id` 回退。

## 数据模型

### PromptRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| name | string | 名称 |
| description | string? | 描述 |
| category | string | 分类（默认 `general`） |
| tags | string[] | 标签（默认 `[]`） |
| content | string | Prompt 正文 |
| variables | PromptVariableSchema[] | 变量定义（默认 `[]`） |
| version | string | 当前版本号（初始 `v0.1`） |
| status | string | `draft`（默认）/ `published`（首次发布后） |
| created_by | string? | 创建人 user_id 字符串 |

### PromptVariableSchema

| 字段 | 类型 | 默认 | 说明 |
|------|------|------|------|
| name | string | - | 变量名（必填） |
| type | string | `string` | `string` / `number` / `boolean` / `text` |
| description | string | `""` | 说明 |
| default_value | string? | null | 默认值 |
| required | bool | true | 是否必填 |

### PromptCreate / PromptUpdate

| Schema | 字段 |
|--------|------|
| PromptCreate | `name` ✅ · `description?` · `category: str = "general"` · `tags: string[] = []` · `content` ✅ · `variables: PromptVariableSchema[] = []` |
| PromptUpdate | `name?` · `description?` · `category?` · `tags?` · `content?` · `variables?` |

### PromptVersionRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 版本主键（回滚时作为 `version_id`） |
| prompt_id | int | 所属 Prompt |
| version | string | 版本号快照 |
| content | string | 正文快照 |
| changelog | string? | 发布说明 |
| is_current | bool | 是否为当前版本 |
| published_by | string? | 发布人 |
| published_at | datetime? | 发布时间 |

---

## 1. POST /prompts — 创建 Prompt

- **权限**：`prompt:create`

```json
{ "name": "客服话术生成", "description": "售后场景", "category": "customer_service",
  "tags": ["售后", "中文"],
  "content": "你是一名客服。请针对 {{issue}} 给出回复，语气 {{tone}}。",
  "variables": [ { "name": "issue", "type": "text", "description": "用户问题", "required": true },
                 { "name": "tone", "type": "string", "default_value": "友善", "required": false } ] }
```

**响应** `ResponseSchema[PromptRead]`（`version: "v0.1"`，`status: "draft"`）

---

## 2. GET /prompts — Prompt 列表

- **权限**：`prompt:read`
- **Query**：`page`、`page_size`、`keyword`
- **响应** `ResponseSchema[PageResult[PromptRead]]`

---

## 3. GET /prompts/{prompt_id} — Prompt 详情

- **权限**：`prompt:read`
- **Path**：`prompt_id: int`
- **响应** `ResponseSchema[PromptRead]`
- **业务错误**：`42001 Prompt 不存在`

---

## 4. PUT /prompts/{prompt_id} — 更新 Prompt

- **权限**：`prompt:update`
- **Path**：`prompt_id: int`
- **请求体** `PromptUpdate`（草稿区编辑；不生成版本快照）
- **响应** `ResponseSchema[PromptRead]`
- **业务错误**：`42001 Prompt 不存在`

---

## 5. DELETE /prompts/{prompt_id} — 删除 Prompt

- **权限**：`prompt:delete`（operator/viewer → 403）
- **Path**：`prompt_id: int`
- **响应** `ResponseSchema`（`data: null`）
- **业务错误**：`42001 Prompt 不存在`

---

## 6. POST /prompts/{prompt_id}/publish — 发布新版本

- **权限**：`prompt:publish`（operator 无此编码 → 403）
- **Path**：`prompt_id: int`
- **请求体** `PublishRequest`

| 字段 | 类型 | 默认 |
|------|------|------|
| changelog | string | `""` |

```json
{ "changelog": "补充退货场景话术" }
```

**行为**：版本号次位 +1；旧版本 `is_current` 置 false；写入版本快照；主表 `version`/`status` 更新为 `published`。

**响应** `ResponseSchema[PromptRead]`（示例第二次发布）

```json
{ "code": 200, "message": "success",
  "data": { "id": 1, "name": "客服话术生成", "category": "customer_service", "tags": ["售后", "中文"],
            "content": "...", "variables": [ { "name": "issue", "type": "text", "description": "用户问题",
                                               "default_value": null, "required": true } ],
            "version": "v0.2", "status": "published", "created_by": "1" } }
```

**业务错误**：`42001 Prompt 不存在`

> 实现备注：当前 handler 未注入当前用户，`published_by` 落库为 `null`（与 knowledge 文档 `uploaded_by` 的注入方式不同）。

---

## 7. GET /prompts/{prompt_id}/versions — 版本列表

- **权限**：`prompt:read`
- **Path**：`prompt_id: int`
- **响应** `ResponseSchema[list[PromptVersionRead]]`

```json
{ "code": 200, "message": "success",
  "data": [ { "id": 2, "prompt_id": 1, "version": "v0.2", "content": "...",
              "changelog": "补充退货场景话术", "is_current": true, "published_by": null,
              "published_at": "2026-12-10T15:04:05" },
            { "id": 1, "prompt_id": 1, "version": "v0.1", "content": "...", "changelog": "初版",
              "is_current": false, "published_by": null, "published_at": "2026-12-09T10:00:00" } ] }
```

---

## 8. POST /prompts/{prompt_id}/rollback — 回滚版本

- **权限**：`prompt:publish`
- **Path**：`prompt_id: int`
- **请求体** `RollbackRequest`：`{ "version_id": 1 }`

**行为**：用目标版本 `content` 覆盖当前内容，主表 `version` 改回目标版本号（**不新增版本号**），并把目标版本 `is_current` 置 true。

**响应** `ResponseSchema[PromptRead]`
**业务错误**：`42001 Prompt 不存在`、`42002 版本不存在`（version_id 不存在或不属于该 Prompt）
