const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./database');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// 先初始化数据库，再启动服务器
initDatabase().then(() => {
  // API路由
  app.use('/api/update', require('./routes/update'));
  app.use('/api/import', require('./routes/import'));
  app.use('/api/products', require('./routes/products'));
  app.use('/api/suppliers', require('./routes/suppliers'));
  app.use('/api/prices', require('./routes/prices'));
  app.use('/api/purchases', require('./routes/purchases'));

  // 提供前端静态文件
  app.use(express.static(path.join(__dirname, '../frontend')));

  // 所有非API路径返回前端页面
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
  });

  app.listen(PORT, () => {
    console.log(`\n========================================`);
    console.log(`  副食店比价系统 已启动！`);
    console.log(`  地址: http://localhost:${PORT}`);
    console.log(`========================================\n`);
  });
});
