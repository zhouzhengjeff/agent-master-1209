# 11 系统与健康检查（System）

## 1. GET /health — 健康检查

- **权限**：免登录
- **路径**：根路径 `/health`（**不带** `/api/v1` 前缀）
- **响应**：裸 JSON，不含统一信封

```json
{ "status": "ok" }
```

```bash
curl http://localhost:8080/health
```

> 实现备注：`create_app()` 内注册一次 `/health`，模块级又注册一次（`src/main.py:88` 与 `:98`），两者行为一致（返回 `{"status":"ok"}`）。OpenAPI 中该 path 只出现一次。

---

## 2. 内置文档端点（FastAPI 自带，非业务 API）

| 路径 | 说明 |
|------|------|
| GET /openapi.json | 运行时 OpenAPI 3.1.0 规范（本目录 [openapi.json](openapi.json) 的实时来源） |
| GET /docs | Swagger UI |
| GET /docs/oauth2-redirect | OAuth2 (Bearer) 登录回调页，可在 Swagger UI 里填 token 试调受保护接口 |
| GET /redoc | ReDoc 文档 |

在 `/docs` 中调用受保护接口的流程：`POST /api/v1/auth/login`（先 `GET /api/v1/captcha` 拿 key/code）→ 复制 `access_token` → 点右上角 **Authorize** → 填入 token → 试调其他接口。

---

## 3. CORS

| 项 | 值 |
|----|----|
| allow_origins | `http://localhost:3000`、`http://localhost:5173` |
| allow_credentials | true |
| allow_methods / allow_headers | `*` |

生产部署需把 origins 收紧为实际前端域名（见 `src/main.py:62`）。

---

## 4. 中间件与请求管线

```
Request → LoggingMiddleware（请求日志/耗时）
        → CORSMiddleware
        → 路由匹配
        → [require_permissions(*codes)] → get_current_user → get_db
        → Handler（Controller → Service → Repository）
        → 异常处理器（BizException → HTTP 200 信封 / Exception → HTTP 500）
        → Response
```

- 启动（lifespan）：`setup_logger()` → 确保 MinIO bucket 存在（失败仅记日志，文件上传功能不可用）
- 关闭：`engine.dispose()` 释放数据库连接池
