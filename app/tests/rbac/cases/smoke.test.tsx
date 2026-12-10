import { renderToString } from 'react-dom/server'
import { requiredPermissionFor, ROUTE_PERMISSIONS } from '@/config/routePermissions'

export interface Case {
  name: string
  passed: boolean
  detail?: string
}

export async function run(): Promise<Case[]> {
  const cases: Case[] = []
  const check = (name: string, passed: boolean, detail?: string) =>
    cases.push({ name, passed, detail })

  // 1) 映射数组规模（menu-guard plan Task 1 逐字 31 条）
  check('routePermissions 规则数为 37', ROUTE_PERMISSIONS.length === 37, `实际 ${ROUTE_PERMISSIONS.length}`)

  // 2) 通配顺序：/agents/create 先于 /agents/*
  check('/agents/create → agent:create（先于 /agents/*）', requiredPermissionFor('/agents/create') === 'agent:create')
  check('/agents/7/edit → agent:update（先于 /agents/*）', requiredPermissionFor('/agents/7/edit') === 'agent:update')
  check('/agents/7 → agent:read（详情）', requiredPermissionFor('/agents/7') === 'agent:read')
  check('/system/users → user:read', requiredPermissionFor('/system/users') === 'user:read')
  check('/unknown → null（仅需登录）', requiredPermissionFor('/unknown') === null)
  check('/?q=1 → null（剥离 query）', requiredPermissionFor('/?q=1') === null)

  // 3) 菜单项判定：operator 权限集下哪些菜单可见
  const operator = new Set([
    'agent:read', 'agent:create', 'agent:update', 'provider:read', 'provider:create', 'provider:update',
    'model:read', 'model:create', 'model:update', 'prompt:read', 'prompt:create', 'prompt:update',
    'knowledge:read', 'knowledge:create', 'knowledge:update', 'tool:read', 'tool:create', 'tool:update',
    'conversation:read', 'analytics:read',
  ])
  const menuPaths = ['/', '/agents', '/models', '/prompts', '/knowledge', '/tools', '/conversations', '/analytics',
    '/system/users', '/system/roles', '/system/permissions', '/system/api-keys', '/system/audit', '/system/alerts', '/system/settings']
  const visible = menuPaths.filter((p) => {
    const c = requiredPermissionFor(p)
    return !c || operator.has(c)
  })
  check('operator 可见菜单 = 8 项（含工作台，无系统管理）', visible.length === 8 && !visible.some((p) => p.startsWith('/system')),
    `实际 ${visible.length}: ${visible.join(' ')}`)

  // 4) SSR 渲染一个含 JSX 的组件（验证 jsx-runtime + 打包管道）
  const { ALL_PERMISSION_CODES } = await import('@/services/permissions-catalog')
  const html = renderToString(<div id="catalog" data-count={String(ALL_PERMISSION_CODES.length)}>{ALL_PERMISSION_CODES[0]}</div>)
  check('SSR JSX 管道可用', html.includes('catalog') && html.includes('agent:read'), html.slice(0, 120))

  return cases
}
