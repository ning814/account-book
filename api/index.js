/**
 * Vercel Serverless 入口
 * Vercel 会把该文件部署为云函数，直接导出 Express 实例即可，
 * 不要在这里调用 app.listen()。
 */
module.exports = require('../app');
