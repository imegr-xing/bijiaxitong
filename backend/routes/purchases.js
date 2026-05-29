const express = require('express');
const router = express.Router();
const { queryAll, queryOne, run, lastInsertId } = require('../database');

// 获取所有进货记录
router.get('/', (req, res) => {
  const records = queryAll(`
    SELECT pr.*, p.name as product_name, p.spec, p.unit, s.name as supplier_name
    FROM purchase_records pr
    JOIN products p ON pr.product_id = p.id
    LEFT JOIN suppliers s ON pr.supplier_id = s.id
    ORDER BY pr.purchase_date DESC
  `);
  res.json(records);
});

// 获取货架进货价（每个货品的最新进货价）
router.get('/shelf', (req, res) => {
  // 获取每个货品的最新进货记录
  const shelfData = queryAll(`
    SELECT p.id, p.name, p.spec, p.unit, p.category,
           pr.purchase_price, pr.quantity, pr.purchase_date, pr.supplier_id,
           s.name as supplier_name
    FROM products p
    LEFT JOIN (
      SELECT product_id, purchase_price, quantity, purchase_date, supplier_id,
             ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY purchase_date DESC) as rn
      FROM purchase_records
    ) pr ON p.id = pr.product_id AND pr.rn = 1
    LEFT JOIN suppliers s ON pr.supplier_id = s.id
    ORDER BY p.name
  `);
  
  // 计算库存（简单累计）
  const stockData = queryAll(`
    SELECT product_id, SUM(quantity) as total_stock
    FROM purchase_records
    GROUP BY product_id
  `);
  
  const stockMap = {};
  stockData.forEach(s => { stockMap[s.product_id] = s.total_stock; });
  
  const result = shelfData.map(item => ({
    ...item,
    stock: stockMap[item.id] || 0
  }));
  
  res.json(result);
});

// 新增进货记录
router.post('/', (req, res) => {
  const { product_id, purchase_price, quantity, supplier_id, note } = req.body;
  if (!product_id || purchase_price === undefined || !quantity) {
    return res.status(400).json({ error: '参数不完整' });
  }
  run('INSERT INTO purchase_records (product_id, purchase_price, quantity, supplier_id, note) VALUES (?, ?, ?, ?, ?)', 
      [product_id, purchase_price, quantity, supplier_id || null, note || '']);
  const id = lastInsertId();
  const record = queryOne(`
    SELECT pr.*, p.name as product_name, s.name as supplier_name
    FROM purchase_records pr
    JOIN products p ON pr.product_id = p.id
    LEFT JOIN suppliers s ON pr.supplier_id = s.id
    WHERE pr.id = ?
  `, [id]);
  res.json(record);
});

// 修改进货记录
router.put('/:id', (req, res) => {
  const { purchase_price, quantity, supplier_id, purchase_date, note } = req.body;
  const id = req.params.id;

  const existing = queryOne('SELECT * FROM purchase_records WHERE id = ?', [id]);
  if (!existing) {
    return res.status(404).json({ error: '记录不存在' });
  }

  run(`UPDATE purchase_records SET 
    purchase_price = ?,
    quantity = ?,
    supplier_id = ?,
    purchase_date = ?,
    note = ?
    WHERE id = ?`, [
    purchase_price !== undefined ? purchase_price : existing.purchase_price,
    quantity !== undefined ? quantity : existing.quantity,
    supplier_id !== undefined ? (supplier_id || null) : existing.supplier_id,
    purchase_date || existing.purchase_date,
    note !== undefined ? note : existing.note,
    id
  ]);

  const record = queryOne(`
    SELECT pr.*, p.name as product_name, s.name as supplier_name
    FROM purchase_records pr
    JOIN products p ON pr.product_id = p.id
    LEFT JOIN suppliers s ON pr.supplier_id = s.id
    WHERE pr.id = ?
  `, [id]);
  res.json(record);
});

// 删除进货记录
router.delete('/:id', (req, res) => {
  run('DELETE FROM purchase_records WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});


module.exports = router;
