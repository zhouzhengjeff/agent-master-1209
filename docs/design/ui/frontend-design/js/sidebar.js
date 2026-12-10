// ============================================================
// 侧边栏 + 面包屑注入 (docs/design/ui/js/sidebar.js)
// 所有页面在 <body data-page="xxx" data-crumb="面包屑"> 中声明身份，
// 本脚本负责渲染 sidebar / header 中的面包屑，保证 9 个页面导航完全一致。
// ============================================================
(function () {
  'use strict';

  const ICONS = {
    logo: 'M12 2L3 7v10c0 4.4 3.6 8 9 9s9-3.6 9-9V7l-9-5z',
    dashboard: 'M4 4h16v2H4zM4 8h16v2H4zM4 12h10v2H4zM4 16h10v2H4zM4 20h16v2H4z',
    agents: 'M12 2C9.24 2 7 4.24 7 7c0 2.24 1.41 4.14 3.28 4.78.27.09.42.34.42.62 0 .35-.27.64-.62.72C8.06 13.93 6 12.18 6 10 6 7.24 8.24 5 11 5c.55 0 1.08.12 1.57.33.26-.23.56-.41.89-.51C12.46 5.09 11.76 5 11 5 8.79 5 6 7.79 6 11c0 3.21 2.79 6 6 6s6-2.79 6-6c0-.76-.17-1.49-.45-2.16.34-.26.62-.58.82-.95C19.57 7.14 20 6.1 20 5c0-2.76-2.24-5-5-5-.76 0-1.49.17-2.16.45z',
    models: 'M12 2l7 4v6c0 3.3-2.2 6.1-5.4 7l-1.6.3c-.3.1-.6.1-.9 0l-1.6-.3C5.2 18.1 3 15.3 3 12V6l7-4z',
    prompts: 'M3 5c0-.55.45-1 1-1h12.17l2.83 2.83c.18.18.25.43.17.66a.5.5 0 01-.64.3A1.97 1.97 0 0015 7H4V5h1zm0 4v12c0 .55.45 1 1 1h12c.55 0 1-.45 1-1V9H4z',
    knowledge: 'M4 6c0-1.1.9-2 2-2h12c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2V6zm10 0h4v12h-4V6zM4 8h4v12H6c-1.1 0-2-.9-2-2V8zm2 0v12',
    tools: 'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 2.6 7.6c-1.1 2.4-.7 5.4 1.3 7.4 1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.2-2.2c.4-.4.4-1 0-1.4z',
    conversations: 'M20 2H4c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 18H4V6h16v14zm-2-3H6v-2h12v2zm0-4H6v-2h12v2zm0-4H6V8h12v2z',
    analytics: 'M3 3h2v2H3zm0 4h2v6H3zm0 8h2v6H3zm4-10h2v10H7zm4-6h2v16h-2zm4 2h2v14h-2zm4 2h2v10h-2z',
    system: 'M19.14 12.91c.04-.31.04-.63 0-.94l2.29-1.78c.37-.29.47-.82.23-1.26l-2.2-3.86c-.24-.44-.79-.6-1.23-.41l-2.72 1.1c-.58-.46-1.22-.8-1.93-1.05l-.41-2.95c-.07-.48-.5-.82-1-.82h-4.5c-.55 0-.98.38-1 .82l-.41 2.95c-.71.25-1.35.59-1.93 1.05L3.7 5.58c-.45-.19-1-.03-1.23.41l-2.2 3.86c-.24.44-.14.97.23 1.26l2.29 1.78c-.04.31-.04.63 0 .94l-2.29 1.78c-.37.29-.47.82-.23 1.26l2.2 3.86c.24.44.79.6 1.23.41l2.72-1.1c.58.46 1.22.8 1.93 1.05l.41 2.95c.07.48.5.82 1 .82h4.5c.55 0 .98-.38 1-.82l.41-2.95c.71-.25 1.35-.59 1.93-1.05l2.72 1.1c.45.19 1 .03 1.23-.41l2.2-3.86c.24-.44.14-.97-.23-1.26l-2.29-1.78zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z'
  };

  const NAV = [
    { group: '工作台', items: [{ id: 'dashboard', href: 'v1_dashboard.html', label: '工作台', icon: ICONS.dashboard }] },
    { group: 'Agent 管理', items: [{ id: 'agents', href: 'v2_agents.html', label: 'Agent 管理', icon: ICONS.agents }] },
    { group: '模型管理', items: [{ id: 'models', href: 'v3_models.html', label: '模型管理', icon: ICONS.models }] },
    { group: 'Prompt 管理', items: [{ id: 'prompts', href: 'v4_prompts.html', label: 'Prompt 管理', icon: ICONS.prompts }] },
    { group: '知识库', items: [{ id: 'knowledge', href: 'v5_kb.html', label: '知识库管理', icon: ICONS.knowledge }] },
    { group: '工具管理', items: [{ id: 'tools', href: 'v6_tools.html', label: '工具管理', icon: ICONS.tools }] },
    { group: '对话日志', items: [{ id: 'conversations', href: 'v7_conversations.html', label: '对话日志', icon: ICONS.conversations }] },
    { group: '数据统计', items: [{ id: 'analytics', href: 'v8_analytics.html', label: '数据统计', icon: ICONS.analytics }] },
    { group: '系统管理', items: [{ id: 'system', href: 'v9_system.html', label: '系统管理', icon: ICONS.system }] }
  ];

  const activePage = document.body.dataset.page || '';

  // ---------- 侧边栏 ----------
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    sidebar.innerHTML = `
      <div class="sidebar-header">
        <div class="logo">
          <svg class="icon" viewBox="0 0 24 24"><path d="${ICONS.logo}"/></svg>
          <span>辰光 Agent</span>
        </div>
      </div>
      <nav class="sidebar-nav">
        ${NAV.map(g => `
          <div class="group-title">${g.group}</div>
          ${g.items.map(it => `
            <a href="${it.href}"${it.id === activePage ? ' class="active"' : ''}>
              <svg class="icon" viewBox="0 0 24 24"><path d="${it.icon}"/></svg>
              <span>${it.label}</span>
            </a>`).join('')}
        `).join('')}
      </nav>
      <div class="sidebar-user">
        <div class="avatar">管</div>
        <div class="meta">
          <div class="name">管理员</div>
          <div class="email">admin@example.com</div>
        </div>
      </div>`;
  }

  // ---------- 面包屑 ----------
  // data-crumb 形如 "首页 / Agent管理"：首项链接到工作台，末项为当前页（不可点），其余为占位。
  const crumb = document.getElementById('crumb');
  if (crumb) {
    const parts = (document.body.dataset.crumb || activePage).split(' / ');
    crumb.innerHTML = parts.map((p, i) => {
      const isLast = i === parts.length - 1;
      const href = i === 0 ? 'v1_dashboard.html' : '#';
      return `<a href="${href}"${isLast ? ' class="last"' : ''}>${p}</a>`;
    }).join('');
  }
})();
