# 03 — 系统管理 / 角色管理(含分配权限弹窗)

> PRD 锚点:§5.4 内置角色、§5.8(role:assign_permissions)、§5.3 权限目录
> Mode: Generate from Text · Device: Desktop

---

Admin console page for defining roles and wiring permissions, inside the same persistent dashboard shell, with an open modal dialog demonstrating the permission-assignment flow.

**PLATFORM:** Web, desktop-first, sidebar + content two-pane layout

**PAGE STRUCTURE:**
1. **Side navigation & header:** Identical dashboard shell as the user-management screen, with 角色管理 in the active state and breadcrumb 首页 > 系统管理 > 角色管理.
2. **Page heading:** Title 角色管理 with subtitle covering built-in and custom roles.
3. **Toolbar row:** Search input for role name/code on the left; primary button "新建角色" on the right.
4. **Data table card:** Columns — 角色编码 (monospace chip), 名称, 描述, 成员数, 权限数, 内置 (pill badge), 更新时间, 操作. Row actions: 编辑 / 分配权限 / 删除; the built-in admin row shows its 删除 link muted/disabled with a tooltip treatment. Three seed rows: admin (51 permissions), operator (20), viewer (8).
5. **Open modal dialog with dimmed overlay:** Title "分配权限 — 运营人员(operator)" with close icon. Body organized as collapsible module sections, each a checkbox grid of permission items: 业务模块 sections for Agent (read/create/update/delete/publish — first three checked, last two unchecked), 模型供应商, 模型, Prompt (publish unchecked), 知识库, 工具 (delete unchecked), 对话日志 (read checked), 数据统计 (read checked); a 系统模块 section with every checkbox unchecked and a section note that the role holds none. Each checkbox row shows the permission code chip and its Chinese name. Footer with ghost 取消 and primary 保存 buttons.
6. **Prototype annotation strip:** Note band stating the assign-permissions action maps to role:assign_permissions and that the checked state mirrors the operator role definition in the PRD seed data.

**INTERACTIONS:** Modal entry with smooth fade + slight slide-up; checkboxes toggle instantly; module section headers show a "selected/total" counter.

**DESIGN INTENT:** Progressive disclosure, trustworthy, dense but breathable; flat modal with high-offset soft shadow.
