import type { PageResult } from '../api/system';
import type { User, Role, ApiKey, AuditLog, SystemAlert, SystemSettings } from '../types/system';
import { mockUsers, mockRoles, mockApiKeys, mockAuditLogs, mockSystemAlerts, mockSystemSettings, mockPermissions, type MockPermission } from './data/system';

/** 创建/更新用户时的输入（Mock 模式） */
export interface MockUserInput {
  username?: string;
  email?: string;
  name?: string;
  avatar?: string;
  roleId?: string;
  roleName?: string;
  status?: User['status'];
}

/** 创建/更新角色时的输入（Mock 模式，兼容页面的 code + name 表单） */
export interface MockRoleInput {
  name?: string;
  displayName?: string;
  description?: string;
  permissions?: Role['permissions'];
}

/** 创建 API 密钥时的输入（Mock 模式） */
export interface MockApiKeyInput {
  name?: string;
  permissions?: ApiKey['permissions'];
  rateLimit?: number;
  expiresAt?: string | null;
}

/** 创建/更新权限时的输入（Mock 模式） */
export interface MockPermissionInput {
  code?: string;
  name?: string;
  description?: string;
}

export const mockSystemService = {
  // 用户管理
  async getUsers(params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    role?: string;
    status?: string;
  }): Promise<PageResult<User>> {
    let filtered = [...mockUsers];

    if (params?.search) {
      const search = params.search.toLowerCase();
      filtered = filtered.filter(
        (u) =>
          u.username.toLowerCase().includes(search) ||
          u.name.toLowerCase().includes(search) ||
          u.email.toLowerCase().includes(search)
      );
    }

    if (params?.role) {
      filtered = filtered.filter((u) => u.roleName === params.role || u.roleId === params.role);
    }

    if (params?.status) {
      filtered = filtered.filter((u) => u.status === params.status);
    }

    const page = params?.page || 1;
    const page_size = params?.pageSize || 10;
    const start = (page - 1) * page_size;

    return { items: filtered.slice(start, start + page_size), total: filtered.length, page, page_size };
  },

  async getUser(id: string): Promise<User> {
    const user = mockUsers.find((u) => u.id === id);
    if (!user) throw new Error('用户不存在');
    return user;
  },

  async createUser(data: MockUserInput): Promise<User> {
    const newUser: User = {
      id: `user-${Date.now()}`,
      username: data.username || '',
      email: data.email || '',
      name: data.name || '',
      avatar: data.avatar || '',
      roleId: data.roleId || '',
      roleName: data.roleName || '',
      status: data.status || 'active',
      lastLoginAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    return newUser;
  },

  async updateUser(id: string, data: MockUserInput): Promise<User> {
    const user = await this.getUser(id);
    return { ...user, ...data };
  },

  async deleteUser(id: string): Promise<void> {
    void id // Mock 模式为内存演示数据，删除仅模拟耗时
    await new Promise((resolve) => setTimeout(resolve, 500));
  },

  // 角色管理
  async getRoles(): Promise<Role[]> {
    return mockRoles;
  },

  async getRolesPaged(params?: { page?: number; pageSize?: number; keyword?: string }): Promise<PageResult<Role>> {
    let filtered = [...mockRoles];
    if (params?.keyword) {
      const kw = params.keyword.toLowerCase();
      filtered = filtered.filter(r =>
        r.name.toLowerCase().includes(kw) ||
        r.displayName?.toLowerCase().includes(kw) ||
        r.description?.toLowerCase().includes(kw)
      );
    }
    const page = params?.page || 1;
    const page_size = params?.pageSize || 10;
    const start = (page - 1) * page_size;
    return { items: filtered.slice(start, start + page_size), total: filtered.length, page, page_size };
  },

  async getRole(id: string): Promise<Role> {
    const role = mockRoles.find((r) => r.id === id);
    if (!role) throw new Error('角色不存在');
    return role;
  },

  async createRole(data: MockRoleInput): Promise<Role> {
    const newRole: Role = {
      id: `role-${Date.now()}`,
      name: data.name || '',
      displayName: data.displayName || data.name || '',
      description: data.description || '',
      permissions: data.permissions || [],
      userCount: 0,
      isSystem: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    return newRole;
  },

  async updateRole(id: string, data: MockRoleInput): Promise<Role> {
    const role = await this.getRole(id);
    return { ...role, ...data, updatedAt: new Date().toISOString() };
  },

  async deleteRole(id: string): Promise<void> {
    void id // Mock 模式为内存演示数据，删除仅模拟耗时
    await new Promise((resolve) => setTimeout(resolve, 500));
  },

  // API密钥管理
  async getApiKeys(params?: {
    page?: number;
    pageSize?: number;
    status?: string;
  }): Promise<PageResult<ApiKey>> {
    let filtered = [...mockApiKeys];

    if (params?.status) {
      filtered = filtered.filter((k) => k.status === params.status);
    }

    const page = params?.page || 1;
    const page_size = params?.pageSize || 10;
    const start = (page - 1) * page_size;

    return { items: filtered.slice(start, start + page_size), total: filtered.length, page, page_size };
  },

  async createApiKey(data: MockApiKeyInput): Promise<ApiKey> {
    const newKey: ApiKey = {
      id: `key-${Date.now()}`,
      name: data.name || '',
      key: `sk-${Math.random().toString(36).substring(2, 15)}`,
      status: 'active',
      permissions: data.permissions || 'readonly',
      rateLimit: data.rateLimit || 100,
      usageCount: 0,
      lastUsedAt: '',
      expiresAt: data.expiresAt ?? null,
      createdAt: new Date().toISOString(),
      createdBy: 'current-user',
    };
    return newKey;
  },

  async deleteApiKey(id: string): Promise<void> {
    void id // Mock 模式为内存演示数据，删除仅模拟耗时
    await new Promise((resolve) => setTimeout(resolve, 500));
  },

  // 审计日志
  async getAuditLogs(params?: {
    page?: number;
    pageSize?: number;
    userId?: string;
    action?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<PageResult<AuditLog>> {
    let filtered = [...mockAuditLogs];

    if (params?.userId) {
      filtered = filtered.filter((l) => l.userId === params.userId);
    }

    if (params?.action) {
      filtered = filtered.filter((l) => l.action.includes(params.action!));
    }

    const page = params?.page || 1;
    const page_size = params?.pageSize || 10;
    const start = (page - 1) * page_size;

    return { items: filtered.slice(start, start + page_size), total: filtered.length, page, page_size };
  },

  // 系统告警
  async getSystemAlerts(params?: {
    status?: string;
    severity?: string;
  }): Promise<SystemAlert[]> {
    let filtered = [...mockSystemAlerts];

    if (params?.status) {
      filtered = filtered.filter((a) => a.status === params.status);
    }

    if (params?.severity) {
      filtered = filtered.filter((a) => a.severity === params.severity);
    }

    return filtered;
  },

  async acknowledgeAlert(id: string): Promise<void> {
    void id // Mock 模式不落库，仅模拟耗时
    await new Promise((resolve) => setTimeout(resolve, 500));
  },

  async resolveAlert(id: string): Promise<void> {
    void id // Mock 模式不落库，仅模拟耗时
    await new Promise((resolve) => setTimeout(resolve, 500));
  },

  // 系统设置
  async getSettings(): Promise<SystemSettings> {
    return mockSystemSettings;
  },

  async updateSettings(data: Partial<SystemSettings>): Promise<SystemSettings> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return { ...mockSystemSettings, ...data };
  },

  // 权限管理
  async getPermissions(): Promise<MockPermission[]> {
    return mockPermissions;
  },

  async getPermissionsPaged(params?: { page?: number; pageSize?: number; keyword?: string }): Promise<PageResult<MockPermission>> {
    let filtered = [...mockPermissions];
    if (params?.keyword) {
      const kw = params.keyword.toLowerCase();
      filtered = filtered.filter(p =>
        p.code.toLowerCase().includes(kw) || p.name.toLowerCase().includes(kw)
      );
    }
    const page = params?.page || 1;
    const page_size = params?.pageSize || 10;
    const start = (page - 1) * page_size;
    return { items: filtered.slice(start, start + page_size), total: filtered.length, page, page_size };
  },

  async createPermission(data: MockPermissionInput): Promise<MockPermission> {
    await new Promise(r => setTimeout(r, 300));
    return { id: mockPermissions.length + 1, code: data.code || '', name: data.name || '', description: data.description ?? null };
  },

  async updatePermission(id: string, data: MockPermissionInput): Promise<MockPermission> {
    await new Promise(r => setTimeout(r, 300));
    const perm = mockPermissions.find(p => String(p.id) === id);
    if (!perm) throw new Error('权限不存在');
    return { ...perm, ...data, description: data.description ?? perm.description };
  },

  async deletePermission(id: string): Promise<void> {
    void id // Mock 模式不落库，仅模拟耗时
    await new Promise(r => setTimeout(r, 300));
  },
};
