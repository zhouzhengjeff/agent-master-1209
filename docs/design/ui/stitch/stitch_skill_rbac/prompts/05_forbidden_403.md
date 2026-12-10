# 05 — 403 无权限页面(路由直达防护)

> PRD 锚点:§5.9 路由守卫升级、§2.1 目标 6、验收标准 4
> Mode: Generate from Text · Device: Desktop

---

A "no permission" page state rendered inside the dashboard shell when a logged-in user directly navigates to a URL their role cannot access — the guard renders in place, no redirect.

**PLATFORM:** Web, desktop-first, sidebar + content two-pane layout

**PAGE STRUCTURE:**
1. **Side navigation (role-filtered state):** The current user's sidebar shown exactly as their role would render it — business entries only (工作台, Agent管理, 模型管理, Prompt管理, 知识库, 工具管理, 对话日志, 数据统计) with the 系统管理 group entirely absent, demonstrating that unauthorized menu items are never rendered. Current-user footer shows the operator account.
2. **Sticky header bar:** Breadcrumb 首页 > 系统管理 — reflecting the attempted direct URL that was blocked.
3. **Centered state card in the content area:** A generously padded centered card containing — a large outlined lock/shield icon, oversized numerals "403", headline 无权限访问该页面, supporting message 您没有权限访问该页面,请联系管理员, and a small detail row naming the account and the missing permission code for transparency. Two buttons beneath: primary "返回工作台" and ghost "刷新重试".
4. **Prototype annotation strip:** Note band explaining the guard behavior — logged-in but permission check failed → render 403 component in place; not logged in → redirect to login instead.

**INTERACTIONS:** Static state page; buttons carry standard hover micro-interactions.

**DESIGN INTENT:** Calm and reassuring rather than alarming; centered composition with breathing room; the icon and numerals as the single focal point.
