# 06 模型管理（Model）

> 前缀：`/api/v1/models` · 标签：`模型管理`

## 数据模型

### ModelRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| name | string | 展示名 |
| model_id | string | 供应商侧模型标识（如 `gpt-4o`）；创建后不可改 |
| provider_id | int | 所属供应商 |
| provider_name | string | 供应商名称（service 层填充，默认 `""`） |
| capabilities | string[] | 能力标签（DB 内逗号分隔存储，响应转数组），如 `["chat","vision","function_calling"]` |
| context_length | int | 上下文窗口 tokens（默认 4096） |
| status | string | `available`（默认）/ 可通过更新接口改写 |
| input_price | float | 输入价格（每 1K tokens，默认 0） |
| output_price | float | 输出价格（每 1K tokens，默认 0） |
| currency | string | 货币单位（默认 `USD`） |
| is_default | bool | 是否为默认模型 |
| description | string? | 描述 |

### ModelCreate / ModelUpdate

| Schema | 字段 |
|--------|------|
| ModelCreate | `name` ✅ · `model_id` ✅ · `provider_id` ✅ · `capabilities: string[] = []` · `context_length: int = 4096` · `input_price: float = 0` · `output_price: float = 0` · `currency: str = "USD"` · `is_default: bool = False` · `description?` |
| ModelUpdate | `name?` · `capabilities?` · `context_length?` · `status?` · `input_price?` · `output_price?` · `currency?` · `is_default?` · `description?`（`model_id`、`provider_id` 不可改） |

---

## 1. POST /models — 添加模型

- **权限**：`model:create`

```json
{ "name": "GPT-4o", "model_id": "gpt-4o", "provider_id": 1,
  "capabilities": ["chat", "vision", "function_calling"],
  "context_length": 128000, "input_price": 2.5, "output_price": 10,
  "currency": "USD", "is_default": true, "description": "多模态旗舰模型" }
```

**响应** `ResponseSchema[ModelRead]`

```json
{ "code": 200, "message": "success",
  "data": { "id": 1, "name": "GPT-4o", "model_id": "gpt-4o", "provider_id": 1,
            "provider_name": "OpenAI 官方", "capabilities": ["chat", "vision", "function_calling"],
            "context_length": 128000, "status": "available", "input_price": 2.5, "output_price": 10,
            "currency": "USD", "is_default": true, "description": "多模态旗舰模型" } }
```

**业务错误**：`41001 模型 '{model_id}' 已存在`、`41002 供应商不存在`

---

## 2. GET /models — 模型列表

- **权限**：`model:read`
- **Query**：`page`、`page_size`、`keyword`、`provider_id`（按供应商筛选，可选）

```bash
GET /api/v1/models?page=1&page_size=10&provider_id=1&keyword=gpt
```

**响应** `ResponseSchema[PageResult[ModelRead]]`

---

## 3. GET /models/{model_id} — 模型详情

- **权限**：`model:read`
- **Path**：`model_id: int`（数据库主键，非模型标识字符串）
- **响应** `ResponseSchema[ModelRead]`
- **业务错误**：`41003 模型不存在`

---

## 4. PUT /models/{model_id} — 更新模型

- **权限**：`model:update`（"设为默认"即 `{"is_default": true}`）
- **Path**：`model_id: int`
- **请求体** `ModelUpdate`

```json
{ "is_default": true, "status": "available" }
```

**响应** `ResponseSchema[ModelRead]`
**业务错误**：`41003 模型不存在`

---

## 5. DELETE /models/{model_id} — 删除模型

- **权限**：`model:delete`（operator/viewer → 403）
- **Path**：`model_id: int`
- **响应** `ResponseSchema`（`data: null`）
- **业务错误**：`41003 模型不存在`
