/**
 * 本地启动入口
 * 运行：npm run dev（或 npm start），访问 http://localhost:3000
 */
const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`记账系统已启动：http://localhost:${PORT}`);
});
