# 前端权限基础（frontend-permission-foundation）计划书

> **For agentic workers:** REQUIRED SUB-SKILL: 用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐任务实现。步骤用 `- [ ]` 复选框。**必须同时携带** `docs/prd/PROJECT_SPEC_V2.md` 与 `docs/design/plans/overview-plan.md`。

**Goal：** 建立前端权限数据通路——51 条目录镜像、权限服务（真实/mock）、PermissionProvider Context、`usePermission`/`Authorized`/`Forbidden` 三件套，并让 `apiClient` 识别业务码 401（跳登录）与 403（不跳转）。

**Architecture：** 权限列表在 App 挂载且已登录时经 `GET /users/me/permissions` 拉取一次，存入 React Context（不落 localStorage）；组件经 `Authorized`/`usePermission` 消费。前端无测试运行器（Vitest 未引入），每个任务的关卡 = `npm run build`（tsc strict）+ `npm run lint` + 浏览器三角色验收（admin/operator/viewer 演示账号由 seed-data 计划书提供）。

**Tech Stack：** React 19、TypeScript 5.9 strict、react-router-dom 7、Vite 7。

**Spec：** `docs/prd/PROJECT_SPEC_V2.md` §5.6、§5.10、§6 前端、§8 决定 4/7/11。

**执行依赖：** 前置：permission-core-backend + api-permission-wiring（`GET /users/me/permissions` 可用、认证业务码已规范化）；seed-data（operator/viewer 演示账号可登录）。

## Global Constraints

见 overview-plan.md §3。本计划书额外强调：

- 权限**不落 localStorage**；登出即清空（Context 随路由重挂载自然销毁）。
- Mock 模式权限服务返回全部 51 条。
- `handleResponse` 对业务码 403 **不得**跳转登录；401 必须跳转。
- 目录镜像与后端 `permissions_catalog.py` 逐条一致（51 条、同序）。
- 遵循仓库前端规范：组件 PascalCase 单文件一组件；服务文件导出单例；TS strict（noUnusedLocals/Parameters）。

## File Structure

| 文件 | 职责 |
|------|------|
| Create `src/services/permissions-catalog.ts` | 前端权威目录（51 条）+ `ALL_PERMISSION_CODES` |
| Create `src/services/api/permission.ts` | 真实服务 `getMyPermissions()` |
| Create `src/services/mock/permission.ts` | mock 服务（返回全目录） |
| Create `src/services/permission.ts` | USE_MOCK 门面 |
| Modify `src/services/mock/data/system.ts` | 权限 mock 数据由目录生成（替换旧 25 条） |
| Modify `src/services/types/system.ts` | `User` 接口加 `is_superuser?: boolean` |
| Create `src/contexts/PermissionContext.tsx` | Provider + `usePermissions` + `usePermission` |
| Create `src/components/Authorized.tsx` | 按钮级包装 |
| Create `src/components/Forbidden.tsx` | 403 页面组件 |
| Modify `src/App.tsx` | 挂载 PermissionProvider（权限门由 menu-guard 计划书接入） |
| Modify `src/pages/agent/List.tsx` | 「新建」按钮包 `<Authorized code="agent:create">`（作为 Context 的第一个消费点，用于本计划书验收；其余按钮归 frontend-button-controls 计划书） |
| Modify `src/services/api/client.ts` | 业务码 401 识别 |

## 用例详细设计

### UC-F01 权限加载（成功/失败重试）

| 项 | 内容 |
|----|------|
| 触发 | PermissionProvider 挂载且 `authService.isLoggedIn()` |
| 请求 | `GET /api/v1/users/me/permissions`（apiClient，带 Bearer） |
| 成功 | Context.permissions = Set(返回编码)；loading=false |
| 失败（网络/500） | error 置消息；消费者（RoutePermissionGate，见 guard 计划书）渲染错误提示 + 重试按钮 → `refresh()` 重新拉取 |
| 刷新页面 | 重新拉取（无缓存）；登出 → 路由重挂载 → Context 销毁 |

```mermaid
sequenceDiagram
    participant A as App
    participant P as PermissionProvider
    participant S as permissionService
    participant API as 后端
    A->>P: 挂载(已登录)
    P->>S: getMyPermissions()
    S->>API: GET /users/me/permissions (Bearer)
    alt 成功
        API-->>P: {permissions:[...]} → Context(loading=false)
    else 失败
        API-->>P: throw → Context(error) → 页面显示重试 → refresh()
    end
```

### UC-F02 业务码 401 → 跳登录（overview UC-G05 的前端侧）

```mermaid
sequenceDiagram
    participant U as 用户
    participant C as apiClient.handleResponse
    participant API as 后端
    U->>API: 请求（token 过期/非法）
    API-->>C: HTTP200 {"code":401,"message":"未登录或 token 已过期"}
    C->>C: json.code===401 → tokenStorage.remove() → location.href='/login'
    C-->>U: throw Error('未登录或登录已过期')
    Note over C: 现状仅识别 HTTP 401——业务码分支为本期新增（PRD §8 决定 11）
```

### UC-F03 业务码 403 → 停留当前页 toast

```mermaid
sequenceDiagram
    participant U as 用户(viewer)
    participant PG as 页面(现有 try/catch + toast)
    participant C as apiClient
    U->>C: DELETE /agents/{id}（绕过 UI 或竞态）
    C-->>PG: throw Error('无权限')（HTTP200 code 403，不跳转）
    PG-->>U: toast「无权限」，停留当前页
```

## Review Focus

- **401 语义断点**（overview #1）：后端 401 走 HTTP 200——只认 HTTP 401 的现状必须补业务码分支；同时**不得**误伤登录接口自身的 40001–40004（auth 服务走 rawPost，不经 handleResponse，保持不跳转）。
- **403 不得登出**：业务码 403 只抛错（页面 toast），任何把 403 当 401 跳登录的实现都算失败。
- **陈旧权限**：严禁把权限写入 localStorage / 在 logout 后仍可见（Context 随挂载销毁——验收含"登出→重登 viewer 菜单立即变化"）。
- **Provider 缺挂载**：`usePermissions` 在 Provider 外调用必须显式抛错（防静默 undefined）。
- **loading 期默认值**：loading 中 `Authorized` 返回 null（宁可不显示按钮，不可先显示后消失）。

---

### Task 1: 目录镜像 + 类型 + mock 数据对齐

**Files:**
- Create: `app/src/services/permissions-catalog.ts`
- Modify: `app/src/services/mock/data/system.ts`（权限列表替换）
- Modify: `app/src/services/types/system.ts`（`is_superuser?: boolean`）

**Interfaces:**
- Consumes: 无（纯前端常量）。
- Produces: `PermissionDef`、`PERMISSION_CATALOG`、`ALL_PERMISSION_CODES`（overview §5.2；Task 2 mock 服务与 guard 计划书消费）。

- [ ] **Step 1: 创建 `permissions-catalog.ts`**：`PermissionDef {code,name,description}`；`PERMISSION_CATALOG` 逐字转录 PRD §5.3 51 条（与后端 `permissions_catalog.py` 同序）；`ALL_PERMISSION_CODES = PERMISSION_CATALOG.map(d => d.code)`。文件头注释注明权威来源与"与 src/core/permissions_catalog.py 逐条一致"。
- [ ] **Step 2: 替换 mock 权限数据**：`mock/data/system.ts` 中原 25 条权限数组改为 `PERMISSION_CATALOG.map((d, i) => ({ id: \`perm-${String(i + 1).padStart(3, '0')}\`, code: d.code, name: d.name, description: d.description }))`；删除旧数组字面量。`types/system.ts` 的用户接口加 `is_superuser?: boolean`。
- [ ] **Step 3: 静态验证** — Run: `cd app && npm run build && npm run lint`；Expected: 无错误。人工 diff：`PERMISSION_CATALOG.length === 51`；抽 5 条（`agent:publish`、`user:assign_roles`、`api_key:read`、`alert:manage`、`analytics:read`）与 PRD §5.3 逐字一致。
- [ ] **Step 4: 提交**

```bash
git add app/src/services/permissions-catalog.ts app/src/services/mock/data/system.ts app/src/services/types/system.ts
git commit -m "<用户指定摘要>"
```

---

### Task 2: 权限服务（api / mock / 门面）

**Files:**
- Create: `app/src/services/api/permission.ts`
- Create: `app/src/services/mock/permission.ts`
- Create: `app/src/services/permission.ts`

**Interfaces:**
- Consumes: `apiClient`、`USE_MOCK`、Task 1 `ALL_PERMISSION_CODES`。
- Produces: `PermissionsPayload { permissions: string[] }`；`apiPermissionService.getMyPermissions()`、`mockPermissionService.getMyPermissions()`、`permissionService`（Task 3 消费）。

- [ ] **Step 1: 实现三个服务**：`api/permission.ts`——`export interface PermissionsPayload { permissions: string[] }`；`apiPermissionService = { getMyPermissions: () => apiClient.get<PermissionsPayload>('/users/me/permissions') }`。`mock/permission.ts`——同名方法 `async` 返回 `{ permissions: ALL_PERMISSION_CODES }`（模拟 200ms 延迟，与其余 mock 一致）。`permission.ts`——`export const permissionService = USE_MOCK ? mockPermissionService : apiPermissionService`，并 `export type { PermissionsPayload }`。
- [ ] **Step 2: 验证** — Run: `cd app && npm run build && npm run lint`；Expected: 无错误。
- [ ] **Step 3: 提交**

```bash
git add app/src/services/api/permission.ts app/src/services/mock/permission.ts app/src/services/permission.ts
git commit -m "<用户指定摘要>"
```

---

### Task 3: PermissionProvider / usePermission / Authorized / Forbidden（+ 首个消费点）

**Files:**
- Create: `app/src/contexts/PermissionContext.tsx`
- Create: `app/src/components/Authorized.tsx`
- Create: `app/src/components/Forbidden.tsx`
- Modify: `app/src/App.tsx`（`<AuthGuard>` 内包一层 `<PermissionProvider>`，再内 `<DashboardLayout>`；本计划书不引入权限门）
- Modify: `app/src/pages/agent/List.tsx`（「新建」按钮包 `<Authorized code="agent:create">`）

**Interfaces:**
- Consumes: Task 2 `permissionService`、`authService`。
- Produces: `PermissionProvider({children})`；`usePermissions(): { permissions: Set<string>; loading: boolean; error: string | null; refresh(): void }`；`usePermission(code: string): boolean`；`Authorized({code, children})`；`Forbidden`（无 props，文案"无权限访问该页面，请联系管理员"）——全部为 overview §5.2 契约，guard 计划书消费。

- [ ] **Step 1: 实现 `PermissionContext.tsx`**：`useState<string[] | null>` + `loading` + `error`；`load = useCallback(async …)`（成功 `setPerms`，失败 `setError`）；`useEffect(() => { if (authService.isLoggedIn()) load() }, [load])`；Context value 用 `useMemo`：`{ permissions: new Set(perms ?? []), loading, error, refresh: load }`。`usePermissions` 在 context 为 null 时 `throw new Error('usePermissions 必须在 PermissionProvider 内使用')`；`usePermission(code)` = `usePermissions().permissions.has(code)`。
- [ ] **Step 2: 实现 `Authorized.tsx`**：`const allowed = usePermission(code); return allowed ? <>{children}</> : null`。实现 `Forbidden.tsx`：居中图标 + 文案"无权限访问该页面，请联系管理员"（guard 计划书用于路由门，这里先交付组件）。
- [ ] **Step 3: 挂载与首个消费点**：App.tsx 将 `<AuthGuard><DashboardLayout /></AuthGuard>` 改为 `<AuthGuard><PermissionProvider><DashboardLayout /></PermissionProvider></AuthGuard>`；agent/List.tsx 的「新建」按钮外层包 `<Authorized code="agent:create">`。
- [ ] **Step 4: 静态验证** — Run: `cd app && npm run build && npm run lint`；Expected: 无错误。
- [ ] **Step 5: 浏览器验收（三角色）** — `start.bat` 起前后端（`VITE_USE_MOCK=false`）：
  1. admin/123456：Network 面板可见一次 `GET /users/me/permissions`（200，51 条）；Agent 列表「新建」可见。
  2. viewer/111111：接口返回 8 条；「新建」按钮**消失**；刷新页面重新拉取。
  3. 登出 admin → 登录 viewer：无需重启即见按钮消失（Context 无陈旧）。
  4. `VITE_USE_MOCK=true`：任意账号「新建」可见（全目录）。
- [ ] **Step 6: 提交**

```bash
git add app/src/contexts/PermissionContext.tsx app/src/components/Authorized.tsx app/src/components/Forbidden.tsx app/src/App.tsx app/src/pages/agent/List.tsx
git commit -m "<用户指定摘要>"
```

---

### Task 4: apiClient 识别业务码 401（不识别 403 跳转）

**Files:**
- Modify: `app/src/services/api/client.ts`（`handleResponse`）

**Interfaces:**
- Consumes: `tokenStorage`（同文件）。
- Produces: 全局 401 跳转行为（overview §5.2 末行；PRD §7.7 验收）。

- [ ] **Step 1: 改造 `handleResponse`**：保留现有 HTTP 401 分支；在解析 json 后、业务错误抛出**之前**插入：`if (json.code === 401) { tokenStorage.remove(); window.location.href = '/login'; throw new Error('未登录或登录已过期') }`。其余业务码（含 403）行为不变：`throw new Error(json.message)`。不新增 403 跳转逻辑。
- [ ] **Step 2: 浏览器验收**：
  1. 登录 admin → DevTools 执行 `localStorage.setItem('access_token','bad-token')` → 进入 Agent 列表触发请求 → 自动清 token 跳 `/login`（PRD §7.7）。
  2. 登录 viewer → DevTools 执行 `fetch('/api/v1/agents/1', {method:'DELETE', headers:{Authorization:'Bearer '+localStorage.getItem('access_token')}})` 经由应用请求路径（或直接点越权入口，若有）→ **停留当前页**，仅 toast/错误，无跳转（overview Review Focus 403 项）。
  3. 登录页输错验证码（业务码 40002）→ 停留登录页内联报错，不被 401 分支劫持。
- [ ] **Step 3: 静态验证** — Run: `cd app && npm run build && npm run lint`；Expected: 无错误。
- [ ] **Step 4: 提交**

```bash
git add app/src/services/api/client.ts
git commit -m "<用户指定摘要>"
```

## 完成判据（DoD）

- 三件套与 Context 契约名与 overview §5.2 一致：`PermissionProvider`、`usePermissions`、`usePermission`、`Authorized`、`Forbidden`、`permissionService`、`PermissionsPayload`。
- 三角色浏览器验收（Task 3 Step 5）与 401/403 行为验收（Task 4 Step 2）全部通过。
- `cd app && npm run build && npm run lint` 无错误；权限数据未出现在 localStorage。
