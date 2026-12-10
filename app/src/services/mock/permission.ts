import { tokenStorage } from '../api/client'
import {
  ALL_PERMISSION_CODES,
  ROLE_PERMISSION_SETS,
  type BuiltinRoleCode,
} from '../permissions-catalog'

/**
 * Mock 权限服务。
 * 计划契约（frontend-permission-foundation-plan Task 2）：返回全部 51 条目录，保持 Mock 模式"全部可见"。
 * 扩展（本期 mock 测试所需）：按 mock 登录账号模拟内置角色权限集——
 *   admin → 51 条；operator → 20 条；viewer → 8 条；其余账号 → 全目录（保持开发体验）。
 * 与 seed-data-plan 演示账号（admin/operator/viewer）一致。
 */
function resolveMockRole(): BuiltinRoleCode | null {
  const raw = localStorage.getItem('user')
  if (!raw) return null
  try {
    const user = JSON.parse(raw) as { username?: string }
    const username = (user.username ?? '').toLowerCase()
    if (username === 'admin') return 'admin'
    if (username === 'operator') return 'operator'
    if (username === 'viewer') return 'viewer'
    return null
  } catch {
    return null
  }
}

export const mockPermissionService = {
  async getMyPermissions(): Promise<{ permissions: string[] }> {
    await new Promise((r) => setTimeout(r, 200))
    if (!tokenStorage.get()) {
      // 与真实后端一致：未登录时权限接口不可用（业务码 401 语义）
      throw new Error('未登录或 token 已过期')
    }
    const role = resolveMockRole()
    return { permissions: role ? [...ROLE_PERMISSION_SETS[role]] : [...ALL_PERMISSION_CODES] }
  },
}
