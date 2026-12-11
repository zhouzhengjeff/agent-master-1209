# 10 Agent 管理（Agent）

> 前缀：`/api/v1/agents` · 标签：`Agent管理`
> 生命周期：`draft`（创建默认）→ `active`（start）↔ `inactive`（stop）。版本：初始 `v0.1`，`publish` 递增次版本（`v1.2 → v1.3`）并写 `AgentVersion` 快照，`rollback` 按 `version_id` 回退。

## 数据模型

### AgentRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| name | string | 名称 |
| description | string? | 描述 |
| type | string | Agent 类型（如 `chat` / `workflow`） |
| status | string | `draft` / `active` / `inactive` |
| model_id | int? | 绑定的模型（`models.id`） |
| config | dict? | Agent 配置（见 `AgentConfigSchema`） |
| success_rate | float | 成功率 % |
| call_count_7d | int | 近 7 天调用次数 |
| version | string | 当前版本号（初始 `v0.1`） |
| created_by | string? | 创建人（当前 handler 未注入 → `null`） |
| created_at / updated_at | datetime | 时间戳 |

### AgentConfigSchema（请求侧 `config`）

| 字段 | 类型 | 约定内容 |
|------|------|----------|
| model | dict? | `{modelId, temperature, maxTokens, topP}` |
| prompt | dict? | `{systemPrompt, promptTemplateId}` |
| rag | dict? | `{enabled, knowledgeBaseIds, ...}` |
| tools | dict? | `{enabled, toolIds}` |
| advanced | dict? | `{welcomeMessage, suggestedQuestions, ...}` |

> `config` 内部键未由 Pydantic 强约束（自由 dict），上表为 service/前端约定的形态。

### AgentCreate / AgentUpdate

| Schema | 字段 |
|--------|------|
| AgentCreate | `name` ✅ · `description?` · `type` ✅ · `model_id: int?` · `config: AgentConfigSchema?` |
| AgentUpdate | `name?` · `description?` · `type?` · `model_id?` · `config?` |

### AgentVersionRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 版本主键（回滚时作为 `version_id`） |
| agent_id | int | 所属 Agent |
| version | string | 版本号快照 |
| config | dict? | 配置快照 |
| changelog | string? | 发布说明 |
| is_current | bool | 是否为当前版本 |
| published_by | string? | 发布人 |
| published_at | datetime? | 发布时间 |

---

## 1. POST /agents — 创建 Agent

- **权限**：`agent:create`

```json
{ "name": "售后助手", "description": "处理退货与咨询", "type": "chat", "model_id": 1,
  "config": { "model": { "modelId": 1, "temperature": 0.7, "maxTokens": 2048 },
              "prompt": { "systemPrompt": "你是专业客服", "promptTemplateId": 1 },
              "rag": { "enabled": true, "knowledgeBaseIds": [1] },
              "tools": { "enabled": true, "toolIds": [1] },
              "advanced": { "welcomeMessage": "你好，有什么可以帮你？", "suggestedQuestions": ["退货政策"] } } }
```

**响应** `ResponseSchema[AgentRead]`（`status: "draft"`，`version: "v0.1"`）

---

## 2. GET /agents — Agent 列表

- **权限**：`agent:read`
- **Query**：`page`、`page_size`、`keyword`
- **响应** `ResponseSchema[PageResult[AgentRead]]`

---

## 3. GET /agents/{agent_id} — Agent 详情

- **权限**：`agent:read` · **Path**：`agent_id: int`
- **响应** `ResponseSchema[AgentRead]`
- **业务错误**：`45001 Agent 不存在`

---

## 4. PUT /agents/{agent_id} — 更新 Agent

- **权限**：`agent:update`
- **Path**：`agent_id: int`
- **请求体** `AgentUpdate`（只更新提交的字段）
- **响应** `ResponseSchema[AgentRead]`
- **业务错误**：`45001 Agent 不存在`

---

## 5. DELETE /agents/{agent_id} — 删除 Agent

- **权限**：`agent:delete`（operator/viewer → 403；PRD 验收 3 的矩阵场景）
- **Path**：`agent_id: int`
- **响应** `ResponseSchema`（`data: null`）
- **业务错误**：`45001 Agent 不存在`

> operator 直连此接口返回 `{"code":403,"message":"无权限","data":null}`，且校验先于 service，Agent 未被删除。

---

## 6. POST /agents/{agent_id}/start — 启动 Agent

- **权限**：`agent:update`
- **行为**：`status → "active"`（真实加载模型/初始化连接为 TODO）
- **响应** `ResponseSchema[AgentRead]`
- **业务错误**：`45001 Agent 不存在`、`45002 Agent 已在运行中`（当前已是 `active`）

---

## 7. POST /agents/{agent_id}/stop — 停止 Agent

- **权限**：`agent:update`
- **行为**：`status → "inactive"`
- **响应** `ResponseSchema[AgentRead]`
- **业务错误**：`45001 Agent 不存在`、`45003 Agent 已停止`（当前已是 `inactive`）

---

## 8. POST /agents/{agent_id}/publish — 发布版本

- **权限**：`agent:publish`（operator 无此编码 → 403）
- **Path**：`agent_id: int`
- **请求体** `PublishRequest`：`{ "changelog": "接入知识库检索" }`（`changelog` 默认 `""`）

**行为**：版本号次位 +1；旧快照 `is_current` 置 false；以当前 `config` 写新快照；主表 `version` 更新。

**响应** `ResponseSchema[AgentRead]`（示例首次发布：`v0.1 → v0.2`）

```json
{ "code": 200, "message": "success",
  "data": { "id": 1, "name": "售后助手", "type": "chat", "status": "active", "model_id": 1,
            "config": { "model": { "modelId": 1, "temperature": 0.7, "maxTokens": 2048 }, "...": "..." },
            "success_rate": 0.0, "call_count_7d": 0, "version": "v0.2", "created_by": null,
            "created_at": "2026-12-11T10:00:00", "updated_at": "2026-12-11T11:00:00" } }
```

**业务错误**：`45001 Agent 不存在`

---

## 9. GET /agents/{agent_id}/versions — 版本列表

- **权限**：`agent:read`
- **Path**：`agent_id: int`
- **响应** `ResponseSchema[list[AgentVersionRead]]`

```json
{ "code": 200, "message": "success",
  "data": [ { "id": 2, "agent_id": 1, "version": "v0.2", "config": { "...": "..." },
              "changelog": "接入知识库检索", "is_current": true, "published_by": null,
              "published_at": "2026-12-11T11:00:00" },
            { "id": 1, "agent_id": 1, "version": "v0.1", "config": { "...": "..." },
              "changelog": "初版", "is_current": false, "published_by": null,
              "published_at": "2026-12-10T09:00:00" } ] }
```

**业务错误**：无（Agent 不存在时返回 `data: []`）

---

## 10. POST /agents/{agent_id}/rollback — 回滚版本

- **权限**：`agent:publish`
- **Path**：`agent_id: int`
- **请求体** `RollbackRequest`：`{ "version_id": 1 }`

**行为**：用目标快照的 `config` 覆盖当前配置，主表 `version` 改回目标版本号（不新增版本号），目标快照 `is_current` 置 true。

**响应** `ResponseSchema[AgentRead]`
**业务错误**：`45001 Agent 不存在`、`45004 版本不存在`（version_id 不存在或不属于该 Agent）
