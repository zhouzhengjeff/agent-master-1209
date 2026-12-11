# 05 模型供应商（Provider）

> 前缀：`/api/v1/providers` · 标签：`模型供应商`

## 数据模型

### ProviderRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| name | string | 供应商名称（唯一） |
| type | string | 类型：`openai` / `anthropic` / `aliyun` / `azure` / `local` / `custom` |
| status | string | `disconnected`（新建默认）/ `connected` / `error` |
| endpoint | string | API Base URL |
| description | string? | 描述 |
| model_count | int | 关联模型数量（service 层计算后填入，默认 0） |

> `api_key` 为**只写字段**：请求可提交，响应不下发。

### ProviderCreate / ProviderUpdate

| Schema | 字段 |
|--------|------|
| ProviderCreate | `name` ✅ · `type` ✅ · `endpoint` ✅ · `api_key?` · `description?` |
| ProviderUpdate | `name?` · `type?` · `endpoint?` · `api_key?` · `description?`（全部可选） |

---

## 1. POST /providers — 创建供应商

- **权限**：`provider:create`

```json
{ "name": "OpenAI 官方", "type": "openai", "endpoint": "https://api.openai.com/v1",
  "api_key": "sk-...", "description": "GPT 系列" }
```

**响应** `ResponseSchema[ProviderRead]`

```json
{ "code": 200, "message": "success",
  "data": { "id": 1, "name": "OpenAI 官方", "type": "openai", "status": "disconnected",
            "endpoint": "https://api.openai.com/v1", "description": "GPT 系列", "model_count": 0 } }
```

**业务错误**：`40001 供应商 '{name}' 已存在` ⚠️ 该码与认证"验证码不存在或已过期"撞码（见 [README §7](README.md#7-已知问题与实现备注与实现保持一致不粉饰)）

---

## 2. GET /providers — 供应商列表

- **权限**：`provider:read`
- **Query**：`page`、`page_size`、`keyword`

**响应** `ResponseSchema[PageResult[ProviderRead]]`

---

## 3. GET /providers/{provider_id} — 供应商详情

- **权限**：`provider:read`
- **Path**：`provider_id: int`
- **响应** `ResponseSchema[ProviderRead]`
- **业务错误**：`40002 供应商不存在` ⚠️ 撞码

---

## 4. PUT /providers/{provider_id} — 更新供应商

- **权限**：`provider:update`
- **Path**：`provider_id: int`
- **请求体** `ProviderUpdate`（只提交需变更的字段）
- **响应** `ResponseSchema[ProviderRead]`
- **业务错误**：`40002 供应商不存在`

---

## 5. DELETE /providers/{provider_id} — 删除供应商

- **权限**：`provider:delete`（operator/viewer 无此编码 → 403）
- **Path**：`provider_id: int`
- **响应** `ResponseSchema`（`data: null`）
- **业务错误**：`40002 供应商不存在`

---

## 6. POST /providers/{provider_id}/test — 测试连接

- **权限**：`provider:update`
- **Path**：`provider_id: int`
- **请求体**：无
- **行为**：把供应商 `status` 更新为 `connected` 或 `error`，并返回测试结果对象。**当前实现为模拟成功**（真实 SDK 探活在 service 中以 TODO 预留），因此正常路径总是 `success: true`。

**响应** `ResponseSchema[dict]`

```json
{ "code": 200, "message": "success",
  "data": { "success": true, "message": "连接成功", "latency_ms": 128 } }
```

失败形态：

```json
{ "code": 200, "message": "success",
  "data": { "success": false, "message": "连接失败: <原因>" } }
```

**业务错误**：`40002 供应商不存在`
