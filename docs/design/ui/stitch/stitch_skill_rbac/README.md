# Stitch 原型产物 — RBAC 模块(认证与授权)

> 依据:`docs/prd/PROJECT_SPEC_V2.md`(V2.1)· 技能:`stitch-design:generate-design` · 日期:2026-12-09
> 样式基准:`docs/ui/v1_dashboard.html` / `docs/ui/v9_system.html`(设计令牌见本目录 [DESIGN.md](DESIGN.md))

## 产物清单

| # | 页面 | HTML | PNG | PRD 锚点 |
|---|------|------|-----|----------|
| 01 | 登录页(认证固化) | [designs/01_login.html](designs/01_login.html) | [01_login.png](designs/01_login.png) | §5.1 / 验收 1 |
| 02 | 系统管理/用户管理 | [designs/02_system_users.html](designs/02_system_users.html) | [02_system_users.png](designs/02_system_users.png) | §5.7 / §5.8 / 验收 6 |
| 03 | 系统管理/角色管理(含分配权限弹窗) | [designs/03_system_roles.html](designs/03_system_roles.html) | [03_system_roles.png](designs/03_system_roles.png) | §5.4 / §5.8 / 验收 8 |
| 04 | 系统管理/权限管理(51 条目录) | [designs/04_system_permissions.html](designs/04_system_permissions.html) | [04_system_permissions.png](designs/04_system_permissions.png) | §5.3 / §5.8 |
| 05 | 403 无权限页(operator 直达 /system/users) | [designs/05_forbidden_403.html](designs/05_forbidden_403.html) | [05_forbidden_403.png](designs/05_forbidden_403.png) | §5.9 / 验收 4 |
| 06 | 角色视角对比(admin/operator/viewer 菜单与按钮) | [designs/06_role_views_comparison.html](designs/06_role_views_comparison.html) | [06_role_views_comparison.png](designs/06_role_views_comparison.png) | §5.4/5.7/5.8 / 验收 2·5·6 |

增强提示词(generate-design pipeline 的结构化产物,无颜色/字体泄漏):[prompts/](prompts/)

## 原型约定

- 每个页面内嵌**原型注释带**(虚线暖色框),把对应的 PRD 挂接规则写在页面上,便于终审时对照;注释带仅存在于原型,不进产品实现。
- 权限编码、角色名、种子数据(operator 20 条 / viewer 8 条 / admin 51 条)与 PRD §5.3/§5.4 逐一对齐。
- 按钮级控制演示为**隐藏**(不渲染),不是置灰。

## 与 Stitch MCP 的关系(状态说明)

本目录产物按 `stitch-design:generate-design` 技能的**提示词增强管线**产出了权威 prompts,并本地实现了 HTML/PNG 两类产物。当前环境的 **Stitch MCP 未配置**(`https://stitch.googleapis.com/mcp` 需要 Stitch API Key),因此未能在 Stitch 画布上生成。若后续配置 MCP,复现路径:

```bash
claude mcp add --transport http stitch https://stitch.googleapis.com/mcp \
  --header "X-Goog-Api-Key: <STITCH_API_KEY>" --scope user
```

然后:(1) 用 `stitch-design:manage-design-system` 把本目录 `DESIGN.md` 注册为 Stitch 项目设计系统;(2) 用 `stitch-design:upload-to-stitch` 上传本 README/prompts;(3) 逐条用 `generate-design` 以 `prompts/0X_*.md` 为 `text`、`context_paths: ["DESIGN.md"]` 调 `conversation_send_message`,产出屏幕再经 `canvas_list` + `file_get` 回接到 `designs/`。

## 查看方式

- 直接双击 `designs/*.html`(自包含单文件,无外部依赖),浏览器打开。
- 页面间侧栏链接在本目录内可互相跳转(02/03/04 三页已互链)。
