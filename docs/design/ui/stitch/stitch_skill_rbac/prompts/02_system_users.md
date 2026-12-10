# 02 — 系统管理 / 用户管理

> PRD 锚点:§5.7 菜单过滤、§5.8 按钮挂接(user:create/update/assign_roles/delete)、§5.3 系统模块权限
> Mode: Generate from Text · Device: Desktop

---

Admin console page for managing platform user accounts, roles assignment, and account status, inside a persistent dashboard shell.

**PLATFORM:** Web, desktop-first, sidebar + content two-pane layout

**PAGE STRUCTURE:**
1. **Collapsible side navigation (left, fixed):** Product logo header; main nav list — 工作台, Agent管理, 模型管理, Prompt管理, 知识库, 工具管理, 对话日志, 数据统计; a grouped section titled 系统管理 containing sub-links 用户管理 (active state), 角色管理, 权限管理, API密钥, 审计日志, 告警规则, 系统配置; footer area with current-user avatar, name and role label.
2. **Sticky header bar:** Breadcrumb trail 首页 > 系统管理 > 用户管理 using chevron separators.
3. **Page heading:** Title 用户管理 plus one-line subtitle describing account, status and role-assignment management.
4. **Toolbar row:** Search input with placeholder by username/email on the left; primary button "新建用户" on the right.
5. **Data table card:** Fixed column set — 用户名/昵称, 邮箱, 角色 (pill badges, multiple allowed, plus a distinct 超级管理员 badge), 状态 (启用/禁用 pill badges), 最近登录, 创建时间, 操作. Row actions as text links: 编辑 / 分配角色 / 删除, where 删除 renders as danger-colored text without background to reduce mis-clicks. Six representative rows including a disabled account and an account without roles. Pagination footer with total count and page buttons.
6. **Prototype annotation strip:** A dashed-outline note band under the table stating the button-to-permission mapping (新建→user:create, 编辑→user:update, 分配角色→user:assign_roles, 删除→user:delete) for review purposes.

**INTERACTIONS:** Row hover highlight; search debounced on typing; delete triggers a confirmation dialog with a red confirm button.

**DESIGN INTENT:** Structured, organized, hierarchical; subtle shadows, high legibility, business-like density.
