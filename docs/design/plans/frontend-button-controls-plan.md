# 前端按钮级控制（frontend-button-controls）计划书

> **For agentic workers:** REQUIRED SUB-SKILL: 用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐任务实现。步骤用 `- [ ]` 复选框。**必须同时携带** `docs/prd/PROJECT_SPEC_V2.md` 与 `docs/design/plans/overview-plan.md`。

**Goal：** 用 `Authorized` 包装全部页面写操作按钮——所需权限缺失即不渲染（非置灰），实现 PRD §5.8 的按钮级控制与 §7.2/7.5 验收。

**Architecture：** 统一挂接方式 = `<Authorized code="模块:操作">按钮</Authorized>`（foundation 计划书已交付）。本计划书逐模块列出"页面 × 按钮 × 编码"挂接表；只包按钮，不改按钮本体逻辑、布局与文案。system 页面后端未实现（mock），本期仅做前端过滤（PRD §2.2）。

**Tech Stack：** React 19、TypeScript strict。关卡 = `npm run build` + `npm run lint` + 三角色浏览器验收。

**Spec：** `docs/prd/PROJECT_SPEC_V2.md` §5.8、§7.2/7.5/7.6。

**执行依赖：** 前置：frontend-permission-foundation-plan.md（`Authorized`）。与 frontend-menu-guard 计划书可并行（不同文件域）。

## Global Constraints

见 overview-plan.md §3。本计划书额外强调：

- 缺失 → 不渲染（`Authorized` 返回 null）；**不得**用 disabled 置灰实现。
- 只读按钮（查看/详情/测试类）不挂编码或由 viewer 天然持有 `:read` 保证可见；本计划书只包**写操作**。
- 挂接编码必须 ∈ 51 目录；system 预留模块用预留编码（api_key/alert/settings）。
- 不改 service/api 层；不改路由（menu-guard 计划书负责）。

## 详细设计：挂接总表（页面 × 按钮 × 编码）

统一规则：页头「新建/创建」→ `:create`；行内「编辑」→ `:update`；行内/页内「删除」→ `:delete`；状态变更与内容处理 → `:update`；发布/回滚 → `:publish`；分配类 → 专用编码。多按钮同编码时可合并包一层（如整列操作列），但**不得**把不同编码的按钮包进同一层。

| 页面（app/src/pages/…） | 按钮 | 编码 |
|--------------------------|------|------|
| agent/List.tsx | 新建（已被 foundation 包装，核对即可） | `agent:create` |
| agent/List.tsx | 行内编辑、启动/停止 | `agent:update` |
| agent/List.tsx | 行内删除（含确认弹窗触发钮） | `agent:delete` |
| agent/Detail.tsx | 编辑、状态启停 | `agent:update` |
| agent/Detail.tsx | 发布、下线 | `agent:publish` |
| agent/Detail.tsx | 删除 | `agent:delete` |
| agent/Versions.tsx | 回滚到此版本 | `agent:publish` |
| model/List.tsx | 新建、行内编辑、设为默认 | `model:create` / `model:update`（分别包） |
| model/List.tsx | 行内删除 | `model:delete` |
| model/Providers.tsx | 新建供应商、行内编辑、连接测试 | `provider:create` / `provider:update`（分别包） |
| model/Providers.tsx | 行内删除 | `provider:delete` |
| prompt/List.tsx | 新建 | `prompt:create` |
| prompt/List.tsx | 行内编辑 | `prompt:update` |
| prompt/List.tsx | 行内删除 | `prompt:delete` |
| prompt/Versions.tsx | 发布新版本 | `prompt:publish` |
| prompt/Versions.tsx | 回滚 | `prompt:publish` |
| knowledge/List.tsx | 新建 | `knowledge:create` |
| knowledge/List.tsx | 行内编辑、删除 | `knowledge:update` / `knowledge:delete` |
| knowledge/Detail.tsx | 编辑配置 | `knowledge:update` |
| knowledge/Detail.tsx | 删除知识库 | `knowledge:delete` |
| knowledge/Documents.tsx | 上传文档、失败重试、重新索引 | `knowledge:update` |
| knowledge/Documents.tsx | 文档删除 | `knowledge:delete` |
| knowledge/Segments.tsx | 分段编辑 | `knowledge:update` |
| knowledge/Segments.tsx | 分段删除 | `knowledge:delete` |
| tool/List.tsx | 新建 | `tool:create` |
| tool/List.tsx | 行内编辑、启用/禁用 | `tool:update` |
| tool/List.tsx | 行内删除 | `tool:delete` |
| tool/Detail.tsx | 编辑、启用/禁用 | `tool:update` |
| tool/Detail.tsx | 删除 | `tool:delete` |
| system/Users.tsx | 新建用户 | `user:create` |
| system/Users.tsx | 行内编辑 | `user:update` |
| system/Users.tsx | 行内删除 | `user:delete` |
| system/Users.tsx | 分配角色 | `user:assign_roles` |
| system/Roles.tsx | 新建、编辑、删除 | `role:create` / `role:update` / `role:delete` |
| system/Roles.tsx | 分配权限 | `role:assign_permissions` |
| system/Permissions.tsx | 新建、编辑、删除 | `permission:create` / `permission:update` / `permission:delete` |
| system/ApiKeys.tsx | 新建、编辑、删除 | `api_key:create` / `api_key:update` / `api_key:delete`（预留编码，纯前端过滤） |
| system/Alerts.tsx | 新建、编辑、删除 | `alert:manage` |
| system/Settings.tsx | 保存配置 | `settings:update` |

（实现时以页面实际按钮为准做交集：表中按钮在某页面不存在则跳过并在提交说明注明；页面存在表中未列的**写操作**按钮必须补挂同规则编码——补挂项列入完成判据。）

### UC-BT01 viewer 视角（按钮消失）

```mermaid
sequenceDiagram
    participant V as viewer(Agent 列表页)
    participant L as List.tsx
    participant A as Authorized
    participant C as PermissionContext
    L->>A: <Authorized code="agent:create">新建</Authorized>
    A->>C: permissions.has('agent:create') → false
    A-->>L: null（按钮不渲染，列布局不占位）
    Note over V: 页面仅剩只读入口；编辑/删除同例
```

## Review Focus

- **置灰不是隐藏**：任何 `disabled={!allowed}` 写法即违反 PRD §5.8（验收判据是"不可见"）。
- **跨编码合包**：把「编辑+删除」包进一个 `<Authorized code="agent:update">` 会让 viewer 看不到本应可见的按钮、operator 看到不该有的删除——合包只允许同编码。
- **详情页遗漏**：列表页挂了、详情页/版本页漏挂（发布/回滚在 Versions，回滚尤其易漏）。
- **操作列空壳**：全部按钮隐藏后操作列显示空单元格——允许，但不得残留裸图标/占位文案（外观核对项）。
- **mock 数据按钮**：system 页面走 mock 服务，按钮过滤同样必须生效（编码是预留的，权限集里 operator/viewer 没有 → 必须不可见）。

---

### Task 1: Agent 模块按钮（List / Detail / Versions）

**Files:**
- Modify: `app/src/pages/agent/List.tsx`、`Detail.tsx`、`Versions.tsx`

**Interfaces:**
- Consumes: `Authorized`（foundation）；Context 契约不变。
- Produces: PRD §7.2（operator 无删除、无发布/回滚）与 §7.5（viewer 全只读）的 agent 部分。

- [ ] **Step 1: 按总表包装**：agent 三页全部写操作按钮逐个套 `<Authorized code=...>`；已包装的「新建」只核对编码为 `agent:create`。
- [ ] **Step 2: 静态验证** — Run: `cd app && npm run build && npm run lint`；Expected: 无错误。
- [ ] **Step 3: 浏览器验收**：operator → Agent 列表见「新建/编辑/启停」、**无「删除」**；Detail 无「发布/下线」；Versions 无「回滚」。viewer → 三页无任何写按钮。admin → 全部可见。
- [ ] **Step 4: 提交**

```bash
git add app/src/pages/agent/
git commit -m "<用户指定摘要>"
```

### Task 2: Model 模块（List / Providers）

**Files:**
- Modify: `app/src/pages/model/List.tsx`、`Providers.tsx`

**Interfaces:** Consumes `Authorized`；Produces 模型/供应商按钮控制。

- [ ] **Step 1: 按总表包装**（model 与 provider 编码严格分开：Providers 页用 `provider:*`，List 页用 `model:*`）。
- [ ] **Step 2:** `npm run build && npm run lint` 无错误。
- [ ] **Step 3: 浏览器验收**：operator 见新建/编辑/连接测试、无删除；viewer 两页无写按钮；admin 全可见。
- [ ] **Step 4: 提交**（`git add app/src/pages/model/`）

### Task 3: Prompt 模块（List / Versions；Create 页本身已由路由门保护）

**Files:**
- Modify: `app/src/pages/prompt/List.tsx`、`Versions.tsx`

- [ ] **Step 1: 按总表包装**（发布/回滚在 Versions，均 `prompt:publish`）。
- [ ] **Step 2:** build+lint 无错误。
- [ ] **Step 3: 浏览器验收**：operator 见新建/编辑、无删除、Versions 页无发布/回滚（PRD §7.2）；viewer 无写按钮；admin 全可见。
- [ ] **Step 4: 提交**（`git add app/src/pages/prompt/`）

### Task 4: Knowledge 模块（List / Detail / Documents / Segments）

**Files:**
- Modify: `app/src/pages/knowledge/List.tsx`、`Detail.tsx`、`Documents.tsx`、`Segments.tsx`

- [ ] **Step 1: 按总表包装**（上传/重试/重新索引 = `knowledge:update`；三类删除 = `knowledge:delete`）。
- [ ] **Step 2:** build+lint 无错误。
- [ ] **Step 3: 浏览器验收**：operator 四页见编辑/上传/重试、无删除；viewer 四页无写按钮（检索测试按钮保留可见——只读）；admin 全可见。
- [ ] **Step 4: 提交**（`git add app/src/pages/knowledge/`）

### Task 5: Tool 模块（List / Detail）

**Files:**
- Modify: `app/src/pages/tool/List.tsx`、`Detail.tsx`

- [ ] **Step 1: 按总表包装**（启用/禁用 = `tool:update`；测试按钮只读不包）。
- [ ] **Step 2:** build+lint 无错误。
- [ ] **Step 3: 浏览器验收**：operator 见新建/编辑/启停、无删除；viewer 无写按钮；admin 全可见。
- [ ] **Step 4: 提交**（`git add app/src/pages/tool/`）

### Task 6: System 模块（Users / Roles / Permissions / ApiKeys / Alerts / Settings）

**Files:**
- Modify: `app/src/pages/system/Users.tsx`、`Roles.tsx`、`Permissions.tsx`、`ApiKeys.tsx`、`Alerts.tsx`、`Settings.tsx`

**Interfaces:** Consumes `Authorized`；Produces 系统页按钮控制 + 预留编码生效（PRD 风险 4 的前端半环）。

- [ ] **Step 1: 按总表包装**（分配角色/分配权限用专用编码；ApiKeys/Alerts/Settings 用预留编码）。
- [ ] **Step 2:** build+lint 无错误。
- [ ] **Step 3: 浏览器验收**：operator/viewer 登录六页均无任何写按钮（注：其菜单本已被 menu-guard 隐藏——此步经 URL 直达验证按钮级兜底；直达见 403 页属 menu-guard，若门已拦截则以 admin 篡改角色后的复核为准：admin 临时给 operator 挂 `user:read` 后 operator 直达 /system/users 见页面但无 新建/删除/分配角色 按钮）。admin 全可见。
- [ ] **Step 4: 提交**（`git add app/src/pages/system/`）

## 完成判据（DoD）

- 挂接总表全量执行；补挂/跳过项在提交说明或本文件批注中留痕。
- 三角色全站走查：viewer 全站无写按钮、operator 无删除/发布/系统写按钮、admin 全可见（PRD §7.2/7.5/7.6）。
- `cd app && npm run build && npm run lint` 无错误；全站无 `disabled={!allowed}` 式置灰实现。
