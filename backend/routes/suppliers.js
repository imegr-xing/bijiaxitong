const express = require('express');
const router = express.Router();
const { queryAll, queryOne, run, lastInsertId } = require('../database');

// 获取所有供应商
router.get('/', (req, res) => {
  const suppliers = queryAll('SELECT * FROM suppliers ORDER BY name');
  res.json(suppliers);
});

// 新增供应商
router.post('/', (req, res) => {
  const { name, contact, phone, address } = req.body;
  if (!name) return res.status(400).json({ error: '供应商名称不能为空' });
  run('INSERT INTO suppliers (name, contact, phone, address) VALUES (?, ?, ?, ?)', 
      [name, contact || '', phone || '', address || '']);
  const id = lastInsertId();
  const supplier = queryOne('SELECT * FROM suppliers WHERE id = ?', [id]);
  res.json(supplier);
});

// 更新供应商
router.put('/:id', (req, res) => {
  const { name, contact, phone, address } = req.body;
  run('UPDATE suppliers SET name=?, contact=?, phone=?, address=? WHERE id=?', 
      [name, contact, phone, address, req.params.id]);
  const supplier = queryOne('SELECT * FROM suppliers WHERE id = ?', [req.params.id]);
  res.json(supplier);
});

// 删除供应商
router.delete('/:id', (req, res) => {
  run('DELETE FROM suppliers WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;
