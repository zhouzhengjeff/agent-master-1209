import { apiClient } from './client'

export interface PermissionsPayload {
  permissions: string[]
}

export const apiPermissionService = {
  /** GET /api/v1/users/me/permissions → 当前用户权限编码扁平列表（超管=全目录） */
  async getMyPermissions(): Promise<PermissionsPayload> {
    return apiClient.get<PermissionsPayload>('/users/me/permissions')
  },
}
