"""
权限目录常量 —— 后端唯一来源
权威来源：docs/prd/PROJECT_SPEC_V2.md §5.3（业务 28 条在前、系统 23 条在后，保持 PRD 行序）
下发排序以此为准
"""

# 业务模块（28 条）
PERMISSION_CATALOG = [
    # Agent 模块 (5)
    ("agent:read", "Agent查看", "Agent 列表/详情/版本查看"),
    ("agent:create", "Agent创建", "新建 Agent"),
    ("agent:update", "Agent编辑", "编辑 Agent 配置"),
    ("agent:delete", "Agent删除", "删除 Agent"),
    ("agent:publish", "Agent发布/回滚", "发布、下线、版本回滚"),

    # Provider 模块 (4)
    ("provider:read", "供应商查看", "模型供应商列表/详情"),
    ("provider:create", "供应商创建", "新增供应商"),
    ("provider:update", "供应商编辑", "编辑供应商、连接测试"),
    ("provider:delete", "供应商删除", "删除供应商"),

    # Model 模块 (4)
    ("model:read", "模型查看", "模型列表/详情"),
    ("model:create", "模型创建", "添加模型"),
    ("model:update", "模型编辑", "编辑模型配置、设为默认"),
    ("model:delete", "模型删除", "删除模型"),

    # Prompt 模块 (5)
    ("prompt:read", "Prompt查看", "Prompt 列表/详情/版本"),
    ("prompt:create", "Prompt创建", "新建 Prompt"),
    ("prompt:update", "Prompt编辑", "编辑 Prompt"),
    ("prompt:delete", "Prompt删除", "删除 Prompt"),
    ("prompt:publish", "Prompt发布/回滚", "发布、版本回滚"),

    # Knowledge 模块 (4)
    ("knowledge:read", "知识库查看", "知识库/文档/分段查看、检索测试"),
    ("knowledge:create", "知识库创建", "新建知识库"),
    ("knowledge:update", "知识库编辑", "编辑配置、文档上传/重试/重新索引"),
    ("knowledge:delete", "知识库删除", "删除知识库/文档"),

    # Tool 模块 (4)
    ("tool:read", "工具查看", "工具列表/详情、工具测试"),
    ("tool:create", "工具创建", "注册工具"),
    ("tool:update", "工具编辑", "编辑工具、启用/禁用"),
    ("tool:delete", "工具删除", "删除工具"),

    # Conversation 模块 (1)
    ("conversation:read", "对话日志查看", "对话列表/详情/标注查看"),

    # Analytics 模块 (1)
    ("analytics:read", "数据统计查看", "用量/费用/评估报表"),

    # 系统模块（23 条）
    # User 模块 (5)
    ("user:read", "用户查看", "用户列表/详情"),
    ("user:create", "用户创建", "新建用户"),
    ("user:update", "用户编辑", "编辑用户（现状无\"重置密码\"接口与按钮，本期不新增）"),
    ("user:delete", "用户删除", "删除用户"),
    ("user:assign_roles", "分配角色", "给用户分配角色"),

    # Role 模块 (5)
    ("role:read", "角色查看", "角色列表/详情"),
    ("role:create", "角色创建", "新建角色"),
    ("role:update", "角色编辑", "编辑角色"),
    ("role:delete", "角色删除", "删除角色"),
    ("role:assign_permissions", "分配权限", "给角色分配权限"),

    # Permission 模块 (4)
    ("permission:read", "权限查看", "权限列表"),
    ("permission:create", "权限创建", "新建权限"),
    ("permission:update", "权限编辑", "编辑权限（编码不可改）"),
    ("permission:delete", "权限删除", "删除权限"),

    # API Key 模块 (4) - 后端未实现，编码预留
    ("api_key:read", "API密钥查看", "密钥列表（后端未实现，编码预留）"),
    ("api_key:create", "API密钥创建", "同上"),
    ("api_key:update", "API密钥编辑", "同上"),
    ("api_key:delete", "API密钥删除", "同上"),

    # Audit 模块 (1) - 后端未实现，编码预留
    ("audit:read", "审计日志查看", "审计日志（后端未实现，编码预留）"),

    # Alert 模块 (2) - 后端未实现，编码预留
    ("alert:read", "告警查看", "告警规则列表（后端未实现，编码预留）"),
    ("alert:manage", "告警管理", "新建/编辑/删除告警规则（编码预留）"),

    # Settings 模块 (2) - 后端未实现，编码预留
    ("settings:read", "系统配置查看", "系统配置（编码预留）"),
    ("settings:update", "系统配置编辑", "系统配置（编码预留）"),
]

# 仅编码列表，供快速判断与下发排序
ALL_PERMISSION_CODES = [c for c, _, _ in PERMISSION_CATALOG]