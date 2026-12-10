// 系统管理：功能卡片入口 + 告警操作（原型占位交互）
document.querySelectorAll('.grid .card').forEach(card => {
  card.addEventListener('click', e => {
    // 卡片任意位置（含按钮）统一触发一次跳转占位，阻止事件继续冒泡重复触发
    e.stopPropagation();
    const title = card.querySelector('h3');
    const name = title ? title.textContent : '页面';
    alert('跳转：' + name);
  });
});

document.querySelectorAll('.table-card .actions button').forEach(btn => {
  btn.addEventListener('click', () => alert('操作占位：' + (btn.title || btn.textContent)));
});
