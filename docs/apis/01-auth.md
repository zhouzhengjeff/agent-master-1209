# 01 认证与验证码（Auth / Captcha）

> 前缀：`/api/v1` · 全部 🔓 免登录
> 登录链路：`GET /captcha` → 用户输入 → `POST /auth/login`（携带 captcha_key/code）→ 返回 JWT（30 分钟）

---

## 1. GET /captcha — 获取验证码

- **权限**：免登录
- **请求参数**：无
- **行为**：生成 4 位图形验证码（大写英文字母 + 数字，`random.choices(A-Z0-9, k=4)`）与 UUID key，`captcha:{uuid}` 写入 Redis（TTL 300 秒），返回 base64 PNG。

**响应** `ResponseSchema[CaptchaRead]`

| 字段 | 类型 | 说明 |
|------|------|------|
| data.key | string | 验证码 key（UUID），登录时需回传 |
| data.image | string | `data:image/png;base64,...` 内联图片 |

```json
{ "code": 200, "message": "success",
  "data": { "key": "6f6c0d9e-...", "image": "data:image/png;base64,iVBORw0..." } }
```

---

## 2. POST /captcha — 验证验证码

- **权限**：免登录
- **请求体** `CaptchaVerifyRequest`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| key | string | ✅ | 获取验证码时返回的 key |
| code | string | ✅ | 用户输入的验证码 |

- **行为**：命中则删除该 key（一次性）；未命中/过期抛业务码。

**响应** `ResponseSchema[bool]`

```json
{ "code": 200, "message": "success", "data": true }
```

**业务错误**（HTTP 200）

| code | message |
|------|---------|
| 40001 | 验证码不存在或已过期 |
| 40002 | 验证码错误 |

---

## 3. POST /auth/login — 用户登录

- **权限**：免登录
- **请求体** `LoginRequest`

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| username | string | ✅ | 用户名 |
| password | string | ✅ | 密码（bcrypt 校验） |
| captcha_key | string | ✅ | 验证码 key |
| captcha_code | string | ✅ | 验证码 |

**响应** `ResponseSchema[TokenResponse]`

| 字段 | 类型 | 说明 |
|------|------|------|
| data.access_token | string | JWT（HS256；claims：sub=user_id、username、email、iat、exp；**有效期 30 分钟**） |
| data.token_type | string | `bearer` |

```json
{ "code": 200, "message": "success",
  "data": { "access_token": "eyJhbGciOiJIUzI1...", "token_type": "bearer" } }
```

前端使用：`Authorization: Bearer <access_token>`（后续所有受保护请求）。

**业务错误**（HTTP 200；Login 页内联提示，不跳转）

| code | message | 触发场景 |
|------|---------|----------|
| 40001 | 验证码不存在或已过期 | key 无效或超过 5 分钟 |
| 40002 | 验证码错误 | code 不匹配 |
| 40003 | 用户名或密码错误 | 账号不存在**或**密码错误（合并语义，防账号枚举） |
| 40004 | 账号已被禁用 | `is_active = False` |

> 实测注意：40003/40004 的响应中 `message` 字段当前为**整数**（如 `{"code":40003,"message":40003,"data":null}`，源码以常量整数作为 message 传入，见 [README §7.13](README.md#7-已知问题与实现备注与实现保持一致不粉饰)）。前端/调用方应只依赖 `code` 判断，勿展示 `message`。

**演示账号**（种子数据，见 `init_data.py --force-auth`）

| 账号 | 密码 | 说明 |
|------|------|------|
| admin | 123456 | `is_superuser=True`，全目录 51 条权限 |
| operator | 111111 | 20 条权限（无 delete/publish/系统编码） |
| viewer | 111111 | 8 条 `:read` 权限 |
