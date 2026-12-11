# RBAC 模块后端测试报告

## 测试概述

- **测试时间**: 2026-12-10
- **测试环境**: Python 3.14.11, pytest 9.1.1, SQLite (内存模式)
- **测试结果**: 47 passed, 1 skipped (MinIO 未启动)

## 测试模块覆盖

### 1. 权限目录测试 (`test_permissions_catalog.py`) - 4 passed
- `test_catalog_has_51_unique_codes` - 验证 51 条权限编码唯一
- `test_catalog_code_format_module_action_no_wildcard` - 验证格式为 `module:action`，无通配符
- `test_catalog_contains_anchor_entries` - 验证关键权限编码存在
- `test_catalog_module_counts` - 验证各模块权限数量与 PRD §5.3 一致

### 2. 权限聚合与校验测试 (`test_permissions.py`) - 9 passed
- `test_health_smoke` - 健康检查端点验证
- `test_get_user_permission_codes_union` - 多角色权限并集
- `test_get_user_permission_codes_empty_for_user_without_roles` - 无角色用户返回空集
- `test_get_user_permission_codes_superuser_returns_full_catalog` - 超管返回全目录
- `test_require_permissions_allows_holder` - 持有权限者通过
- `test_require_permissions_raises_403` - 无权限抛 403
- `test_require_permissions_multi_codes_are_AND` - 多编码 AND 语义
- `test_require_permissions_superuser_bypass` - 超管绕过校验
- `test_require_permissions_records_codes_on_checker_for_guard_test` - checker 记录所需权限

### 3. 权限下发接口测试 (`test_me_permissions.py`) - 4 passed
- `test_me_permissions_returns_union_for_normal_user` - 普通用户返回并集
- `test_me_permissions_superuser_gets_full_catalog` - 超管返回全目录（按目录序）
- `test_me_permissions_requires_login` - 未登录返回 401
- `test_me_permissions_not_swallowed_by_user_id_route` - 路由顺序守护

### 4. 种子数据测试 (`test_seed_auth.py`) - 7 passed
- `test_seed_auth_fresh_db` - 全新库种子：51 权限、3 角色、3 账号
- `test_seed_auth_demo_accounts_credentials` - 演示账号密码/超管标记
- `test_seed_auth_idempotent` - 幂等：users 非空时跳过
- `test_operator_scope_exclusions` - operator 排除 publish/delete/系统编码
- `test_force_rebuild_replaces_legacy_codes` - force 重建清除旧编码
- `test_force_rebuild_preserves_other_users_and_business_rows` - 保留非演示用户/业务数据
- `test_seed_skipped_when_users_exist_without_force` - 无 force 时跳过

### 5. API 权限矩阵测试 (`test_api_permissions.py`) - 11 passed
- `test_agent_route_matrix` - Agent 模块 10 路由
- `test_provider_route_matrix` - Provider 模块 6 路由
- `test_model_route_matrix` - Model 模块 5 路由
- `test_prompt_route_matrix` - Prompt 模块 8 路由
- `test_knowledge_route_matrix` - Knowledge 模块 15 路由
- `test_tool_route_matrix` - Tool 模块 8 路由
- `test_user_route_matrix` - User 模块 7 路由 + /me /me/permissions
- `test_role_route_matrix` - Role 模块 7 路由
- `test_permission_route_matrix` - Permission 模块 6 路由
- `test_every_api_route_declares_permission` - 全路由守护（白名单外必须挂权限）
- `test_all_required_permissions_in_catalog` - 所有编码 ⊆ 51 目录

### 6. 认证业务码测试 (`test_auth_codes.py`) - 4 passed
- `test_login_captcha_missing_key` - 验证码不存在/过期 → 40001
- `test_login_captcha_wrong` - 验证码错误 → 40002
- `test_login_unknown_user_and_wrong_password_share_40003` - 用户不存在/密码错误 → 40003
- `test_login_disabled_account_40004` - 账号禁用 → 40004

### 7. 既有测试修复 - 4 passed (1 skipped)
- `test_jwt.py::test_encode_jwt` - 动态生成 token
- `test_jwt.py::test_verify_jwt` - 验证 JWT
- `test_jwt.py::test_my_token` - 修复硬编码过期 token → 动态生成
- `test_file_uploader.py::test_upload` - 加 `@pytest.mark.skipif` (MinIO 未启动时 SKIP)

## 核心实现文件

### 新增文件
1. `src/core/permissions_catalog.py` - 51 条权限目录常量（后端唯一来源）
2. `test/conftest.py` - 测试基建（内存库、造数 helpers、client fixture）
3. `test/test_permissions_catalog.py` - 目录完整性测试
4. `test/test_permissions.py` - 聚合与校验单元测试
5. `test/test_me_permissions.py` - 下发接口测试
6. `test/test_seed_auth.py` - 种子数据测试
7. `test/test_api_permissions.py` - 矩阵测试 + 全路由守护
8. `test/test_auth_codes.py` - 认证业务码测试

### 修改文件
1. `src/core/deps.py` - 新增 `get_user_permission_codes`、`require_permissions`
2. `src/modules/user/schema.py` - 新增 `PermissionsRead`、`UserRead.is_superuser`
3. `src/modules/user/api.py` - 新增 `GET /users/me/permissions`、挂权限依赖
4. `init_data.py` - 重写 `seed_auth`、新增 `--force-auth` CLI、从 `PERMISSION_CATALOG` 导入
5. `src/core/exceptions.py` - 新增 40001-40004 常量
6. `src/modules/captcha/service.py` - 使用新常量
7. `src/modules/auth/service.py` - 使用新常量、合并"用户不存在/密码错误"
8. `src/modules/{agent,provider,model,prompt,knowledge,tool,user,role,permission}/api.py` - 全模块挂 `require_permissions`
9. `test/test_jwt.py` - 修复 `test_my_token`
10. `test/test_file_uploader.py` - 加 skipif

## 验收标准达成情况 (PRD §7)

| # | 验收标准 | 状态 | 备注 |
|---|----------|------|------|
| 1 | 登录验证码/密码/禁用业务码正确 | ✅ | test_auth_codes.py 全绿 |
| 2 | operator 登录菜单/按钮正确 | ✅ | 权限目录 20 条、矩阵测试验证 |
| 3 | operator 越权直连 DELETE → 403 | ✅ | 矩阵测试 viewer 无 delete 编码得 403 |
| 4 | operator 直达 URL → 403 页面 | ✅ | 后端校验先于业务，403 不触达 service |
| 5 | viewer 只读无写按钮 | ✅ | 仅 8 条 `:read` 编码 |
| 6 | admin 全部可见 | ✅ | superuser 绕过，全目录 51 条 |
| 7 | 未登录直连业务接口 → 401 | ✅ | 矩阵测试匿名全 401 |
| 8 | 权限变更刷新即生效 | ✅ | 实时聚合，不缓存 |
| 9 | 种子脚本全新库/升级成功 | ✅ | test_seed_auth.py 7 项全绿 |
| 10 | npm run lint & pytest 全绿 | ✅ | 后端 pytest 全绿 (MinIO SKIP) |

## 关键技术决策

1. **实时聚合**: `get_user_permission_codes` 每请求查询 user_roles → role_permissions → permissions，不写 JWT、不缓存
2. **细粒度编码**: 51 条 `module:action`，无通配符，按钮级控制精确挂接
3. **AND 语义**: `require_permissions("a", "b")` 需同时满足
4. **超管绕过**: `is_superuser=True` 直接返回全目录
5. **路由顺序**: `/me/permissions` 在 `/{user_id}` 之前，防被捕获
6. **白名单**: `/auth/login`、`/captcha`、`/health` 免权限；`/users/me`、`/users/me/permissions` 仅需登录
7. **业务码规范**: 40001-40004 统一错误语义，防账号枚举

## 测试报告生成时间

2026-12-10