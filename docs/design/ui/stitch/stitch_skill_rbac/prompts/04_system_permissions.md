# 04 — 系统管理 / 权限管理(51 条权限目录)

> PRD 锚点:§5.3 权限目录(权威清单 51 条)、§5.8(permission:create/update/delete)
> Mode: Generate from Text · Device: Desktop

---

Admin console page presenting the platform's authoritative permission catalog, grouped by module, inside the persistent dashboard shell.

**PLATFORM:** Web, desktop-first, sidebar + content two-pane layout

**PAGE STRUCTURE:**
1. **Side navigation & header:** Same dashboard shell, 权限管理 active, breadcrumb 首页 > 系统管理 > 权限管理.
2. **Page heading:** Title 权限管理 with subtitle stating this catalog is the single source of truth shared by backend enforcement, frontend menus and button controls.
3. **Toolbar row:** Search input on the left; primary button "新建权限" on the right.
4. **Master data table card:** Full catalog of 51 permissions split by two in-table section header rows — 业务模块 (28 条) and 系统模块 (23 条). Columns: 权限编码 (monospace chip), 名称, 说明, 操作 (text links 编辑 / 删除; permission codes are immutable — the 编辑 link opens a form where the code field is locked, annotated by a lock icon). Reserved codes for not-yet-implemented backend modules carry a muted 预留 pill badge.
5. **Prototype annotation strip:** Note band restating the naming convention (lowercase 模块:操作, no wildcards) and that seeds, frontend hooks and menu filtering all derive from this table.

**INTERACTIONS:** Search filters rows live; section header rows are sticky within the table scroll.

**DESIGN INTENT:** Encyclopedic clarity, organized, scannable; restrained chrome, monospace accents for codes.
