/**
 * 前端交互逻辑
 * 分类采用「一级分类 + 二级分类」：
 *   一级：餐饮、交通、购物……（带图标，选类型）
 *   二级：早餐、午餐、外卖……（胶囊按钮，选细项）
 */

// ===== 分类配置：一级分类（含主题色、图标）与二级分类 =====
const CATEGORIES = {
  expense: [
    { name: '餐饮', color: '#f97316', icon: 'i-food',  subs: ['早餐', '午餐', '晚餐', '外卖', '零食饮料', '咖啡奶茶'] },
    { name: '交通', color: '#3b82f6', icon: 'i-bus',   subs: ['公交地铁', '打车', '加油', '停车', '火车高铁', '机票'] },
    { name: '购物', color: '#8b5cf6', icon: 'i-bag',   subs: ['日用品', '服饰', '数码', '美妆', '家居'] },
    { name: '娱乐', color: '#ec4899', icon: 'i-game',  subs: ['电影', '游戏', '运动健身', '演出', '会员订阅'] },
    { name: '居住', color: '#14b8a6', icon: 'i-home',  subs: ['房租', '物业', '水电燃气', '宽带'] },
    { name: '医疗', color: '#ef4444', icon: 'i-pill',  subs: ['门诊', '药品', '体检', '住院'] },
    { name: '学习', color: '#6366f1', icon: 'i-book',  subs: ['书籍', '课程', '文具', '考试'] },
    { name: '其他', color: '#94a3b8', icon: 'i-spark', subs: ['人情', '宠物', '旅行', '通讯', '其他'] }
  ],
  income: [
    { name: '工资', color: '#10b981', icon: 'i-wallet', subs: ['月薪', '加班费', '补贴'] },
    { name: '奖金', color: '#f59e0b', icon: 'i-gift',   subs: ['年终奖', '绩效', '提成'] },
    { name: '兼职', color: '#0ea5e9', icon: 'i-case',   subs: ['稿费', '外包', '临时工'] },
    { name: '理财', color: '#06b6d4', icon: 'i-chart',  subs: ['利息', '基金', '股票'] },
    { name: '其他', color: '#64748b', icon: 'i-spark',  subs: ['红包', '报销', '退款', '其他'] }
  ]
};

// 注意：收支两侧都有「其他」，按名称映射会互相覆盖，
// 因此按「类型:名称」建索引，取分类时必须带上当前收支类型。
const CAT_MAP = {};
CATEGORIES.expense.forEach((c) => { CAT_MAP['expense:' + c.name] = c; });
CATEGORIES.income.forEach((c) => { CAT_MAP['income:' + c.name] = c; });
const catOf = (type, name) => CAT_MAP[type + ':' + name] || { color: '#94a3b8', icon: 'i-spark' };

// ===== DOM 引用 =====
const $ = (id) => document.getElementById(id);
const monthFilter = $('monthFilter');
const billForm = $('billForm');
const submitBtn = $('submitBtn');
const formMsg = $('formMsg');
const billBody = $('billBody');
const listEmpty = $('listEmpty');
const listCount = $('listCount');
const chartEmpty = $('chartEmpty');
const pieTip = $('pieTip');

let pieChart = null;   // 图表实例
let currentSub = '';    // 当前二级分类

// ===== 工具函数 =====
function formatMonth(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function money(value) {
  const n = Number(value) || 0;
  return '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function showMsg(text, ok = false) {
  formMsg.textContent = text;
  formMsg.className = 'form-msg' + (ok ? ' ok' : '');
  if (ok) setTimeout(() => { formMsg.textContent = ''; }, 2500);
}

/** 列表里的分类图标（需带收支类型，避免收支同名「其他」串用） */
function catBadge(type, name) {
  const c = catOf(type, name);
  return `<span class="cat-badge" style="--c:${c.color}"><svg><use href="#${c.icon}"></use></svg></span>`;
}

/** 当前选中的收支类型 */
function currentType() {
  return document.querySelector('input[name="type"]:checked').value;
}

// ===== 一级分类（图标） =====
function renderCatGrid(type) {
  const grid = $('catGrid');
  grid.innerHTML = '';

  CATEGORIES[type].forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-item' + (cat.name === $('category').value ? ' active' : '');
    btn.style.setProperty('--c', cat.color);
    btn.dataset.name = cat.name;
    btn.innerHTML = `
      <span class="cat-icon"><svg><use href="#${cat.icon}"></use></svg></span>
      <span class="cat-name">${cat.name}</span>
    `;
    btn.addEventListener('click', () => setCategory(currentType(), cat.name));
    grid.appendChild(btn);
  });
}

/** 选中一级分类后，联动刷新二级分类（type 为 expense / income） */
function setCategory(type, name) {
  const cat = catOf(type, name);
  if (!CAT_MAP[type + ':' + name]) return;

  $('category').value = name;
  document.querySelectorAll('#catGrid .cat-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.name === name);
  });

  // 二级默认选第一个
  renderSubGrid(cat, cat.subs[0]);
}

// ===== 二级分类（胶囊） =====
function renderSubGrid(cat, selected) {
  const grid = $('subGrid');
  grid.style.setProperty('--c', cat.color);
  grid.innerHTML = '';

  cat.subs.forEach((sub) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sub-chip' + (sub === selected ? ' active' : '');
    btn.textContent = sub;
    btn.addEventListener('click', () => setSub(sub));
    grid.appendChild(btn);
  });

  setSub(selected);
}

function setSub(sub) {
  currentSub = sub;
  $('subCategory').value = sub;
  document.querySelectorAll('#subGrid .sub-chip').forEach((el) => {
    el.classList.toggle('active', el.textContent === sub);
  });
}

// ===== 初始化 =====
(function init() {
  const today = new Date();
  monthFilter.value = formatMonth(today);
  $('billDate').value = formatDate(today);

  // 默认支出 → 餐饮 → 早餐
  renderCatGrid('expense');
  setCategory('expense', '餐饮');

  // 收入 / 支出切换：重建一级分类，并给一个合理默认值
  document.querySelectorAll('#typeSwitch .seg').forEach((seg) => {
    seg.addEventListener('click', () => {
      document.querySelectorAll('#typeSwitch .seg').forEach((s) => s.classList.remove('active'));
      seg.classList.add('active');

      const type = seg.querySelector('input').value;
      renderCatGrid(type);
      setCategory(type, type === 'income' ? '工资' : '餐饮');
    });
  });

  billForm.addEventListener('submit', handleSubmit);
  monthFilter.addEventListener('change', loadBills);
  $('refreshBtn').addEventListener('click', loadBills);

  // 退出登录：清除本地登录状态并返回登录页
  $('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('jianshi_session');
    location.replace('/login.html');
  });

  loadBills();
})();

// ===== 新增账单 =====
async function handleSubmit(e) {
  e.preventDefault();

  const type = currentType();
  const category = $('category').value;
  const sub_category = $('subCategory').value;
  const amountRaw = $('amount').value.trim();
  const bill_date = $('billDate').value;
  const remark = $('remark').value.trim();

  // ---- 前端校验：必填项 ----
  if (!category || !sub_category || !amountRaw || !bill_date) {
    showMsg('请选择分类、填写金额和日期');
    return;
  }
  // ---- 前端校验：金额必须是大于 0 的数字 ----
  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0) {
    showMsg('金额必须是大于 0 的数字');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = '保存中...';

  try {
    const res = await fetch('/api/bills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, category, sub_category, amount, bill_date, remark })
    });
    const result = await res.json();

    if (!res.ok || !result.success) throw new Error(result.error || '保存失败');

    // 新增成功：清空金额和备注，保留分类与日期，方便连续记账
    $('amount').value = '';
    $('remark').value = '';
    showMsg('已保存', true);

    const billMonth = bill_date.slice(0, 7);
    if (billMonth !== monthFilter.value) monthFilter.value = billMonth;

    loadBills();
  } catch (err) {
    showMsg(err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = '保存账单';
  }
}

// ===== 拉取并渲染 =====
async function loadBills() {
  const month = monthFilter.value;
  if (!month) return;

  listEmpty.textContent = '加载中...';
  listEmpty.classList.add('show');

  try {
    const res = await fetch(`/api/bills?month=${encodeURIComponent(month)}`);
    const result = await res.json();
    if (!res.ok || !result.success) throw new Error(result.error || '加载失败');

    const bills = result.data || [];
    renderList(bills);
    renderStats(bills);
    renderChart(bills);
  } catch (err) {
    billBody.innerHTML = '';
    listCount.textContent = '共 0 条';
    listEmpty.textContent = '加载失败：' + err.message;
    listEmpty.classList.add('show');
    renderStats([]);
    renderChart([]);
  }
}

// ===== 渲染账单列表 =====
function renderList(bills) {
  billBody.innerHTML = '';
  listCount.textContent = `共 ${bills.length} 条`;
  listEmpty.textContent = '这个月还没有账单，先记一笔吧～';
  listEmpty.classList.toggle('show', bills.length === 0);

  bills.forEach((bill) => {
    const tr = document.createElement('tr');
    const isIncome = bill.type === 'income';

    tr.innerHTML = `
      <td>${bill.bill_date}</td>
      <td><span class="tag ${bill.type}">${isIncome ? '收入' : '支出'}</span></td>
      <td>
        <span class="cat-cell">
          ${catBadge(bill.type, bill.category)}
          <span class="cat-text">
            <b>${bill.category}</b>
            ${bill.sub_category ? `<em>${bill.sub_category}</em>` : ''}
          </span>
        </span>
      </td>
      <td class="remark" title="${bill.remark || ''}">${bill.remark || '—'}</td>
      <td class="ta-right ${isIncome ? 'amount-income' : 'amount-expense'}">
        ${isIncome ? '+' : '-'}${money(bill.amount)}
      </td>
      <td class="ta-right">
        <button class="btn-del" data-id="${bill.id}">删除</button>
      </td>
    `;

    tr.querySelector('.btn-del').addEventListener('click', () => deleteBill(bill));
    billBody.appendChild(tr);
  });
}

// ===== 删除账单 =====
async function deleteBill(bill) {
  const ok = confirm(`确定删除这条账单吗？\n${bill.bill_date} ${bill.category}${bill.sub_category ? ' · ' + bill.sub_category : ''} ${money(bill.amount)}`);
  if (!ok) return;

  try {
    const res = await fetch(`/api/bills/${bill.id}`, { method: 'DELETE' });
    const result = await res.json();
    if (!res.ok || !result.success) throw new Error(result.error || '删除失败');
    loadBills();
  } catch (err) {
    alert('删除失败：' + err.message);
  }
}

// ===== 统计面板 =====
function renderStats(bills) {
  let income = 0;
  let expense = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  bills.forEach((bill) => {
    const n = Number(bill.amount) || 0;
    if (bill.type === 'income') { income += n; incomeCount++; }
    else { expense += n; expenseCount++; }
  });

  $('statIncome').textContent = money(income);
  $('statExpense').textContent = money(expense);
  $('statIncomeCount').textContent = `${incomeCount} 笔`;
  $('statExpenseCount').textContent = `${expenseCount} 笔`;

  const balance = income - expense;
  $('statBalance').textContent = money(balance);
  $('statBalanceTip').textContent = balance >= 0 ? '收支有结余，继续保持' : '本月超支，注意控制开销';
}

// ===== 支出排行（按一级分类取前 4） =====
function renderRank(labels, data, total) {
  const wrap = $('rankList');
  if (!labels.length) { wrap.innerHTML = ''; return; }

  const rows = labels
    .map((name, i) => ({ name, value: data[i], pct: total ? (data[i] / total) * 100 : 0 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 4);

  wrap.innerHTML = rows.map((r) => {
    const c = catOf('expense', r.name);
    return `
      <div class="rank-item" style="--c:${c.color}">
        <span class="rank-badge"><svg><use href="#${c.icon}"></use></svg></span>
        <div class="rank-main">
          <div class="rank-top">
            <span class="rank-name">${r.name}</span>
            <span class="rank-amount">${money(r.value)}<span class="rank-percent">${r.pct.toFixed(1)}%</span></span>
          </div>
          <div class="rank-bar"><span style="width:${Math.max(r.pct, 2)}%"></span></div>
        </div>
      </div>
    `;
  }).join('');
}

// ===== 支出分类饼图（按一级分类汇总） =====
function renderChart(bills) {
  const map = {};
  bills.filter((b) => b.type === 'expense').forEach((b) => {
    map[b.category] = (map[b.category] || 0) + Number(b.amount);
  });

  const labels = Object.keys(map);
  const data = Object.values(map);
  const total = data.reduce((a, b) => a + b, 0);

  chartEmpty.classList.toggle('show', labels.length === 0);
  pieTip.textContent = labels.length ? `共 ${labels.length} 类支出` : '按分类统计本月支出';
  renderRank(labels, data, total);

  if (pieChart) { pieChart.destroy(); pieChart = null; }
  if (!labels.length) return;

  const colors = labels.map((name) => catOf('expense', name).color);

  pieChart = new Chart($('pieChart').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderWidth: 3,
        borderColor: '#fff',
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      layout: { padding: 4 },
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 10, boxHeight: 10, padding: 14, usePointStyle: true, pointStyle: 'circle', font: { size: 12 } }
        },
        tooltip: {
          backgroundColor: 'rgba(29, 27, 53, .92)',
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label(ctx) {
              const value = ctx.parsed;
              const percent = total ? ((value / total) * 100).toFixed(1) : 0;
              return ` ${ctx.label}：${money(value)}（${percent}%）`;
            }
          }
        }
      }
    }
  });
}
