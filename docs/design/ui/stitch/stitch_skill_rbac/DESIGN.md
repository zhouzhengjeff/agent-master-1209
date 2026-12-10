# DESIGN.md — 辰光 Agent 设计系统(从项目样式基准提取)

> 来源:`docs/ui/v1_dashboard.html`(样式基准)与 `docs/ui/v9_system.html` 原型 CSS,以及 `docs/design/ui/frontend-design/ChenguangAgentDesign.md` 的设计原则。
> 用途:作为 Stitch 项目的设计系统上下文。在 generate-design 流程中经 `context_paths: ["DESIGN.md"]` 引用(或经 manage-design-system 技能注册),生成提示词中因此**不重复**任何颜色/字体值。

## 1. 设计令牌

| Token | 值 | 角色 |
|-------|-----|------|
| `--sidebar-dark` | `#0F172A` | 侧边栏底色(slate-900) |
| `--sidebar-text` | `#CBD5E1` | 侧边栏常规文字 |
| `--sidebar-active` | `#2563EB` | 侧边栏选中项背景 |
| `--main-bg` | `#F1F5F9` | 主内容区底色 |
| `--card` | `#FFFFFF` | 卡片/表格容器 |
| `--border` | `#E2E8F0` | 分隔线/边框 |
| `--text` | `#1E293B` | 主文字 |
| `--text-muted` | `#64748B` | 次级文字/表头 |
| `--accent` | `#2563EB` | 主操作色(按钮/选中) |
| `--accent-light` | `#DBEAFE` | 主色浅底(badge/头像) |
| `--success` | `#10B981` | 成功/启用 |
| `--warning` | `#F59E0B` | 警告 |
| `--danger` | `#EF4444` | 删除/禁用 |
| 圆角 | `8px / 6px / 4px` | 卡片 / 按钮 / 小件 |

Badge 语义底色:`成功 #DCFCE7/#166534`、`警告 #FEF9C3/#854D0E`、`危险 #FEE2E2/#991B1B`、`中性 #F1F5F9/#374151`。

## 2. 字体与排版

- 正文:系统无衬线栈(-apple-system / Segoe UI / Roboto / PingFang SC / Microsoft YaHei);代码/权限编码用等宽(ui-monospace / Consolas)。
- 基础 14–16px,行高 1.6;页面标题 24px/700;表头 12px 大写宽字距。

## 3. 版式与组件约定

- **布局**:240px 深色侧边栏(logo 头 + 导航 + 用户信息脚),右侧 sticky 面包屑 header(分隔符 `>`)+ 自适应内容区(max-width 1200px)。
- **卡片**:白底 + 1px 边框 + 8px 圆角,hover 出现柔和投影。
- **表格**:固定表头、行 hover 浅底;行操作为文本链接,删除用红色文本、不加背景(降低误触,继承 ChenguangAgentDesign 原则)。
- **Badge**:pill 形(12px 圆角),语义底色对。
- **权限编码 chip**:等宽字体 + 浅灰底 + 细边框。
- **弹窗**:遮罩 + 居中大卡片,高投影,进入时淡入上移。
- **原型注释带**:虚线边框 + 暖色浅底,用于把 PRD 挂接规则标注在原型页面上(仅原型文档用,不进产品实现)。

## 4. 交互细节(继承 ChenguangAgentDesign.md)

- 侧栏悬停高亮、选中反白;搜索 500ms 防抖;删除需确认弹窗(确认按钮亮红);表单 blur 校验 + 实时错误提示。
- 按钮级权限:**隐藏而非置灰**(PRD 5.8);无权限菜单整项不渲染,子菜单全不可见时分组标题也不渲染(PRD 5.7)。
