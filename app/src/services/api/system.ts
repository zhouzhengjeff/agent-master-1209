import { apiClient } from './client'
import type { ApiKey, AuditLog, SystemAlert, SystemSettings } from '../types/system'

// ---- 后端真实类型 ----
export interface BackendUser {
  id: number
  username: string
  email: string
  is_active: boolean
}

export interface BackendUserWithRoles extends BackendUser {
  roles: BackendRole[]
}

export interface BackendRole {
  id: number
  code: string
  name: string
  description: string | null
  permissions: BackendPermission[]
}

export interface BackendPermission {
  id: number
  code: string
  name: string
  description: string | null
}

export interface PageResult<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export const apiSystemService = {
  // ---- 用户 ----
  async getUsers(params?: { page?: number; page_size?: number; keyword?: string }): Promise<PageResult<BackendUser>> {
    return apiClient.get('/users/search', { params: params as Record<string, unknown> })
  },

  async getUser(id: number): Promise<BackendUserWithRoles> {
    return apiClient.get(`/users/${id}`)
  },

  async createUser(data: { username: string; email: string; password: string }): Promise<BackendUser> {
    return apiClient.post('/users', data)
  },

  async deleteUser(id: number): Promise<void> {
    return apiClient.delete(`/users/${id}`)
  },

  async assignUserRoles(userId: number, roleIds: number[]): Promise<BackendUserWithRoles> {
    return apiClient.put(`/users/${userId}/roles`, { role_ids: roleIds })
  },

  async getCurrentUser(): Promise<BackendUser> {
    return apiClient.get('/users/me')
  },

  // ---- 角色 ----
  async getRoles(): Promise<BackendRole[]> {
    return apiClient.get('/roles/')
  },

  async searchRoles(params?: { page?: number; page_size?: number; keyword?: string }): Promise<PageResult<BackendRole>> {
    return apiClient.get('/roles/search', { params: params as Record<string, unknown> })
  },

  async getRole(id: number): Promise<BackendRole> {
    return apiClient.get(`/roles/${id}`)
  },

  async createRole(data: { code: string; name: string; description?: string }): Promise<BackendRole> {
    return apiClient.post('/roles', data)
  },

  async updateRole(id: number, data: { name?: string; description?: string }): Promise<BackendRole> {
    return apiClient.put(`/roles/${id}`, data)
  },

  async deleteRole(id: number): Promise<void> {
    return apiClient.delete(`/roles/${id}`)
  },

  async assignRolePermissions(roleId: number, permissionIds: number[]): Promise<BackendRole> {
    return apiClient.put(`/roles/${roleId}/permissions`, { permission_ids: permissionIds })
  },

  // ---- 权限 ----
  async getPermissions(): Promise<BackendPermission[]> {
    return apiClient.get('/permissions/')
  },

  async searchPermissions(params?: { page?: number; page_size?: number; keyword?: string }): Promise<PageResult<BackendPermission>> {
    return apiClient.get('/permissions/search', { params: params as Record<string, unknown> })
  },

  async createPermission(data: { code: string; name: string; description?: string }): Promise<BackendPermission> {
    return apiClient.post('/permissions', data)
  },

  async updatePermission(id: number, data: { name?: string; description?: string }): Promise<BackendPermission> {
    return apiClient.put(`/permissions/${id}`, data)
  },

  async deletePermission(id: number): Promise<void> {
    return apiClient.delete(`/permissions/${id}`)
  },

  // 以下系统管理接口尚未由后端模块提供，保留与 Mock 服务一致的方法契约（参数签名对齐）。
  async getApiKeys(params?: { page?: number; pageSize?: number; status?: string }): Promise<PageResult<ApiKey>> {
    throw new Error(`后端未实现 API Key 管理 (params=${JSON.stringify(params ?? {})})`)
  },

  async deleteApiKey(id: string): Promise<void> {
    throw new Error(`后端未实现 API Key 删除 (id=${id})`)
  },

  async getAuditLogs(params?: { page?: number; pageSize?: number; userId?: string; action?: string; startDate?: string; endDate?: string }): Promise<PageResult<AuditLog>> {
    throw new Error(`后端未实现审计日志 (params=${JSON.stringify(params ?? {})})`)
  },

  async getSystemAlerts(params?: { status?: string; severity?: string }): Promise<SystemAlert[]> {
    throw new Error(`后端未实现系统告警 (params=${JSON.stringify(params ?? {})})`)
  },

  async acknowledgeAlert(id: string): Promise<void> {
    throw new Error(`后端未实现系统告警确认 (id=${id})`)
  },

  async resolveAlert(id: string): Promise<void> {
    throw new Error(`后端未实现系统告警解决 (id=${id})`)
  },

  async getSettings(): Promise<SystemSettings> {
    throw new Error('后端未实现系统设置')
  },

  async updateSettings(data: Partial<SystemSettings>): Promise<SystemSettings> {
    throw new Error(`后端未实现系统设置保存 (data=${JSON.stringify(data)})`)
  },
}
