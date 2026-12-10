import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { permissionService } from '@/services/permission'
import { PermissionContext, type PermissionContextValue } from './PermissionContext'

/**
 * 权限 Provider：挂载时拉取一次权限（登录态由外层 AuthGuard 保证），
 * 存 React Context（不落 localStorage，避免陈旧权限）；刷新重取；登出随卸载销毁。
 * 可选 `value`：仅供测试注入固定权限集，跳过真实拉取。
 */
export function PermissionProvider({
  children,
  value: injected,
}: {
  children: ReactNode
  value?: PermissionContextValue
}) {
  const [permissions, setPermissions] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await permissionService.getMyPermissions()
      setPermissions(new Set(data.permissions))
    } catch (e) {
      setError(e instanceof Error ? e.message : '权限加载失败')
      setPermissions(new Set())
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const computed = useMemo<PermissionContextValue>(
    () => ({ permissions, loading, error, refresh: () => void load() }),
    [permissions, loading, error, load],
  )

  return (
    <PermissionContext.Provider value={injected ?? computed}>
      {children}
    </PermissionContext.Provider>
  )
}

export default PermissionProvider
