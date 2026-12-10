import { Link } from 'react-router-dom'
import { ShieldX } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * 403 无权限页面（独立可复用组件，由 RoutePermissionGate 渲染为居中独立页）。
 * 不重定向、不闪跳（PRD §5.9）。
 */
export default function Forbidden() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-gray-50 px-4">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
        <ShieldX className="h-8 w-8 text-red-500" />
      </div>
      <div className="text-center">
        <div className="text-lg font-semibold text-gray-900">403 无权限</div>
        <p className="mt-1 max-w-[40ch] text-sm text-gray-500">
          无权限访问该页面，请联系管理员
        </p>
      </div>
      <Button asChild>
        <Link to="/">返回工作台</Link>
      </Button>
    </div>
  )
}
