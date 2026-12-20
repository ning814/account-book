# 简记 · 个人记账系统（Node.js + Express + Supabase）

一个 B/S 架构的个人记账网页系统，课程作业项目。支持收支记录（一级 + 二级分类）、按月查账、删除账单、当月收支统计与支出分类饼图，数据存储在 Supabase，前后端一把梭部署到 Vercel。

![界面预览](docs/preview-home.png)

---

## 一、系统介绍（可直接用于结课报告）

本系统是一个面向个人用户的 B/S 架构记账网页应用，采用前后端同仓的轻量结构：后端基于 Node.js 与 Express 提供 RESTful 接口，前端使用原生 HTML、CSS、JavaScript 实现页面交互，数据层使用 Supabase 云数据库，通过 Supabase JS 客户端完成增删查操作，无需自建数据库服务器。

系统围绕「记一笔、看账单、看统计」三个核心动作设计。分类采用市面记账软件常见的两级结构：先选带图标的一级分类（支出 8 类、收入 5 类，如餐饮、交通、购物、工资），选中后下方自动列出该大类下的二级细项（如餐饮 → 早餐 / 午餐 / 晚餐 / 外卖 / 零食饮料 / 咖啡奶茶），二级默认选中第一项，也可以随时点换。用户填写金额、日期与备注后提交，前端与后端会做双重校验（必填项、金额必须大于 0、类型与一二级分类的匹配关系、日期格式），校验通过后写入 Supabase 的 `bills` 表。账单列表按日期倒序展示，每行同时显示一级分类与二级细项，支持按月份筛选，单条可删除。页面顶部统计面板会根据当前筛选月份实时计算总收入、总支出与结余；右侧使用 Chart.js 绘制支出分类环形图，并在下方按金额降序列出支出排行与占比条，餐类、交通等开销占比一目了然。

在工程实现上，Supabase 的 URL 与 anon key 全部通过环境变量注入，代码中不出现任何硬编码密钥，`.env` 已被 `.gitignore` 排除，仓库中可以安全地只提交 `.env.example`。项目同时提供 Vercel 所需的 `vercel.json` 与 Serverless 入口 `api/index.js`，可一键部署为线上可访问的网站，符合作业对「可推送 GitHub、可直接部署 Vercel」的要求。系统整体页面简洁、无冗余功能，代码分层清晰、注释完整，便于二次修改与答辩演示。

---

## 二、功能清单

| 编号 | 功能 | 说明 |
| --- | --- | --- |
| 1 | 新增收支记录 | 收入/支出、一级分类 + 二级分类、金额、日期、备注，前后端双重校验 |
| 2 | 账单列表 | 按日期倒序展示，支持按月筛选，单条删除（带二次确认） |
| 3 | 统计面板 | 自动计算所选月份总收入、总支出、结余及笔数 |
| 4 | 数据可视化 | Chart.js 支出分类环形图 + 分类排行占比条，悬停显示金额与占比（按一级分类汇总） |
| 4.1 | 图标化分类 | 13 个一级分类配主题色与线性图标，选择器、列表、图表颜色统一 |
| 4.2 | 两级分类 | 一级分类下挂 3~6 个二级细项，选大类自动联动，统计仍按一级聚合，细节可追溯 |
| 5 | 基础校验 | 金额 > 0、必填项、类型/分类枚举、日期格式、备注长度 |
| 6 | 环境变量 | `SUPABASE_URL`、`SUPABASE_ANON_KEY` 从 `.env` 读取 |

## 三、技术栈

- 后端：Node.js 18+、Express 4、cors、dotenv
- 数据库：Supabase（PostgreSQL）+ `@supabase/supabase-js`
- 前端：原生 HTML / CSS / JavaScript、内联 SVG 图标、Chart.js 4（本地文件）
- 部署：Vercel（Serverless Function + 静态资源）
- 版本管理：Git + GitHub

## 四、项目结构

```
account-book/
├── api/
│   └── index.js          # Vercel Serverless 入口（导出 Express app）
├── docs/
│   ├── preview-home.png  # 首页预览图（可直接放进结课报告）
│   └── preview-list.png  # 账单明细预览图
├── public/               # 前端静态页面
│   ├── index.html        # 页面结构 + SVG 图标库
│   ├── style.css         # 页面样式（渐变主题、图标、响应式）
│   ├── app.js            # 前端交互：表单、列表、统计、饼图
│   └── vendor/
│       └── chart.umd.min.js  # Chart.js 本地文件，离线可用
├── supabase/
│   └── schema.sql        # 建表 + 索引 + RLS 策略 + 测试数据
├── app.js                # Express 应用：路由、校验、Supabase 客户端
├── server.js             # 本地启动入口（app.listen）
├── vercel.json           # Vercel 构建与路由配置
├── package.json
├── .env.example          # 环境变量示例（复制为 .env 使用）
├── .gitignore
└── README.md
```

**分层说明**：`app.js` 只负责创建应用和注册接口，不监听端口；`server.js` 负责本地监听；`api/index.js` 负责 Vercel 云函数导出。同一份业务代码，两种运行方式，避免部署时改代码。

## 五、数据库设计

表 `public.bills`：

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | bigint | 主键，自增 | 账单编号 |
| type | text | not null，check in ('income','expense') | 收入 / 支出 |
| category | text | not null | 一级分类（餐饮、交通、工资……） |
| sub_category | text | 可空 | 二级分类（午餐、打车、月薪……） |
| amount | numeric(10,2) | not null，check > 0 | 金额 |
| bill_date | date | not null | 账单日期（用于按月筛选） |
| remark | text | 可空 | 备注 |
| created_at | timestamptz | 默认 now() | 创建时间 |

建表脚本见 `supabase/schema.sql`，在 Supabase 控制台 **SQL Editor** 中整段执行即可（已包含索引、RLS 策略和可选测试数据）。如果表是旧版本、还没有 `sub_category` 字段，只需补执行一句：`alter table public.bills add column if not exists sub_category text;`（脚本里也有这一行注释）。

## 六、接口说明

| 方法 | 路径 | 参数 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/bills` | `month=YYYY-MM`（可选） | 查询账单；不传 month 返回全部 |
| POST | `/api/bills` | JSON：`type`、`category`、`sub_category`、`amount`、`bill_date`、`remark` | 新增账单；二级分类可不传，传了必须属于所选一级分类 |
| DELETE | `/api/bills/:id` | 路径参数 id | 删除单条账单 |
| GET | `/api/health` | 无 | 健康检查，确认环境变量是否注入成功 |

统一返回格式：成功 `{ "success": true, "data": ... }`，失败 `{ "success": false, "error": "原因" }`。

## 七、本地运行（一次一步）

1. 安装依赖：在项目根目录执行 `npm install`。
2. 复制环境变量文件：把 `.env.example` 复制一份并重命名为 `.env`。
3. 打开 Supabase 控制台 → `Project Settings` → `API`，复制 `Project URL` 填到 `SUPABASE_URL`。
4. 同一页面复制 `anon public` 密钥填到 `SUPABASE_ANON_KEY`。
5. 打开 `SQL Editor`，执行 `supabase/schema.sql` 的全部内容。
6. 回到项目执行 `npm run dev`。
7. 浏览器打开 `http://localhost:3000`，先访问 `/api/health`，两个字段都为 `true` 说明配置成功。

## 八、推送 GitHub（一次一步）

1. 在项目根目录执行 `git init`。
2. 执行 `git add .` 暂存所有文件。
3. 执行 `git commit -m "feat: 个人记账系统"` 提交。
4. 在 GitHub 网页右上角 `+` → `New repository`，仓库名填 `account-book`，**不要**勾选添加 README（避免冲突），创建。
5. 复制仓库地址，执行 `git remote add origin https://github.com/你的用户名/account-book.git`。
6. 执行 `git branch -M main` 把分支改为 main。
7. 执行 `git push -u origin main` 推送完成。

> 提交前确认 `.env` 没有被加入版本库：`git status` 中不应出现 `.env`。若曾经提交过密钥，请立即在 Supabase 控制台重置 anon key。

## 九、Vercel 部署（一次一步）

1. 打开 <https://vercel.com>，用 GitHub 账号登录。
2. 点击 `Add New...` → `Project`。
3. 在列表中找到 `account-book` 仓库，点击 `Import`。
4. `Framework Preset` 选择 `Other`，`Build Command` 与 `Output Directory` 保持默认/留空（`vercel.json` 已配置）。
5. 展开 `Environment Variables`，添加 `SUPABASE_URL`，值为你的 Project URL。
6. 再添加一条 `SUPABASE_ANON_KEY`，值为你的 anon key。
7. 点击 `Deploy`，等待状态变为 `Ready`。
8. 打开 Vercel 分配的域名，访问 `/api/health` 自检，然后在页面上记一笔，回到 Supabase `Table Editor` 确认数据已写入。

> 后续每次 `git push` 到 main 分支，Vercel 会自动重新部署。

## 十、常见问题

**1. 页面能打开，但列表提示「查询账单失败」**
多数是环境变量没配好，或 Vercel 上配置后没有重新部署。先访问 `/api/health` 看两个布尔值是否为 `true`。

**2. 报错 `new row violates row-level security policy`**
RLS 已开启但没有策略。重新执行 `schema.sql` 第 4 部分的三条 `create policy`。

**3. 报错 `relation "public.bills" does not exist`**
建表脚本没执行，或执行到了别的 Supabase 项目。核对 `.env` 中的 URL 与建表项目是否一致。

**4. 饼图不显示**
只有支出记录才会进饼图；若本月全是收入，会显示「本月暂无支出记录」。Chart.js 已放在 `public/vendor/` 本地目录，随项目一起部署，不依赖外网。

**5. 部署到 Vercel 后接口 404**
确认仓库里有 `vercel.json` 和 `api/index.js`，且 `api/index.js` 中没有调用 `app.listen()`。

## 十一、结课报告写作提纲（参考）

1. **项目背景与目标**：移动支付普及后个人收支碎片化，需要一个轻量记账工具；目标是完成一个可上线、可演示的 B/S 记账系统。
2. **需求分析**：功能性需求（记账、查账、统计、图表、校验）与非功能性需求（易部署、密钥安全、页面简洁）。
3. **系统设计**：B/S 三层结构、前后端交互流程、RESTful 接口设计、数据库表结构与索引。
4. **关键技术**：Express 路由与中间件、Supabase JS 客户端与 RLS、环境变量管理、Chart.js 数据可视化、Vercel Serverless 适配。
5. **系统实现**：结合 `app.js` 中的校验逻辑、`public/app.js` 中的统计与绘图逻辑说明。
6. **系统测试**：正常新增、金额为负、必填为空、按月筛选、删除记录、部署后线上验证，列出测试用例表与结果。
7. **总结与展望**：可扩展登录鉴权（Supabase Auth）、预算提醒、导出 Excel、多账本等。

## 十二、安全说明

- 仓库只提交 `.env.example`，真实密钥只存在于本地 `.env` 与 Vercel 环境变量中。
- 当前策略允许 anon key 读写全部数据，仅适合课程演示；上线到真实场景必须接入 Supabase Auth，并在表中增加 `user_id`，策略改为 `auth.uid() = user_id`。
- 建议在 Supabase 控制台为项目开启邮箱验证与访问频率限制。

## 十三、License

MIT，仅用于学习与课程作业。
