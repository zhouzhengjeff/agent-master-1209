import { useLocation } from 'react-router-dom'
import { usePermissions } from '@/contexts/PermissionContext'
import { requiredPermissionFor } from '@/config/routePermissions'
import Forbidden from '@/components/Forbidden'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

interface RoutePermissionGateProps {
  children: React.ReactNode
}

/**
 * 路由权限门：在 PermissionProvider 与 DashboardLayout 之间判定当前路由所需权限。
 * - loading → 全屏骨架（避免先闪现菜单/403 再消失）
 * - error → 权限未知，渲染错误提示 + 重试（不放行、也不误报 403）
 * - 缺权限 → 渲染 403 页（不重定向、不闪跳）
 */
export default function RoutePermissionGate({ children }: RoutePermissionGateProps) {
  const { pathname } = useLocation()
  const { permissions, loading, error, refresh } = usePermissions()
  const required = requiredPermissionFor(pathname)

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col gap-4 bg-gray-50 p-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-full max-w-[600px]" />
        <Skeleton className="h-4 w-full max-w-[400px]" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-gray-50 px-4">
        <div className="text-lg font-semibold text-gray-900">权限加载失败</div>
        <p className="max-w-[40ch] text-center text-sm text-gray-500">{error}</p>
        <Button onClick={refresh}>重试</Button>
      </div>
    )
  }

  if (required && !permissions.has(required)) {
    return <Forbidden />
  }

  return <>{children}</>
}
