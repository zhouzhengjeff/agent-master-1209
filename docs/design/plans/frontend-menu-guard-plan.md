# 前端菜单与路由守卫（frontend-menu-guard）计划书

> **For agentic workers:** REQUIRED SUB-SKILL: 用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐任务实现。步骤用 `- [ ]` 复选框。**必须同时携带** `docs/prd/PROJECT_SPEC_V2.md` 与 `docs/design/plans/overview-plan.md`。

**Goal：** 让菜单按权限过滤渲染（无权限整项不渲染），路由直达受控页面时渲染 403 页面（不重定向、不闪跳），面包屑与菜单过滤同步。

**Architecture：** 新增有序路由→权限映射 `routePermissions.ts`（单一来源，菜单过滤与权限门共用判定函数）；在 `PermissionProvider` 与 `DashboardLayout` 之间插入 `RoutePermissionGate`；`DashboardLayout` 菜单项声明所需编码并由映射函数过滤。AuthGuard 不改（登录门与权限门分离）。

**Tech Stack：** React 19、TypeScript strict、react-router-dom 7。前端无测试运行器：关卡 = `npm run build` + `npm run lint` + 三角色浏览器验收矩阵。

**Spec：** `docs/prd/PROJECT_SPEC_V2.md` §5.7、§5.9、§7.2/7.4。

**执行依赖：** 前置：frontend-permission-foundation-plan.md（`PermissionProvider`、`usePermissions`、`Forbidden` 已交付并挂载）。

## Global Constraints

见 overview-plan.md §3。本计划书额外强调：

- 菜单无权限 → **整项不渲染**；系统管理子项全隐 → 分组标题也不渲染。
- 直达无权限路由 → 渲染 403 页面组件；**不重定向**、不闪跳。
- 路由判定规则（PRD §5.9）：create 路由挂 `模块:create`，edit 路由挂 `模块:update`，列表/详情/test/monitor/versions/segments 等只读子路由一律 `模块:read`。
- 工作台 `/` 与账户页 `/profile`、`/settings` 仅需登录（映射返回 null）。
- 映射必须**有序**：具体模式（`/agents/create`）先于通配（`/agents/*`），先匹配者生效。

## 决定清单（本计划书新增，供审阅）

| # | 决定 | 理由 |
|---|------|------|
| 1 | 403 页由权限门渲染为**独立居中页**（含"返回工作台"链接），不套 DashboardLayout | 实现最简、无闪跳；侧栏此时无判定意义（overview UC-G04） |
| 2 | 权限门 loading 期渲染全屏骨架（复用 `components/ui/skeleton`） | 避免"先闪现菜单后消失"或"先闪现 403"（overview Review Focus #5） |
| 3 | 权限接口失败 → 门渲染错误提示 + 重试按钮（`refresh()`），不放行也不误报 403 | 权限未知时渲染任何业务页都不安全 |
| 4 | 通配语法：`*` 匹配恰好一段；匹配前剥离 query/hash | 简单可测；本项目无多段通配需求 |
| 5 | 菜单过滤与路由门共用 `requiredPermissionFor`；菜单项不再单独硬编码编码 | 单一来源，杜绝两套映射漂移（PRD 反目标"编码分叉"） |

## File Structure

| 文件 | 职责 |
|------|------|
| Create `app/src/config/routePermissions.ts` | 有序 `ROUTE_PERMISSIONS` + `requiredPermissionFor(pathname): string \| null` |
| Create `app/src/components/RoutePermissionGate.tsx` | 权限判定门（loading/error/403/放行） |
| Modify `app/src/App.tsx` | 组合：AuthGuard → PermissionProvider → RoutePermissionGate → DashboardLayout |
| Modify `app/src/layouts/DashboardLayout.tsx` | 菜单/系统子菜单按 `requiredPermissionFor` 过滤；面包屑同步 |

## 用例详细设计

### UC-M01 直达无权限路由（= overview UC-G04 的实现细节）

```mermaid
sequenceDiagram
    participant U as viewer(直达 /system/users)
    participant AG as AuthGuard
    participant PP as PermissionProvider
    participant GT as RoutePermissionGate
    AG->>AG: token 存在 → 放行(不变)
    PP->>PP: 拉权限(8 条, 无 user:read)
    GT->>GT: requiredPermissionFor('/system/users') = 'user:read'
    GT-->>U: <Forbidden /> 居中页 + "返回工作台"链接（无重定向）
```

### UC-M02 菜单过滤

| 步骤 | 逻辑 |
|------|------|
| 1 | `menuItems` / `systemMenuItems` 各增加派生需求：`requiredPermissionFor(item.path)`（工作台 → null 恒显） |
| 2 | `visibleItems = items.filter(i => !code || permissions.has(code))` —— 隐藏而非禁用 |
| 3 | `systemMenuItems` 过滤后为空 → 「系统管理」分组标题与其展开控件整块不渲染 |
| 4 | `getBreadcrumbs` 只遍历过滤后的数组 → 不出现不可达项 |

角色预期矩阵（验收基准，来自 seed 计划书的权限集）：

| 角色 | 可见菜单 |
|------|---------|
| admin | 全部（15 项） |
| operator | 工作台、Agent、模型、Prompt、知识库、工具、对话日志、数据统计（无系统管理分组） |
| viewer | 工作台 + 8 个业务只读入口对应的菜单（Agent/模型/Prompt/知识库/工具/对话日志/数据统计；无系统管理分组） |

## Review Focus

- **通配顺序**（overview #4）：`/agents/create` 若被 `/agents/*` 先吞，viewer 直达创建页外壳 → 映射数组顺序 + 浏览器矩阵双重把关。
- **loading 闪烁**（overview #5）：权限未就绪时不得渲染业务页或 403。
- **权限未知当 403**：接口失败时渲染错误重试，而非 Forbidden（措辞不同、行为不同）。
- **面包屑残留**：过滤只改了菜单数组而 `getBreadcrumbs` 仍遍历旧数组 → 出现不可达面包屑。
- **系统分组**：仅子项逐个隐藏、分组标题仍在 → 空分组（PRD §5.7 明确要求标题也不渲染）。

---

### Task 1: 路由→权限映射（单一来源）

**Files:**
- Create: `app/src/config/routePermissions.ts`

**Interfaces:**
- Consumes: 无。
- Produces: `ROUTE_PERMISSIONS`、`requiredPermissionFor(pathname)`（Task 2 权限门、Task 3 菜单共用）。

- [ ] **Step 1: 实现映射与判定函数**。`ROUTE_PERMISSIONS: Array<{ pattern: string; code: string }>` **按下列顺序逐字写入**（具体在前；已按实际 App.tsx 路由补全 PRD 表未列出的 create/edit/test 路由，见 README 修正 1）：

```
/agents/create          → agent:create
/agents/*/edit          → agent:update
/agents                 → agent:read
/agents/*               → agent:read          // 详情/test/versions/monitor
/models/create          → model:create
/models/*/edit          → model:update
/models/*/test          → model:read
/models/providers       → provider:read
/models                 → model:read
/models/*               → model:read
/prompts/create         → prompt:create
/prompts/*/edit         → prompt:update       // PRD 的 /prompts/:id 编辑复用页实际路径
/prompts/*/versions     → prompt:read
/prompts                → prompt:read
/knowledge/create       → knowledge:create
/knowledge              → knowledge:read
/knowledge/*            → knowledge:read      // 详情/documents/segments/test
/tools/create           → tool:create
/tools                  → tool:read
/tools/*                → tool:read
/conversations          → conversation:read
/conversations/*        → conversation:read
/analytics              → analytics:read
/analytics/*            → analytics:read
/system/users           → user:read
/system/roles           → role:read
/system/permissions     → permission:read
/system/api-keys        → api_key:read
/system/audit           → audit:read
/system/alerts          → alert:read
/system/settings        → settings:read
```

`requiredPermissionFor(pathname: string): string | null`：剥离 `?`/`#` 后按段匹配（`*` 恰好一段；无通配须全等），返回首个命中的 code；未命中 → null（仅需登录：`/`、`/profile`、`/settings`）。

- [ ] **Step 2: 顺序与语义自查（构建期）** — Run: `cd app && npm run build && npm run lint`；Expected: 无错误。人工核对：数组中每对"具体 vs 通配"顺序正确（`/agents/create` 在 `/agents/*` 之前等共 6 处）。
- [ ] **Step 3: 提交**

```bash
git add app/src/config/routePermissions.ts
git commit -m "<用户指定摘要>"
```

---

### Task 2: RoutePermissionGate + App 组合

**Files:**
- Create: `app/src/components/RoutePermissionGate.tsx`
- Modify: `app/src/App.tsx`

**Interfaces:**
- Consumes: `usePermissions()`（foundation 计划书）、`Forbidden`、`requiredPermissionFor`（Task 1）、`useLocation`。
- Produces: 全局路由权限门（PRD §7.4 验收载体）。

- [ ] **Step 1: 实现权限门**：`const { pathname } = useLocation(); const { permissions, loading, error, refresh } = usePermissions(); const required = requiredPermissionFor(pathname)`；分支——`loading` → 全屏 Skeleton（决定 2）；`error` → 居中提示"权限加载失败" + `<Button onClick={refresh}>重试</Button>`；`required && !permissions.has(required)` → `<Forbidden />`（决定 1：独立居中页，Forbidden 内含"返回工作台" `Link to="/"`）；否则 `<>{children}</>`。
- [ ] **Step 2: App.tsx 组合**：`<AuthGuard><PermissionProvider><RoutePermissionGate><DashboardLayout /></RoutePermissionGate></PermissionProvider></AuthGuard>`（仅替换 `/` 布局路由的 element，其余路由定义不动）。
- [ ] **Step 3: 浏览器验收矩阵**（`npm run build` 通过后，三角色逐一直达 URL，判据 = 页面所见）：

| 角色 | 直达 URL | 期望 |
|------|----------|------|
| viewer | `/agents` | 列表正常（只读，无写按钮属下一计划书） |
| viewer | `/agents/create` | **403 页**（非创建表单外壳——通配顺序验证） |
| viewer | `/agents/1/test` | 正常（agent:read） |
| viewer/operator | `/system/users` | 403 页（PRD §7.4） |
| operator | `/agents/create` | 正常 |
| operator | `/knowledge/create` | 正常 |
| admin | 上述全部 | 正常 |
| 任意 | `/`、`/profile`、`/settings` | 正常（仅需登录） |

同时观察：冷刷新时先骨架后内容、无 403 闪现（决定 2）；DevTools 断网刷新业务页 → 错误+重试界面而非 403（决定 3）。
- [ ] **Step 4: 提交**

```bash
git add app/src/components/RoutePermissionGate.tsx app/src/App.tsx
git commit -m "<用户指定摘要>"
```

---

### Task 3: DashboardLayout 菜单过滤 + 面包屑同步

**Files:**
- Modify: `app/src/layouts/DashboardLayout.tsx`

**Interfaces:**
- Consumes: `requiredPermissionFor`（Task 1）、`usePermissions()`。
- Produces: 过滤后菜单（PRD §7.2/7.5 验收载体）。

- [ ] **Step 1: 过滤菜单**：组件顶部 `const { permissions } = usePermissions()`；渲染前计算 `visibleMenuItems = menuItems.filter(i => { const c = requiredPermissionFor(i.path); return !c || permissions.has(c) })`，`visibleSystemMenuItems` 同理；导航区改用过滤后数组；`visibleSystemMenuItems.length === 0` 时「系统设置」分组块（标题+触发器+子菜单）整块不渲染。
- [ ] **Step 2: 面包屑同步**：`getBreadcrumbs` 内 `menuItems.find(...)` / `systemMenuItems.find(...)` 改为在过滤后数组上查找（其余逻辑不动）。
- [ ] **Step 3: 浏览器验收** — 按 UC-M02 矩阵逐角色登录核对菜单集合（operator 无系统管理分组标题；viewer 无系统管理分组；admin 全 15 项）；直达一个有权菜单页核对面包屑不含无权项；`cd app && npm run build && npm run lint` 无错误。
- [ ] **Step 4: 提交**

```bash
git add app/src/layouts/DashboardLayout.tsx
git commit -m "<用户指定摘要>"
```

## 完成判据（DoD）

- Task 2 Step 3 直达矩阵、Task 3 Step 3 菜单矩阵全过（对应 PRD §7.2/7.4/7.5）。
- 菜单与路由共用 `requiredPermissionFor` 单一来源（决定 5）；AuthGuard 与登录行为零改动。
- `cd app && npm run build && npm run lint` 无错误。
