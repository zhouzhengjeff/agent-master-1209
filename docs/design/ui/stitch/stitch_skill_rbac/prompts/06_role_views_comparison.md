# 06 — 角色视角对比(菜单过滤 + 按钮级控制)

> PRD 锚点:§5.4 内置角色、§5.7 菜单过滤、§5.8 按钮控制、验收标准 2/5/6
> Mode: Generate from Text · Device: Desktop

---

A comparison review sheet stacking three miniature application frames so stakeholders can eyeball, side by side, how each built-in role sees the same 产品页面 differently after menu filtering and button-level permission control.

**PLATFORM:** Web, desktop-first document layout; each frame is a self-contained bordered panel

**PAGE STRUCTURE:**
1. **Page heading:** Title 角色视角 · 菜单与按钮过滤对比 with subtitle naming the three built-in roles and the reviewed PRD sections.
2. **Frame 1 — 管理员(admin, 超级管理员):** Caption bar with role name, demo account, and permission-scope summary. Inside: miniature app shell whose side navigation lists every entry including the full 系统管理 group (7 sub-links); the framed page is the Agent管理 list with a visible 新建 button and full row actions 编辑 / 删除 / 发布. Beneath the frame, verdict chips: menu fully visible, 新建 ✓, 编辑 ✓, 删除 ✓, 发布 ✓.
3. **Frame 2 — 运营人员(operator):** Miniature shell whose navigation shows 工作台 plus the business entries including 对话日志 and 数据统计, with the 系统管理 group title and all its sub-links removed from the DOM. The framed Agent管理 list shows 新建 visible and row actions limited to 编辑. Verdict chips: 系统管理组 ✗ (整组不渲染), 新建 ✓, 编辑 ✓, 删除 ✗, 发布 ✗.
4. **Frame 3 — 只读访客(viewer):** Miniature shell showing read-capable business entries only, no 系统管理 group. The framed Agent管理 list has no 新建 button and row actions show a 查看 link only. Verdict chips: 新建 ✗, 编辑 ✗, 删除 ✗, 发布 ✗, 菜单仅只读项 ✓.
5. Each frame's inner table uses a short representative dataset shared across all three frames so differences in action columns read as pure permission effects, not content changes.

**INTERACTIONS:** Static comparison sheet; caption bars sticky within each frame header.

**DESIGN INTENT:** Editorial, review-friendly clarity; consistent frames with subtle elevation; ✓/✗ verdict chips as quick-scan affordances.
