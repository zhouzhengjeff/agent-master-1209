# 09 工具管理（Tool）

> 前缀：`/api/v1/tools` · 标签：`工具管理`

## 数据模型

### ToolRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| name | string | 工具名（唯一） |
| description | string? | 描述 |
| type | string | `builtin` / `http_api` / `custom_function` |
| status | string | `disabled`（注册默认）/ `enabled` / `error` |
| config | dict? | 工具配置（如 endpoint、超时） |
| function_definition | dict? | OpenAI Function Calling 定义（响应为 dict） |
| call_count_7d | int | 近 7 天调用次数 |
| success_rate | float | 成功率 % |
| avg_latency | int | 平均延迟 ms |
| created_by | string? | 创建人（当前 handler 未注入 → `null`） |

### FunctionDefinitionSchema（请求侧）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | ✅ | 函数名 |
| description | string | ✅ | 函数说明 |
| parameters | object | ✅ | JSON Schema 格式的入参定义 |

### ToolCreate / ToolUpdate / ToolTestRequest

| Schema | 字段 |
|--------|------|
| ToolCreate | `name` ✅ · `description?` · `type` ✅ · `config: dict?` · `function_definition: FunctionDefinitionSchema?` |
| ToolUpdate | `name?` · `description?` · `config?` · `function_definition?`（`type` 不可改） |
| ToolTestRequest | `input: object` ✅ |

### ToolTestResponse

| 字段 | 类型 | 默认 |
|------|------|------|
| success | bool | - |
| output | dict? | null |
| error | string? | null |
| latency_ms | int | 0 |

---

## 1. POST /tools — 注册工具

- **权限**：`tool:create`

```json
{ "name": "weather_query", "description": "查询城市天气", "type": "http_api",
  "config": { "endpoint": "https://api.weather.com/v1", "timeout": 5 },
  "function_definition": { "name": "weather_query", "description": "Get current weather by city",
    "parameters": { "type": "object", "properties": { "city": { "type": "string" } },
                    "required": ["city"] } } }
```

**响应** `ResponseSchema[ToolRead]`（`status: "disabled"` —— 注册后默认禁用，需 enable）

```json
{ "code": 200, "message": "success",
  "data": { "id": 1, "name": "weather_query", "description": "查询城市天气", "type": "http_api",
            "status": "disabled", "config": { "endpoint": "https://api.weather.com/v1", "timeout": 5 },
            "function_definition": { "name": "weather_query", "description": "Get current weather by city",
              "parameters": { "type": "object", "properties": { "city": { "type": "string" } }, "required": ["city"] } },
            "call_count_7d": 0, "success_rate": 0.0, "avg_latency": 0, "created_by": null } }
```

**业务错误**：`44001 工具 '{name}' 已存在`

---

## 2. GET /tools — 工具列表

- **权限**：`tool:read`
- **Query**：`page`、`page_size`、`keyword`
- **响应** `ResponseSchema[PageResult[ToolRead]]`

---

## 3. GET /tools/{tool_id} — 工具详情

- **权限**：`tool:read` · **Path**：`tool_id: int`
- **响应** `ResponseSchema[ToolRead]`
- **业务错误**：`44002 工具不存在`

---

## 4. PUT /tools/{tool_id} — 更新工具

- **权限**：`tool:update`
- **Path**：`tool_id: int`
- **请求体** `ToolUpdate`
- **响应** `ResponseSchema[ToolRead]`
- **业务错误**：`44002 工具不存在`

---

## 5. DELETE /tools/{tool_id} — 删除工具

- **权限**：`tool:delete`（operator/viewer → 403）
- **Path**：`tool_id: int`
- **响应** `ResponseSchema`（`data: null`）
- **业务错误**：`44002 工具不存在`

---

## 6. POST /tools/{tool_id}/enable — 启用工具

- **权限**：`tool:update`
- **Path**：`tool_id: int` · **请求体**：无
- **行为**：`status → "enabled"`（幂等：已 enabled 再调用仍返回 enabled）
- **响应** `ResponseSchema[ToolRead]` · **业务错误**：`44002`

---

## 7. POST /tools/{tool_id}/disable — 禁用工具

- **权限**：`tool:update`
- **行为**：`status → "disabled"`（幂等）
- **响应** `ResponseSchema[ToolRead]` · **业务错误**：`44002`

---

## 8. POST /tools/{tool_id}/test — 测试工具

- **权限**：`tool:read`（读类接口，viewer 可调用）
- **Path**：`tool_id: int`
- **请求体** `ToolTestRequest`：`{ "input": { "city": "上海" } }`

**响应** `ResponseSchema[ToolTestResponse]`

```json
{ "code": 200, "message": "success",
  "data": { "success": true, "output": { "message": "测试成功", "input": { "city": "上海" } },
            "error": null, "latency_ms": 0 } }
```

> ⚠️ 实现备注：按 `tool.type` 分派的真实测试逻辑（`http_api` / `custom_function`）在 service 中为 TODO，当前总是返回 `success: true` 并回显 `input`。

**业务错误**：`44002 工具不存在`
