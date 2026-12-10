import { renderToString } from 'react-dom/server'
import { usePermissions, usePermission } from '@/contexts/PermissionContext'
import { PermissionProvider } from '@/contexts/PermissionProvider'
import Authorized from '@/components/Authorized'
import { installDom, resetDom } from '../dom'

export interface Case {
  name: string
  passed: boolean
  detail?: string
}

function wrap(children: React.ReactNode, permissions: string[] = []) {
  return (
    <PermissionProvider value={{ permissions: new Set(permissions), loading: false, error: null, refresh: () => {} }}>
      {children}
    </PermissionProvider>
  )
}

export async function run(): Promise<Case[]> {
  installDom()
  const cases: Case[] = []
  const check = (name: string, passed: boolean, detail?: string) => cases.push({ name, passed, detail })

  // 1) usePermissions / usePermission hook 正确返回 context 值
  function UsePermissionTest() {
    const { permissions: pset, loading, error } = usePermissions()
    const hasRead = usePermission('agent:read')
    const hasDelete = usePermission('agent:delete')
    return (
      <div data-testid="hook">
        <span data-v="perms">{pset.size}</span>
        <span data-v="load">{String(loading)}</span>
        <span data-v="err">{String(error)}</span>
        <span data-v="read">{String(hasRead)}</span>
        <span data-v="del">{String(hasDelete)}</span>
      </div>
    )
  }
  const html1 = renderToString(wrap(<UsePermissionTest />, ['agent:read', 'agent:create']))
  check('usePermissions 返回集合大小=2', html1.includes('data-v="perms">2'), html1)
  check('usePermissions loading=false', html1.includes('data-v="load">false'))
  check('usePermissions error=null', html1.includes('data-v="err">null'))
  check('usePermission("agent:read")=true', html1.includes('data-v="read">true'))
  check('usePermission("agent:delete")=false', html1.includes('data-v="del">false'))

  // 2) Authorized 包装：有权限渲染子节点，无权限返回 null
  const htmlAllow = renderToString(wrap(<Authorized code="agent:read"><span data-id="allow">YES</span></Authorized>, ['agent:read']))
  check('Authorized 有权限 → 渲染 children', htmlAllow.includes('YES'), htmlAllow)
  const htmlDeny = renderToString(wrap(<Authorized code="agent:delete"><span data-id="deny">NO</span></Authorized>, []))
  check('Authorized 无权限 → 不渲染', !htmlDeny.includes('NO'))

  // 4) loading 时 Authorized 也不渲染（宁可不显示，不可先显示后消失，foundation plan 约束）
  const htmlLoading = renderToString(
    <PermissionProvider value={{ permissions: new Set(), loading: true, error: null, refresh: () => {} }}>
      <Authorized code="agent:read"><span data-id="loading">X</span></Authorized>
    </PermissionProvider>
  )
  check('loading=true 时 Authorized 不渲染', !htmlLoading.includes('X'))

  // 5) Authorized 在不同权限下的渲染（不涉及 router 的组件）
  const htmlAuthorizedRead = renderToString(wrap(<Authorized code="agent:read"><span>测试</span></Authorized>, ['agent:read']))
  check('Authorized(agent:read) 有权限 → 渲染', htmlAuthorizedRead.includes('测试'))
  const htmlAuthorizedNoRead = renderToString(wrap(<Authorized code="agent:read"><span>测试</span></Authorized>, []))
  check('Authorized(agent:read) 无权限 → 不渲染', !htmlAuthorizedNoRead.includes('测试'))

  // 6) 超管权限集：权限集为全目录时 usePermission 全部 true
  const adminPerms = [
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
  function AdminHookTest() {
    const read = usePermission('agent:read')
    const create = usePermission('agent:create')
    const del = usePermission('agent:delete')
    const pub = usePermission('agent:publish')
    const sys = usePermission('user:read')
    return (
      <div>
        <span data-v="r">{String(read)}</span>
        <span data-v="c">{String(create)}</span>
        <span data-v="d">{String(del)}</span>
        <span data-v="p">{String(pub)}</span>
        <span data-v="s">{String(sys)}</span>
      </div>
    )
  }
  const htmlAdmin = renderToString(wrap(<AdminHookTest />, adminPerms))
  check('admin 全目录：agent:read=true', htmlAdmin.includes('data-v="r">true'))
  check('admin 全目录：agent:create=true', htmlAdmin.includes('data-v="c">true'))
  check('admin 全目录：agent:delete=true', htmlAdmin.includes('data-v="d">true'))
  check('admin 全目录：agent:publish=true', htmlAdmin.includes('data-v="p">true'))
  check('admin 全目录：user:read=true', htmlAdmin.includes('data-v="s">true'))

  // 7) operator 权限集
  const operatorPerms = [
    'agent:read', 'agent:create', 'agent:update',
    'provider:read', 'provider:create', 'provider:update',
    'model:read', 'model:create', 'model:update',
    'prompt:read', 'prompt:create', 'prompt:update',
    'knowledge:read', 'knowledge:create', 'knowledge:update',
    'tool:read', 'tool:create', 'tool:update',
    'conversation:read', 'analytics:read',
  ]
  function OperatorHookTest() {
    const read = usePermission('agent:read')
    const create = usePermission('agent:create')
    const del = usePermission('agent:delete')
    const pub = usePermission('agent:publish')
    const sys = usePermission('user:read')
    return (
      <div>
        <span data-v="r">{String(read)}</span>
        <span data-v="c">{String(create)}</span>
        <span data-v="d">{String(del)}</span>
        <span data-v="p">{String(pub)}</span>
        <span data-v="s">{String(sys)}</span>
      </div>
    )
  }
  const htmlOperator = renderToString(wrap(<OperatorHookTest />, operatorPerms))
  check('operator：agent:read=true', htmlOperator.includes('data-v="r">true'))
  check('operator：agent:create=true', htmlOperator.includes('data-v="c">true'))
  check('operator：agent:delete=false', htmlOperator.includes('data-v="d">false'))
  check('operator：agent:publish=false', htmlOperator.includes('data-v="p">false'))
  check('operator：user:read=false', htmlOperator.includes('data-v="s">false'))

  // 8) viewer 权限集
  const viewerPerms = [
    'agent:read', 'provider:read', 'model:read', 'prompt:read',
    'knowledge:read', 'tool:read', 'conversation:read', 'analytics:read',
  ]
  function ViewerHookTest() {
    const read = usePermission('agent:read')
    const create = usePermission('agent:create')
    return <div><span data-v="r">{String(read)}</span><span data-v="c">{String(create)}</span></div>
  }
  const htmlViewer = renderToString(wrap(<ViewerHookTest />, viewerPerms))
  check('viewer：agent:read=true', htmlViewer.includes('data-v="r">true'))
  check('viewer：agent:create=false', htmlViewer.includes('data-v="c">false'))

  resetDom()
  return cases
}