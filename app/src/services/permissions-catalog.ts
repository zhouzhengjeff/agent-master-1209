/**
 * 权限目录（前端权威镜像，51 条）
 *
 * 权威来源：docs/prd/PROJECT_SPEC_V2.md §5.3
 * 必须与后端 src/core/permissions_catalog.py 逐条一致（同序、同 code、同 name）。
 * 约定：`模块:操作`（小写），禁止通配符；模块归属从前缀解析。
 */

export interface PermissionDef {
  code: string
  name: string
  description: string
}

/** 内置角色权限集（docs/design/plans/overview-plan.md §2 / seed-data-plan.md） */
export type BuiltinRoleCode = 'admin' | 'operator' | 'viewer'

const BUSINESS_MODULES = ['agent', 'provider', 'model', 'prompt', 'knowledge', 'tool'] as const

export const PERMISSION_CATALOG: PermissionDef[] = [
  // ---- 业务模块（28 条）----
  { code: 'agent:read', name: 'Agent查看', description: 'Agent 列表/详情/版本查看' },
  { code: 'agent:create', name: 'Agent创建', description: '新建 Agent' },
  { code: 'agent:update', name: 'Agent编辑', description: '编辑 Agent 配置' },
  { code: 'agent:delete', name: 'Agent删除', description: '删除 Agent' },
  { code: 'agent:publish', name: 'Agent发布/回滚', description: '发布、下线、版本回滚' },
  { code: 'provider:read', name: '供应商查看', description: '模型供应商列表/详情' },
  { code: 'provider:create', name: '供应商创建', description: '新增供应商' },
  { code: 'provider:update', name: '供应商编辑', description: '编辑供应商、连接测试' },
  { code: 'provider:delete', name: '供应商删除', description: '删除供应商' },
  { code: 'model:read', name: '模型查看', description: '模型列表/详情' },
  { code: 'model:create', name: '模型创建', description: '添加模型' },
  { code: 'model:update', name: '模型编辑', description: '编辑模型配置、设为默认' },
  { code: 'model:delete', name: '模型删除', description: '删除模型' },
  { code: 'prompt:read', name: 'Prompt查看', description: 'Prompt 列表/详情/版本' },
  { code: 'prompt:create', name: 'Prompt创建', description: '新建 Prompt' },
  { code: 'prompt:update', name: 'Prompt编辑', description: '编辑 Prompt' },
  { code: 'prompt:delete', name: 'Prompt删除', description: '删除 Prompt' },
  { code: 'prompt:publish', name: 'Prompt发布/回滚', description: '发布、版本回滚' },
  { code: 'knowledge:read', name: '知识库查看', description: '知识库/文档/分段查看、检索测试' },
  { code: 'knowledge:create', name: '知识库创建', description: '新建知识库' },
  { code: 'knowledge:update', name: '知识库编辑', description: '编辑配置、文档上传/重试/重新索引' },
  { code: 'knowledge:delete', name: '知识库删除', description: '删除知识库/文档' },
  { code: 'tool:read', name: '工具查看', description: '工具列表/详情、工具测试' },
  { code: 'tool:create', name: '工具创建', description: '注册工具' },
  { code: 'tool:update', name: '工具编辑', description: '编辑工具、启用/禁用' },
  { code: 'tool:delete', name: '工具删除', description: '删除工具' },
  { code: 'conversation:read', name: '对话日志查看', description: '对话列表/详情/标注查看' },
  { code: 'analytics:read', name: '数据统计查看', description: '用量/费用/评估报表' },

  // ---- 系统模块（23 条）----
  { code: 'user:read', name: '用户查看', description: '用户列表/详情' },
  { code: 'user:create', name: '用户创建', description: '新建用户' },
  { code: 'user:update', name: '用户编辑', description: '编辑用户（现状无"重置密码"接口与按钮，本期不新增）' },
  { code: 'user:delete', name: '用户删除', description: '删除用户' },
  { code: 'user:assign_roles', name: '分配角色', description: '给用户分配角色' },
  { code: 'role:read', name: '角色查看', description: '角色列表/详情' },
  { code: 'role:create', name: '角色创建', description: '新建角色' },
  { code: 'role:update', name: '角色编辑', description: '编辑角色' },
  { code: 'role:delete', name: '角色删除', description: '删除角色' },
  { code: 'role:assign_permissions', name: '分配权限', description: '给角色分配权限' },
  { code: 'permission:read', name: '权限查看', description: '权限列表' },
  { code: 'permission:create', name: '权限创建', description: '新建权限' },
  { code: 'permission:update', name: '权限编辑', description: '编辑权限（编码不可改）' },
  { code: 'permission:delete', name: '权限删除', description: '删除权限' },
  { code: 'api_key:read', name: 'API密钥查看', description: '密钥列表（后端未实现，编码预留）' },
  { code: 'api_key:create', name: 'API密钥创建', description: '同上' },
  { code: 'api_key:update', name: 'API密钥编辑', description: '同上' },
  { code: 'api_key:delete', name: 'API密钥删除', description: '同上' },
  { code: 'audit:read', name: '审计日志查看', description: '审计日志（后端未实现，编码预留）' },
  { code: 'alert:read', name: '告警查看', description: '告警规则列表（后端未实现，编码预留）' },
  { code: 'alert:manage', name: '告警管理', description: '新建/编辑/删除告警规则（编码预留）' },
  { code: 'settings:read', name: '系统配置查看', description: '系统配置（编码预留）' },
  { code: 'settings:update', name: '系统配置编辑', description: '系统配置（编码预留）' },
]

export const ALL_PERMISSION_CODES: string[] = PERMISSION_CATALOG.map((d) => d.code)

/** operator：6 业务模块 read/create/update（18）+ conversation:read + analytics:read = 20 条 */
export const OPERATOR_PERMISSION_CODES: string[] = [
  ...BUSINESS_MODULES.flatMap((m) => [`${m}:read`, `${m}:create`, `${m}:update`]),
  'conversation:read',
  'analytics:read',
]

/** viewer：业务 8 条 :read */
export const VIEWER_PERMISSION_CODES: string[] = [
  ...BUSINESS_MODULES.map((m) => `${m}:read`),
  'conversation:read',
  'analytics:read',
]

export const ROLE_PERMISSION_SETS: Record<BuiltinRoleCode, string[]> = {
  admin: ALL_PERMISSION_CODES,
  operator: OPERATOR_PERMISSION_CODES,
  viewer: VIEWER_PERMISSION_CODES,
}
