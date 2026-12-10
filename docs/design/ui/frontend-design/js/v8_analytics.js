// 数据统计：按时间范围切换（原型占位）+ 统计卡 + 两张统计表
function setPeriod(btn, period) {
  document.querySelectorAll('.btn-group button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  // 实际应用中此处应重新拉取所选时间范围的数据
  console.log('切换统计周期:', period);
}
