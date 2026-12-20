/**
 * Express 应用主体
 * 说明：这里只负责「创建 app + 注册路由」，
 * 本地启动放在 server.js，Vercel 部署放在 api/index.js。
 */
require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();

// ---------- 基础中间件 ----------
app.use(cors());                                   // 允许跨域，便于前后端分离调试
app.use(express.json());                           // 解析 JSON 请求体
app.use(express.static(path.join(__dirname, 'public'))); // 托管前端静态页面

// ---------- Supabase 客户端 ----------
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('[配置错误] 缺少 SUPABASE_URL 或 SUPABASE_ANON_KEY，请检查 .env 文件');
}

// 全部数据操作都走 Supabase JS 客户端，不直接写 SQL、不硬编码密钥
const supabase = createClient(SUPABASE_URL || '', SUPABASE_ANON_KEY || '');

// 允许的收支类型、分类（后端兜底校验，防止绕过前端乱传）
const TYPES = ['income', 'expense'];
// 一级分类 -> 二级分类（与前端 CATEGORIES 保持一致，后端做兜底校验）
const CATEGORY_TREE = {
  expense: {
    餐饮: ['早餐', '午餐', '晚餐', '外卖', '零食饮料', '咖啡奶茶'],
    交通: ['公交地铁', '打车', '加油', '停车', '火车高铁', '机票'],
    购物: ['日用品', '服饰', '数码', '美妆', '家居'],
    娱乐: ['电影', '游戏', '运动健身', '演出', '会员订阅'],
    居住: ['房租', '物业', '水电燃气', '宽带'],
    医疗: ['门诊', '药品', '体检', '住院'],
    学习: ['书籍', '课程', '文具', '考试'],
    其他: ['人情', '宠物', '旅行', '通讯', '其他']
  },
  income: {
    工资: ['月薪', '加班费', '补贴'],
    奖金: ['年终奖', '绩效', '提成'],
    兼职: ['稿费', '外包', '临时工'],
    理财: ['利息', '基金', '股票'],
    其他: ['红包', '报销', '退款', '其他']
  }
};

/**
 * 把 "2026-02" 换算成当月起止日期
 * @returns {{start: string, end: string}} 例：{ start: '2026-02-01', end: '2026-02-28' }
 */
function getMonthRange(month) {
  const [year, mon] = month.split('-').map(Number);
  // new Date(y, m, 0) 表示「下个月的第 0 天」，即本月最后一天
  const lastDay = new Date(year, mon, 0).getDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, '0')}`
  };
}

/** 校验 month 参数格式：YYYY-MM */
function isValidMonth(month) {
  if (!/^\d{4}-\d{2}$/.test(month)) return false;
  const mon = Number(month.split('-')[1]);
  return mon >= 1 && mon <= 12;
}

/** 统一返回错误信息，避免前端拿到 undefined */
function fail(res, status, message) {
  return res.status(status).json({ success: false, error: message });
}

// ==================== 接口 1：查询账单（支持按月筛选） ====================
app.get('/api/bills', async (req, res) => {
  const { month } = req.query;

  try {
    let query = supabase
      .from('bills')
      .select('*')
      .order('bill_date', { ascending: false })
      .order('id', { ascending: false });

    // 传了 month 就按月份过滤，不传则返回全部账单
    if (month) {
      if (!isValidMonth(month)) return fail(res, 400, '月份格式应为 YYYY-MM');

      const { start, end } = getMonthRange(month);
      query = query.gte('bill_date', start).lte('bill_date', end);
    }

    const { data, error } = await query;
    if (error) throw error;

    res.json({ success: true, data });
  } catch (err) {
    console.error('[GET /api/bills]', err.message);
    fail(res, 500, '查询账单失败：' + err.message);
  }
});

// ==================== 接口 2：新增账单 ====================
app.post('/api/bills', async (req, res) => {
  const { type, category, sub_category, amount, bill_date, remark } = req.body || {};

  // ---- 必填项校验 ----
  if (!type || !category || amount === undefined || amount === '' || !bill_date) {
    return fail(res, 400, '类型、分类、金额、日期均为必填项');
  }
  // ---- 枚举校验 ----
  if (!TYPES.includes(type)) return fail(res, 400, '类型只能是 income 或 expense');
  // 一级分类必须存在，且必须属于当前收支类型（收入的「工资」不能记成支出）
  const subs = (CATEGORY_TREE[type] || {})[category];
  if (!subs) return fail(res, 400, '一级分类不在允许范围内，或与收支类型不匹配');
  // 二级分类可以不传（兼容旧数据），传了就必须属于该一级分类
  const subCategory = sub_category ? String(sub_category).trim() : '';
  if (subCategory && !subs.includes(subCategory)) {
    return fail(res, 400, '二级分类不属于所选一级分类');
  }
  // ---- 金额校验：必须是大于 0 的数字，不能为负数 ----
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return fail(res, 400, '金额必须是大于 0 的数字');
  if (num > 99999999.99) return fail(res, 400, '金额超出可记录范围');
  // ---- 日期校验：YYYY-MM-DD 且真实存在 ----
  if (!/^\d{4}-\d{2}-\d{2}$/.test(bill_date) || Number.isNaN(Date.parse(bill_date))) {
    return fail(res, 400, '日期格式应为 YYYY-MM-DD');
  }

  try {
    const { data, error } = await supabase
      .from('bills')
      .insert([{
        type,
        category,
        sub_category: subCategory || null,
        amount: Number(num.toFixed(2)),
        bill_date,
        remark: remark ? String(remark).trim().slice(0, 200) : null
      }])
      .select();

    if (error) throw error;

    res.status(201).json({ success: true, data: data[0] });
  } catch (err) {
    console.error('[POST /api/bills]', err.message);
    fail(res, 500, '保存账单失败：' + err.message);
  }
});

// ==================== 接口 3：删除单条账单 ====================
app.delete('/api/bills/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return fail(res, 400, '账单 ID 不合法');

  try {
    const { error } = await supabase.from('bills').delete().eq('id', id);
    if (error) throw error;

    res.json({ success: true, message: '删除成功' });
  } catch (err) {
    console.error('[DELETE /api/bills/:id]', err.message);
    fail(res, 500, '删除账单失败：' + err.message);
  }
});

// ==================== 接口 4：健康检查（部署后自检用） ====================
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    env: {
      supabaseUrl: Boolean(SUPABASE_URL),
      supabaseKey: Boolean(SUPABASE_ANON_KEY)
    },
    time: new Date().toISOString()
  });
});

// 未匹配到的 /api 接口统一返回 404
app.use('/api', (req, res) => fail(res, 404, '接口不存在'));

module.exports = app;
