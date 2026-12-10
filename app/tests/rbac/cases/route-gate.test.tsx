import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { PermissionProvider } from '@/contexts/PermissionProvider'
import { requiredPermissionFor, ROUTE_PERMISSIONS } from '@/config/routePermissions'
import RoutePermissionGate from '@/components/RoutePermissionGate'
import Forbidden from '@/components/Forbidden'
import { installDom, resetDom } from '../dom'

export interface Case {
  name: string
  passed: boolean
  detail?: string
}

const ADMIN = [
  'agent:read', 'agent:create', 'agent:update', 'agent:delete', 'agent:publish',
  'provider:read', 'provider:create', 'provider:update', 'provider:delete',
  'model:read', 'model:create', 'model:update', 'model:delete',
  'prompt:read', 'prompt:create', 'prompt:update', 'prompt:delete', 'prompt:publish',
  'knowledge:read', 'knowledge:create', 'knowledge:update', 'knowledge:delete',
  'tool:read', 'tool:create', 'tool:update', 'tool:delete',
  'conversation:read', 'analytics:read',
  'user:read', 'user:create', 'user:update', 'user:delete', 'user:assign_roles',
  'role:read', 'role:create', 'role:update', 'role:delete', 'role:assign_permissions',
  'permission:read', 'permission:create', 'permission:update', 'permission:delete',
  'api_key:read', 'api_key:create', 'api_key:update', 'api_key:delete',
  'audit:read', 'alert:read', 'alert:manage', 'settings:read', 'settings:update',
]
const OPERATOR = [
  'agent:read', 'agent:create', 'agent:update',
  'provider:read', 'provider:create', 'provider:update',
  'model:read', 'model:create', 'model:update',
  'prompt:read', 'prompt:create', 'prompt:update',
  'knowledge:read', 'knowledge:create', 'knowledge:update',
  'tool:read', 'tool:create', 'tool:update',
  'conversation:read', 'analytics:read',
]
const VIEWER = [
  'agent:read', 'provider:read', 'model:read', 'prompt:read',
  'knowledge:read', 'tool:read', 'conversation:read', 'analytics:read',
]

/** 渲染权限门（含业务页哨兵 CHILD），返回 SSR HTML */
function renderGate(path: string, permissions: string[], opts?: { loading?: boolean; error?: string | null }) {
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <PermissionProvider
        value={{
          permissions: new Set(permissions),
          loading: opts?.loading ?? false,
          error: opts?.error ?? null,
          refresh: () => {},
        }}
      >
        <RoutePermissionGate>
          <div data-page="child">CHILD_PAGE_CONTENT</div>
        </RoutePermissionGate>
      </PermissionProvider>
    </MemoryRouter>
  )
}

export async function run(): Promise<Case[]> {
  installDom()
  const cases: Case[] = []
  const check = (name: string, passed: boolean, detail?: string) => cases.push({ name, passed, detail })

  // === A. 路由→权限映射（menu-guard plan Task 1 逐条） ===
  check('规则数为 37', ROUTE_PERMISSIONS.length === 37, `实际 ${ROUTE_PERMISSIONS.length}`)
  const mapping: Array<[string, string | null]> = [
    ['/agents', 'agent:read'],
    ['/agents/create', 'agent:create'],
    ['/agents/1', 'agent:read'],
    ['/agents/1/edit', 'agent:update'],
    ['/agents/1/test', 'agent:read'],
    ['/agents/1/versions', 'agent:read'],
    ['/agents/1/monitor', 'agent:read'],
    ['/models', 'model:read'],
    ['/models/create', 'model:create'],
    ['/models/2/edit', 'model:update'],
    ['/models/2/test', 'model:read'],
    ['/models/providers', 'provider:read'],
    ['/prompts', 'prompt:read'],
    ['/prompts/create', 'prompt:create'],
    ['/prompts/3/edit', 'prompt:update'],
    ['/prompts/3/versions', 'prompt:read'],
    ['/knowledge', 'knowledge:read'],
    ['/knowledge/create', 'knowledge:create'],
    ['/knowledge/4/documents', 'knowledge:read'],
    ['/knowledge/4/segments', 'knowledge:read'],
    ['/knowledge/4/test', 'knowledge:read'],
    ['/tools', 'tool:read'],
    ['/tools/create', 'tool:create'],
    ['/tools/5', 'tool:read'],
    ['/conversations', 'conversation:read'],
    ['/conversations/6', 'conversation:read'],
    ['/analytics', 'analytics:read'],
    ['/analytics/costs', 'analytics:read'],
    ['/analytics/evaluation', 'analytics:read'],
    ['/system/users', 'user:read'],
    ['/system/roles', 'role:read'],
    ['/system/permissions', 'permission:read'],
    ['/system/api-keys', 'api_key:read'],
    ['/system/audit', 'audit:read'],
    ['/system/alerts', 'alert:read'],
    ['/system/settings', 'settings:read'],
    ['/', null],
    ['/profile', null],
    ['/settings', null],
    ['/whatever/deep/path', null],
  ]
  let mappingOk = true
  const mappingBad: string[] = []
  for (const [path, expected] of mapping) {
    const got = requiredPermissionFor(path)
    if (got !== expected) {
      mappingOk = false
      mappingBad.push(`${path} → 期望 ${expected}，实际 ${got}`)
    }
  }
  check('39 条路径映射逐项正确（含仅需登录 null）', mappingOk, mappingBad.join(' | ') || undefined)

  // query/hash 剥离与尾斜杠归一
  check('剥离 query：/agents?page=2 → agent:read', requiredPermissionFor('/agents?page=2') === 'agent:read')
  check('剥离 hash：/agents#top → agent:read', requiredPermissionFor('/agents#top') === 'agent:read')
  check('尾斜杠归一：/agents/ → agent:read', requiredPermissionFor('/agents/') === 'agent:read')
  check('根路径 / → null', requiredPermissionFor('/') === null)
  check('通配只匹配一段：/system/users/extra → null', requiredPermissionFor('/system/users/extra') === null)

  // === B. RoutePermissionGate：直达路由判定（PRD §7.4） ===
  const gate = (path: string, perms: string[], opts?: { loading?: boolean; error?: string | null }) =>
    renderGate(path, perms, opts)

  // viewer 直达 /agents → 放行（agent:read）
  const g1 = gate('/agents', VIEWER)
  check('viewer 直达 /agents → 放行', g1.includes('CHILD_PAGE_CONTENT') && !g1.includes('无权限访问该页面'))

  // viewer 直达 /agents/create → 403（通配顺序验证：不能被 /agents/* 吞掉）
  const g2 = gate('/agents/create', VIEWER)
  check('viewer 直达 /agents/create → 403 页', !g2.includes('CHILD_PAGE_CONTENT') && g2.includes('无权限访问该页面，请联系管理员'))

  // viewer 直达 /agents/1/edit → 403（agent:update 缺失）
  const g3 = gate('/agents/1/edit', VIEWER)
  check('viewer 直达 /agents/1/edit → 403 页', !g3.includes('CHILD_PAGE_CONTENT') && g3.includes('403 无权限'))

  // viewer 直达 /agents/1/test → 放行（只读子路由挂 :read）
  const g4 = gate('/agents/1/test', VIEWER)
  check('viewer 直达 /agents/1/test → 放行', g4.includes('CHILD_PAGE_CONTENT'))

  // operator 直达 /system/users → 403（PRD §7.4 验收）
  const g5 = gate('/system/users', OPERATOR)
  check('operator 直达 /system/users → 403 页', !g5.includes('CHILD_PAGE_CONTENT') && g5.includes('无权限访问该页面'))

  // viewer 直达 /system/audit → 403（audit:read 预留编码不在 viewer 集）
  const g6 = gate('/system/audit', VIEWER)
  check('viewer 直达 /system/audit → 403 页', !g6.includes('CHILD_PAGE_CONTENT'))

  // operator 直达 /agents/create、/knowledge/create → 放行
  check('operator 直达 /agents/create → 放行', gate('/agents/create', OPERATOR).includes('CHILD_PAGE_CONTENT'))
  check('operator 直达 /knowledge/create → 放行', gate('/knowledge/create', OPERATOR).includes('CHILD_PAGE_CONTENT'))
  // operator 直达 /models/create → 放行；/prompts/3/edit 放行（update 有）
  check('operator 直达 /models/create → 放行', gate('/models/create', OPERATOR).includes('CHILD_PAGE_CONTENT'))
  check('operator 直达 /prompts/3/edit → 放行', gate('/prompts/3/edit', OPERATOR).includes('CHILD_PAGE_CONTENT'))

  // admin 直达全部 → 放行
  const adminPaths = ['/agents', '/agents/create', '/agents/1/edit', '/models/providers', '/system/users', '/system/roles', '/system/permissions', '/system/api-keys', '/system/audit', '/system/alerts', '/system/settings']
  const adminAllOk = adminPaths.every((p) => gate(p, ADMIN).includes('CHILD_PAGE_CONTENT'))
  check('admin 直达 11 个受控路由 → 全部放行', adminAllOk)

  // 任意角色 / 、/profile、/settings → 放行（仅需登录）
  const loginOnlyOk = ['/', '/profile', '/settings'].every((p) => gate(p, VIEWER).includes('CHILD_PAGE_CONTENT'))
  check('/、/profile、/settings 仅需登录 → viewer 也放行', loginOnlyOk)

  // === C. loading / error 分支（决定 2/3） ===
  const gLoading = gate('/agents', [], { loading: true })
  check('loading → 渲染骨架而非业务页/403', !gLoading.includes('CHILD_PAGE_CONTENT') && !gLoading.includes('无权限访问该页面') && gLoading.includes('animate-pulse'))

  const gError = gate('/agents', [], { error: '网络错误' })
  check('权限加载失败 → 错误提示+重试（不放行、不误报 403）',
    !gError.includes('CHILD_PAGE_CONTENT') && !gError.includes('无权限访问该页面') && gError.includes('权限加载失败') && gError.includes('重试'))

  // === D. Forbidden / 404 组件 ===
  const htmlForbidden = renderToString(
    <MemoryRouter><Forbidden /></MemoryRouter>
  )
  check('Forbidden 含标准文案与返回工作台链接', htmlForbidden.includes('无权限访问该页面，请联系管理员') && htmlForbidden.includes('返回工作台'))

  resetDom()
  return cases
}
