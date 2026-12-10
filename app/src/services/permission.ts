import { USE_MOCK } from './config'
import { mockPermissionService } from './mock/permission'
import { apiPermissionService } from './api/permission'

export const permissionService = USE_MOCK ? mockPermissionService : apiPermissionService

export type { PermissionsPayload } from './api/permission'
