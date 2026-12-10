/**
 * 路由 → 权限编码映射（单一来源：菜单过滤与 RoutePermissionGate 共用）。
 * 规则（PRD §5.9 / frontend-menu-guard-plan Task 1）：
 * - create 路由挂 `模块:create`，edit 路由挂 `模块:update`；
 * - 列表/详情/test/monitor/versions/segments 等只读子路由一律挂 `模块:read`；
 * - 数组必须有序：具体模式在前，通配在后，先匹配者生效；
 * - `*` 恰好匹配一段（App.tsx 无多段通配路由，因此三段只读路由如
 *   `/agents/:id/test` 需显式列出带固定尾段的规则，置于单段通配之前）；
 * - 无通配须全等；未命中 → null（仅需登录）。
 */

export interface RoutePermissionRule {
  pattern: string
  code: string
}

export const ROUTE_PERMISSIONS: RoutePermissionRule[] = [
  { pattern: '/agents/create', code: 'agent:create' },
  { pattern: '/agents/*/edit', code: 'agent:update' },
  { pattern: '/agents/*/test', code: 'agent:read' },
  { pattern: '/agents/*/versions', code: 'agent:read' },
  { pattern: '/agents/*/monitor', code: 'agent:read' },
  { pattern: '/agents', code: 'agent:read' },
  { pattern: '/agents/*', code: 'agent:read' }, // 详情

  { pattern: '/models/create', code: 'model:create' },
  { pattern: '/models/*/edit', code: 'model:update' },
  { pattern: '/models/*/test', code: 'model:read' },
  { pattern: '/models/providers', code: 'provider:read' },
  { pattern: '/models', code: 'model:read' },
  { pattern: '/models/*', code: 'model:read' },

  { pattern: '/prompts/create', code: 'prompt:create' },
  { pattern: '/prompts/*/edit', code: 'prompt:update' }, // PRD 编辑复用页实际路径
  { pattern: '/prompts/*/versions', code: 'prompt:read' },
  { pattern: '/prompts', code: 'prompt:read' },

  { pattern: '/knowledge/create', code: 'knowledge:create' },
  { pattern: '/knowledge/*/documents', code: 'knowledge:read' },
  { pattern: '/knowledge/*/segments', code: 'knowledge:read' },
  { pattern: '/knowledge/*/test', code: 'knowledge:read' },
  { pattern: '/knowledge', code: 'knowledge:read' },
  { pattern: '/knowledge/*', code: 'knowledge:read' }, // 详情

  { pattern: '/tools/create', code: 'tool:create' },
  { pattern: '/tools', code: 'tool:read' },
  { pattern: '/tools/*', code: 'tool:read' },

  { pattern: '/conversations', code: 'conversation:read' },
  { pattern: '/conversations/*', code: 'conversation:read' },

  { pattern: '/analytics', code: 'analytics:read' },
  { pattern: '/analytics/*', code: 'analytics:read' },

  { pattern: '/system/users', code: 'user:read' },
  { pattern: '/system/roles', code: 'role:read' },
  { pattern: '/system/permissions', code: 'permission:read' },
  { pattern: '/system/api-keys', code: 'api_key:read' },
  { pattern: '/system/audit', code: 'audit:read' },
  { pattern: '/system/alerts', code: 'alert:read' },
  { pattern: '/system/settings', code: 'settings:read' },
]

function matchSegments(patternSegments: string[], pathSegments: string[]): boolean {
  if (patternSegments.length !== pathSegments.length) return false
  return patternSegments.every((seg, i) => seg === '*' || seg === pathSegments[i])
}

/**
 * 返回该路由所需权限编码；null = 仅需登录（`/`、`/profile`、`/settings` 等）。
 */
export function requiredPermissionFor(pathname: string): string | null {
  // 剥离 query/hash，并归一化结尾多余的 '/'（'/' 除外）
  const clean = pathname.split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  const pathSegments = clean.split('/').filter(Boolean)
  for (const rule of ROUTE_PERMISSIONS) {
    const patternSegments = rule.pattern.split('/').filter(Boolean)
    if (matchSegments(patternSegments, pathSegments)) {
      return rule.code
    }
  }
  return null
}
