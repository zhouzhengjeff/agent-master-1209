import { createContext, useContext } from 'react'

export interface PermissionContextValue {
  /** 当前用户权限编码集合（登录态下实时聚合，超管为全目录） */
  permissions: Set<string>
  /** 权限是否仍在拉取（PRD 5.6 决策：不落 localStorage，刷新重取） */
  loading: boolean
  /** 拉取失败原因（null 表示正常） */
  error: string | null
  /** 重新拉取权限（错误重试按钮调用） */
  refresh: () => void
}

export const PermissionContext = createContext<PermissionContextValue>({
  permissions: new Set<string>(),
  loading: true,
  error: null,
  refresh: () => {},
})

export function usePermissions(): PermissionContextValue {
  return useContext(PermissionContext)
}

/** 判断当前用户是否拥有某权限编码（超管由后端下发全目录，前端无需特判） */
export function usePermission(code: string): boolean {
  const { permissions } = usePermissions()
  return permissions.has(code)
}
