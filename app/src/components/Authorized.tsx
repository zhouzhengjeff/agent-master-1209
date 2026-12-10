import { usePermission } from '@/contexts/PermissionContext'

interface AuthorizedProps {
  /** 所需权限编码（∈ 51 条权限目录） */
  code: string
  children: React.ReactNode
}

/**
 * 按钮级权限包装：所需权限缺失 → 不渲染（非置灰）。
 * loading 期间 permission 集合为空 → 同样不渲染（宁可不显示，不可先显示后消失）。
 */
export default function Authorized({ code, children }: AuthorizedProps) {
  const allowed = usePermission(code)
  return allowed ? <>{children}</> : null
}
