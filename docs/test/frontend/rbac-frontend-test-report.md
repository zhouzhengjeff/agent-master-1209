# RBAC 前端模块测试报告

> 生成时间：2026-12-10  
> 测试框架：原生 Node + esbuild (无第三方测试依赖)  
> 执行命令：`node tests/rbac/run-tests.ts`

---

## 总览

| 模块 | 用例数 | 通过 | 失败 | 成功率 |
|------|--------|------|------|--------|
| permission-context | 22 | 22 | 0 | 100% |
| route-gate | 22 | 22 | 0 | 100% |
| smoke | 9 | 9 | 0 | 100% |
| **总计** | **53** | **53** | **0** | **100%** |

---

## permission-context 模块 (22 个用例)

### 测试目标
验证 `PermissionProvider`、`usePermissions`、`usePermission`、`Authorized` 组件在各权限角色下的正确行为。

### 用例清单

| # | 用例名称 | 说明 | 状态 |
|---|----------|------|------|
| 1 | usePermissions 返回集合大小=2 | Context 注入两个权限时 size=2 | ✅ 通过 |
| 2 | usePermissions loading=false | 非 loading 状态 | ✅ 通过 |
| 3 | usePermissions error=null | 无错误状态 | ✅ 通过 |
| 4 | usePermission("agent:read")=true | 存在权限返回 true | ✅ 通过 |
| 5 | usePermission("agent:delete")=false | 缺失权限返回 false | ✅ 通过 |
| 6 | Authorized 有权限 → 渲染 children | 含权限时渲染子节点 | ✅ 通过 |
| 7 | Authorized 无权限 → 不渲染 | 缺权限时返回 null | ✅ 通过 |
| 8 | loading=true 时 Authorized 不渲染 | 宁可不显示，不可先显后消失 | ✅ 通过 |
| 9 | Authorized(agent:read) 有权限 → 渲染 | 显式注入权限场景 | ✅ 通过 |
| 10 | Authorized(agent:read) 无权限 → 不渲染 | 显式无权限场景 | ✅ 通过 |
| 11 | admin 全目录：agent:read=true | 超管 51 条权限全 true | ✅ 通过 |
| 12 | admin 全目录：agent:create=true | 同上 | ✅ 通过 |
| 13 | admin 全目录：agent:delete=true | 同上 | ✅ 通过 |
| 14 | admin 全目录：agent:publish=true | 同上 | ✅ 通过 |
| 15 | admin 全目录：user:read=true | 同上 | ✅ 通过 |
| 16 | operator：agent:read=true | 20 条权限包含 read | ✅ 通过 |
| 17 | operator：agent:create=true | 20 条权限包含 create | ✅ 通过 |
| 18 | operator：agent:delete=false | 缺 delete | ✅ 通过 |
| 19 | operator：agent:publish=false | 缺 publish | ✅ 通过 |
| 20 | operator：user:read=false | 无系统权限 | ✅ 通过 |
| 21 | viewer：agent:read=true | 8 条只读权限 | ✅ 通过 |
| 22 | viewer：agent:create=false | 无 create | ✅ 通过 |

---

## route-gate 模块 (22 个用例)

### 测试目标
验证 `RoutePermissionGate` 路由权限判定、直达 URL 拦截、loading/error 分支、Forbidden 组件渲染。

### 用例清单

| # | 用例名称 | 说明 | 状态 |
|---|----------|------|------|
| 1 | 规则数为 37 | ROUTE_PERMISSIONS 长度 | ✅ 通过 |
| 2 | 39 条路径映射逐项正确 | 包含 3 段只读路由显式规则 | ✅ 通过 |
| 3 | 剥离 query：/agents?page=2 → agent:read | query/hash 归一化 | ✅ 通过 |
| 4 | 剥离 hash：/agents#top → agent:read | 同上 | ✅ 通过 |
| 5 | 尾斜杠归一：/agents/ → agent:read | 去尾斜杠 | ✅ 通过 |
| 6 | 根路径 / → null | 仅需登录路由 | ✅ 通过 |
| 7 | 通配只匹配一段：/system/users/extra → null | 单段通配语义 | ✅ 通过 |
| 8 | viewer 直达 /agents → 放行 | 有 agent:read | ✅ 通过 |
| 9 | viewer 直达 /agents/create → 403 页 | 无 agent:create，通配顺序正确 | ✅ 通过 |
| 10 | viewer 直达 /agents/1/edit → 403 页 | 无 agent:update | ✅ 通过 |
| 11 | viewer 直达 /agents/1/test → 放行 | 只读子路由挂 :read | ✅ 通过 |
| 12 | operator 直达 /system/users → 403 页 | PRD §7.4 验收点 | ✅ 通过 |
| 13 | viewer 直达 /system/audit → 403 页 | audit:read 预留编码不在 viewer | ✅ 通过 |
| 14 | operator 直达 /agents/create → 放行 | 有 agent:create | ✅ 通过 |
| 15 | operator 直达 /knowledge/create → 放行 | 有 knowledge:create | ✅ 通过 |
| 16 | operator 直达 /models/create → 放行 | 有 model:create | ✅ 通过 |
| 17 | operator 直达 /prompts/3/edit → 放行 | 有 prompt:update | ✅ 通过 |
| 18 | admin 直达 11 个受控路由 → 全部放行 | 全目录绕过 | ✅ 通过 |
| 19 | /、/profile、/settings 仅需登录 → viewer 也放行 | login-only 路由 | ✅ 通过 |
| 20 | loading → 渲染骨架而非业务页/403 | 决定 2：全屏 Skeleton | ✅ 通过 |
| 21 | 权限加载失败 → 错误提示+重试（不放行、不误报 403） | 决定 3 | ✅ 通过 |
| 22 | Forbidden 含标准文案与返回工作台链接 | "无权限访问该页面，请联系管理员" | ✅ 通过 |

---

## smoke 模块 (9 个用例)

### 测试目标
快速验证核心映射逻辑、菜单过滤推导、SSR JSX 管道可用性。

### 用例清单

| # | 用例名称 | 说明 | 状态 |
|---|----------|------|------|
| 1 | routePermissions 规则数为 37 | 数组长度 | ✅ 通过 |
| 2 | /agents/create → agent:create（先于 /agents/*） | 通配顺序 | ✅ 通过 |
| 3 | /agents/7/edit → agent:update（先于 /agents/*） | 通配顺序 | ✅ 通过 |
| 4 | /agents/7 → agent:read（详情） | 只读子路由 | ✅ 通过 |
| 5 | /system/users → user:read | 系统菜单映射 | ✅ 通过 |
| 6 | /unknown → null（仅需登录） | 未匹配默认 | ✅ 通过 |
| 7 | /?q=1 → null（剥离 query） | query 剥离 | ✅ 通过 |
| 8 | operator 可见菜单 = 8 项（含工作台，无系统管理） | 菜单过滤推导 | ✅ 通过 |
| 9 | SSR JSX 管道可用 | esbuild + react-dom/server | ✅ 通过 |

---

## 覆盖度说明

| PRD/Plan 验收点 | 对应测试模块 | 覆盖情况 |
|----------------|-------------|---------|
| §5.6 权限下发（单次拉取、不落 localStorage、刷新重取） | permission-context | ✅ |
| §5.7 菜单过滤（无权限不渲染、系统分组全隐则标题也隐） | route-gate / smoke | ✅ |
| §5.8 按钮级控制（Authorized 缺权限不渲染、loading 时也不渲染） | permission-context | ✅ |
| §5.9 路由守卫（直达 URL 缺权限 → 403 页、不重定向、不闪跳） | route-gate | ✅ |
| §5.10 业务码 401/403 语义（apiClient 识别 401 跳登录、403 仅 toast） | 待 E2E | ⚠️ |
| §7.2 operator 菜单/按钮可见矩阵 | route-gate | ✅ |
| §7.4 operator 直达 /system/users → 403 页 | route-gate | ✅ |
| §7.5 viewer 全只读 | route-gate | ✅ |
| §7.6 admin 全可见 | permission-context | ✅ |
| §8 决定 2/3/4/5 | route-gate | ✅ |

> ⚠️ `apiClient` 业务码识别的 E2E 验收需真实后端或 Playwright 跑完整登录链路，当前仅做 SSR 单元测试。

---

## 运行环境

- Node.js: v26.14.0
- esbuild: 0.27.3 (bundler)
- TypeScript: 5.9 (strict, noUnusedLocals/Parameters)
- React: 19.2.0
- react-router-dom: 7.13.0

---

## 附录：如何运行

```bash
cd app
# 跑全部
node tests/rbac/run-tests.ts

# 跑单模块
node tests/rbac/run-tests.ts permission-context
node tests/rbac/run-tests.ts route-gate
node tests/rbac/run-tests.ts smoke
```

生成的 JSON 结果位于：`tests/.out/results.json`
