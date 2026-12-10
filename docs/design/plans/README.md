# RBAC V2 设计计划书索引

> 基线：`docs/prd/PROJECT_SPEC_V2.md`（PRD V2.1，已通过自动 Review）
> 生成日期：2026-12-09 ｜ 状态：待终审
> 范围：RBAC 模块 V2（认证固化 + 授权闭环）。本目录为概要设计与详细设计的最终产物——按模块拆分的计划书。

## 计划书清单

| # | 计划书 | 类型 | 覆盖 PRD 章节 |
|---|--------|------|---------------|
| 0 | [overview-plan.md](overview-plan.md) | **概要设计**（架构总览、全局约束、跨模块接口契约、全局用例序列图、验收追溯） | §1–§4、§5.1–§5.2、§5.10、§6、§7、§8 |
| 1 | [permission-core-backend-plan.md](permission-core-backend-plan.md) | 详细设计+任务分解：后端权限内核 | §5.5(1)(2)、§5.6、§6 后端 |
| 2 | [seed-data-plan.md](seed-data-plan.md) | 详细设计+任务分解：权限目录/角色/演示账号种子 | §5.3、§5.4、§6 后端 |
| 3 | [api-permission-wiring-plan.md](api-permission-wiring-plan.md) | 详细设计+任务分解：全部业务接口挂权限校验、认证业务码规范化 | §5.5(3)(4)、§5.1、§5.10、§6 后端 |
| 4 | [frontend-permission-foundation-plan.md](frontend-permission-foundation-plan.md) | 详细设计+任务分解：前端权限基础设施（服务/Context/hook/401 识别） | §5.6、§5.10、§6 前端 |
| 5 | [frontend-menu-guard-plan.md](frontend-menu-guard-plan.md) | 详细设计+任务分解：菜单过滤、路由守卫升级、403 页面 | §5.7、§5.9、§6 前端 |
| 6 | [frontend-button-controls-plan.md](frontend-button-controls-plan.md) | 详细设计+任务分解：按钮级权限挂接 | §5.8、§6 前端 |

## 建议执行顺序与依赖

```
overview（只读，不产生代码）
   │
   ▼
1 permission-core-backend ──── 定义 require_permissions / 聚合函数 / 测试基建（conftest）
   │
   ├──────────────► 2 seed-data（依赖 1 的权限目录常量与 conftest）
   │
   └──────────────► 3 api-permission-wiring（依赖 1 的依赖工厂 + conftest；与 2 可并行）
                          │
1…3 完成 ────────────────►4 frontend-permission-foundation（依赖后端 GET /users/me/permissions 可用）
                          │
                          ├─► 5 frontend-menu-guard（依赖 4 的 Context）
                          │
                          └─► 6 frontend-button-controls（依赖 4 的 Authorized/usePermission；与 5 可并行）
```

全部完成后执行总验收：PRD §7 十条验收标准（追溯矩阵见 overview-plan.md §8）。

## 命名与阅读约定

- 每个计划书独立可执行：自带 Goal/约束/文件结构/用例详细设计（接口交互表 + 序列图）/任务分解（Files / Interfaces / 步骤）。
- 计划书遵循 TDD 顺序（先测试后实现），前端暂无测试运行器，改以 `npm run build` + `npm run lint` + 浏览器验收步骤作为每个任务的关卡（见各计划书 Review Focus）。
- 计划书中的接口签名以 overview-plan.md §5「跨模块接口契约」为唯一权威；各计划书 Interfaces 块与其一致。
- 提交约定（仓库强制）：提交消息为单行中文摘要且**由用户指定**，计划书各任务的 Commit 步骤均留占位，不自拟消息。

## 侦查修正记录（相对 PRD 的已核实事实）

1. PRD 5.9 路由映射表中 `/prompts/:id`（编辑复用页）在实际代码中对应 `/prompts/:id/edit`（App.tsx 无 `/prompts/:id` 路由）；另 `/models/create`、`/models/:id/edit`、`/models/:id/test` 存在但未列入 PRD 表——frontend-menu-guard-plan.md 按 PRD 映射规则补全并注明。
2. 后端登录业务码现状为 10001/10002/10003/10004，其中 auth 模块「用户不存在」10002 与 captcha 模块「验证码错误」10002 冲突——api-permission-wiring-plan.md 按 PRD 规范化为 40001–40004。
3. `get_current_user` 以 `db.get(User, id)` 加载用户；`User.roles`/`Role.permissions` 虽配置 `lazy="selectin"`，但聚合函数仍**不得依赖懒加载关系属性**（异步 session 中会触发 MissingGreenlet）——permission-core-backend-plan.md 采用显式 join 查询并已写入 Review Focus。
4. 前端 mock 权限目录现状 25 条（`mock/data/system.ts`），PRD 称旧 mock 31 条——按现状对齐 51 条权威清单即可，无 `agent:use`/`agent:write` 残留需要清理（已核实不存在）。
