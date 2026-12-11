# 08 知识库管理（Knowledge）

> 前缀：`/api/v1/knowledge-bases` · 标签：`知识库管理`
> 三级资源：知识库 → 文档 → 分段。文件存 MinIO（`kb/{kb_id}/{uuid}.{ext}`），元数据入库。

## 数据模型

### KnowledgeBaseRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| name | string | 名称 |
| description | string? | 描述 |
| status | string | `empty`（默认）/ `ready` / `indexing` / `error` |
| document_count | int | 文档数（上传/删除时维护） |
| segment_count | int | 分段数 |
| embedding_model | string | 向量化模型（默认 `text-embedding-ada-002`） |
| chunk_method | string | 分段方式：`fixed` / `sentence` / `paragraph` |
| chunk_size | int | 分段大小 tokens（默认 500） |
| chunk_overlap | int | 重叠 tokens（默认 50） |
| retrieval_strategy | string | `vector` / `fulltext` / `hybrid`（默认 hybrid） |
| top_k | int | 返回结果数（默认 5） |
| similarity_threshold | float | 相似度阈值（默认 0.7） |
| created_by | string? | 创建人 |
| created_at / updated_at | datetime | 时间戳 |

### DocumentRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| knowledge_base_id | int | 所属知识库 |
| file_name | string | 原始文件名 |
| file_type | string | 扩展名（由文件名推断，非 MIME） |
| file_size | string? | 人类可读大小，如 `1.2MB` / `12.3KB` |
| minio_path | string? | MinIO 对象路径 |
| status | string | `pending`（默认）；处理失败为 `failed`（仅 failed 可 retry） |
| segment_count | int | 分段数 |
| word_count | int | 字数 |
| error_message | string? | 失败原因 |
| uploaded_by | string? | 上传人 user_id 字符串 |
| uploaded_at / processed_at | datetime? | 时间戳 |

### SegmentRead

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| knowledge_base_id / document_id | int | 归属 |
| position | int | 段序号 |
| content | string | 正文 |
| word_count / token_count / hit_count | int | 字数 / tokens / 检索命中次数 |
| created_at / updated_at | datetime | 时间戳 |

### 请求 Schemas

| Schema | 字段（默认值） |
|--------|----------------|
| KnowledgeBaseCreate | `name` ✅ · `description?` · `embedding_model = "text-embedding-ada-002"` · `chunk_method = "fixed"` · `chunk_size = 500` · `chunk_overlap = 50` · `retrieval_strategy = "hybrid"` · `top_k = 5` · `similarity_threshold = 0.7` |
| KnowledgeBaseUpdate | `name?` · `description?` · `embedding_model?` |
| KnowledgeBaseConfigUpdate | `embedding_model?` · `chunk_method?` · `chunk_size?` · `chunk_overlap?` · `retrieval_strategy?` · `top_k?` · `similarity_threshold?` |
| SegmentUpdate | `content?` |
| RetrievalTestRequest | `query` ✅ · `strategy = "hybrid"` · `top_k = 5` · `similarity_threshold = 0.7` |

### RetrievalTestResult（声明中的响应元素）

| 字段 | 类型 |
|------|------|
| segment_id / document_id | int |
| document_name | string |
| content | string |
| score | float |
| position | int |

---

## 1. POST /knowledge-bases — 创建知识库

- **权限**：`knowledge:create`

```json
{ "name": "产品手册", "description": "V4 产品文档", "chunk_size": 800, "top_k": 8 }
```

**响应** `ResponseSchema[KnowledgeBaseRead]`

```json
{ "code": 200, "message": "success",
  "data": { "id": 1, "name": "产品手册", "description": "V4 产品文档", "status": "empty",
            "document_count": 0, "segment_count": 0, "embedding_model": "text-embedding-ada-002",
            "chunk_method": "fixed", "chunk_size": 800, "chunk_overlap": 50,
            "retrieval_strategy": "hybrid", "top_k": 8, "similarity_threshold": 0.7,
            "created_by": null, "created_at": "2026-12-11T10:00:00", "updated_at": "2026-12-11T10:00:00" } }
```

---

## 2. GET /knowledge-bases — 知识库列表

- **权限**：`knowledge:read`
- **Query**：`page`、`page_size`、`keyword`
- **响应** `ResponseSchema[PageResult[KnowledgeBaseRead]]`

---

## 3. GET /knowledge-bases/{kb_id} — 知识库详情

- **权限**：`knowledge:read` · **Path**：`kb_id: int`
- **响应** `ResponseSchema[KnowledgeBaseRead]`
- **业务错误**：`43001 知识库不存在`

---

## 4. PUT /knowledge-bases/{kb_id} — 更新知识库

- **权限**：`knowledge:update`
- **请求体** `KnowledgeBaseUpdate`（仅 `name`/`description`/`embedding_model`）
- **响应** `ResponseSchema[KnowledgeBaseRead]` · **业务错误**：`43001`

---

## 5. PUT /knowledge-bases/{kb_id}/config — 更新分段/检索配置

- **权限**：`knowledge:update`
- **请求体** `KnowledgeBaseConfigUpdate`

```json
{ "chunk_method": "paragraph", "chunk_size": 1000, "chunk_overlap": 100,
  "retrieval_strategy": "vector", "top_k": 10, "similarity_threshold": 0.75 }
```

**响应** `ResponseSchema[KnowledgeBaseRead]` · **业务错误**：`43001`

---

## 6. DELETE /knowledge-bases/{kb_id} — 删除知识库

- **权限**：`knowledge:delete`（operator/viewer → 403）
- **响应** `{"code":200,"message":"删除成功","data":null}` · **业务错误**：`43001`

---

## 7. POST /knowledge-bases/{kb_id}/documents — 上传文档

- **权限**：`knowledge:update`
- **Content-Type**：`multipart/form-data`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| file | binary (string, format binary) | ✅ | 文件 |

```bash
curl -X POST http://localhost:8080/api/v1/knowledge-bases/1/documents \
  -H "Authorization: Bearer <token>" \
  -F "file=@manual.pdf"
```

**支持 MIME 白名单**（不在列表内 → `43002 不支持的文件类型: {mime}`）：

`application/pdf`、`application/msword`、`application/vnd.openxmlformats-officedocument.wordprocessingml.document`、`text/plain`、`text/markdown`、`text/html`、`text/csv`、`application/vnd.ms-excel`、`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`

**行为**：上传到 MinIO（对象名 `kb/{kb_id}/{uuid32}.{ext}`）→ 写 `documents` 行（`status="pending"`，`uploaded_by` = 当前用户 id）→ 知识库 `document_count +1`。**分段/索引的后台处理为 TODO**，因此文档不会自动进入 `processed`/分段阶段。

**响应** `ResponseSchema[DocumentRead]`

```json
{ "code": 200, "message": "success",
  "data": { "id": 1, "knowledge_base_id": 1, "file_name": "manual.pdf", "file_type": "pdf",
            "file_size": "1.2MB", "minio_path": "kb/1/3f2a...c9.pdf", "status": "pending",
            "segment_count": 0, "word_count": 0, "error_message": null,
            "uploaded_by": "1", "uploaded_at": "2026-12-11T10:05:00", "processed_at": null } }
```

**业务错误**：`43001 知识库不存在`、`43002 不支持的文件类型: ...`

---

## 8. GET /knowledge-bases/{kb_id}/documents — 文档列表

- **权限**：`knowledge:read` · **Query**：`page`、`page_size`、`keyword`
- **响应** `ResponseSchema[PageResult[DocumentRead]]`

---

## 9. DELETE /knowledge-bases/{kb_id}/documents/{doc_id} — 删除文档

- **权限**：`knowledge:delete`
- **响应** `{"code":200,"message":"删除成功","data":null}` · **业务错误**：`43002 文档不存在`

---

## 10. POST /knowledge-bases/{kb_id}/documents/{doc_id}/retry — 重试失败文档

- **权限**：`knowledge:update`
- **请求体**：无
- **行为**：把文档 `status` 重置为 `pending`（真实重新索引流程为 TODO）

**响应** `ResponseSchema[DocumentRead]`
**业务错误**：`43002 文档不存在`、`43011 只有失败的文档才能重试`

---

## 11. GET /knowledge-bases/{kb_id}/documents/{doc_id}/segments — 文档分段列表

- **权限**：`knowledge:read` · **Query**：`page`、`page_size`、`keyword`
- **响应** `ResponseSchema[PageResult[SegmentRead]]`

---

## 12. GET /knowledge-bases/{kb_id}/segments — 分段列表（全库）

- **权限**：`knowledge:read` · **Query**：`page`、`page_size`、`keyword`
- **响应** `ResponseSchema[PageResult[SegmentRead]]`

---

## 13. PUT /knowledge-bases/{kb_id}/segments/{seg_id} — 编辑分段

- **权限**：`knowledge:update`
- **请求体** `SegmentUpdate`：`{ "content": "修订后的分段正文" }`
- **响应** `ResponseSchema[SegmentRead]` · **业务错误**：`43003 分段不存在`

---

## 14. DELETE /knowledge-bases/{kb_id}/segments/{seg_id} — 删除分段

- **权限**：`knowledge:delete`
- **响应** `{"code":200,"message":"删除成功","data":null}` · **业务错误**：`43003 分段不存在`

---

## 15. POST /knowledge-bases/{kb_id}/retrieval-test — 检索测试

- **权限**：`knowledge:read`（读类接口，viewer 可调用）
- **请求体** `RetrievalTestRequest`

```json
{ "query": "如何配置分段策略", "strategy": "hybrid", "top_k": 5, "similarity_threshold": 0.7 }
```

**响应** `ResponseSchema[list[RetrievalTestResult]]`

> ⚠️ 当前实现为 `TODO`，service 直接 `return None`，实际响应为：
> `{"code":200,"message":"success","data":null}`
> 声明的 `RetrievalTestResult[]` 为契约目标形态（见上表），生产应替换为 pgvector 向量检索。

**业务错误**：无——当前实现不校验 `kb_id` 是否存在，任意 `kb_id` 均返回 `data: null`（实现缺口，见 [README §7](README.md#7-已知问题与实现备注与实现保持一致不粉饰)）。
