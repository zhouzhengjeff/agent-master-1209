# 前端测试报告索引

> 目录：`docs/test/frontend/`  
> 更新日期：2026-12-10

---

## 报告列表

| 报告文件 | 模块/范围 | 用例数 | 状态 |
|---------|----------|--------|------|
| [rbac-frontend-test-report.md](./rbac-frontend-test-report.md) | RBAC 前端核心模块（权限 Context、路由守卫、菜单过滤、按钮级控制） | 53 | ✅ 全绿 |

---

## 说明

- 所有测试基于原生 Node + esbuild，无第三方测试框架依赖。
- 测试覆盖 PRD V2 §5.6–§5.10 与 design plans 要求的核心前端 RBAC 功能。
- 运行方式：`cd app && node tests/rbac/run-tests.ts [模块名]`
