const express = require('express');
const router = express.Router();
const { queryAll, queryOne, run, lastInsertId } = require('../database');

// 获取所有货品
router.get('/', (req, res) => {
  const products = queryAll('SELECT * FROM products ORDER BY name');
  res.json(products);
});

// 获取单个货品
router.get('/:id', (req, res) => {
  const product = queryOne('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!product) return res.status(404).json({ error: '货品不存在' });
  res.json(product);
});

// 新增货品
router.post('/', (req, res) => {
  const { name, spec, unit, category } = req.body;
  if (!name) return res.status(400).json({ error: '货品名称不能为空' });
  run('INSERT INTO products (name, spec, unit, category) VALUES (?, ?, ?, ?)', 
      [name, spec || '', unit || '个', category || '其他']);
  const id = lastInsertId();
  const product = queryOne('SELECT * FROM products WHERE id = ?', [id]);
  res.json(product);
});

// 更新货品
router.put('/:id', (req, res) => {
  const { name, spec, unit, category } = req.body;
  run("UPDATE products SET name=?, spec=?, unit=?, category=?, updated_at=CURRENT_TIMESTAMP WHERE id=?", 
      [name, spec, unit, category, req.params.id]);
  const product = queryOne('SELECT * FROM products WHERE id = ?', [req.params.id]);
  res.json(product);
});

// 删除货品
router.delete('/:id', (req, res) => {
  run('DELETE FROM products WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;
