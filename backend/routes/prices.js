const express = require('express');
const router = express.Router();
const { queryAll, queryOne, run, lastInsertId } = require('../database');

// 获取比价数据（所有货品+所有供应商报价）
router.get('/comparison', (req, res) => {
  const products = queryAll('SELECT * FROM products ORDER BY name');
  const suppliers = queryAll('SELECT * FROM suppliers ORDER BY name');
  const prices = queryAll(`
    SELECT sp.*, p.name as product_name, s.name as supplier_name
    FROM supplier_prices sp
    JOIN products p ON sp.product_id = p.id
    JOIN suppliers s ON sp.supplier_id = s.id
    ORDER BY sp.product_id, sp.supplier_id
  `);
  
  // 构建矩阵数据
  const comparisonData = products.map(product => {
    const productPrices = prices.filter(p => p.product_id === product.id);
    const priceMap = {};
    productPrices.forEach(pp => {
      priceMap[pp.supplier_id] = pp.price;
    });
    const priceValues = Object.values(priceMap).filter(v => v > 0);
    const bestPrice = priceValues.length > 0 ? Math.min(...priceValues) : null;
    
    return {
      product,
      prices: priceMap,
      bestPrice,
      suppliers: productPrices.map(pp => ({
        supplierId: pp.supplier_id,
        supplierName: pp.supplier_name,
        price: pp.price
      }))
    };
  });
  
  res.json({ products: comparisonData, suppliers });
});

// 获取某个货品的报价
router.get('/product/:productId', (req, res) => {
  const prices = queryAll(`
    SELECT sp.*, s.name as supplier_name
    FROM supplier_prices sp
    JOIN suppliers s ON sp.supplier_id = s.id
    WHERE sp.product_id = ?
    ORDER BY sp.price ASC
  `, [req.params.productId]);
  res.json(prices);
});

// 新增/更新报价
router.post('/', (req, res) => {
  const { product_id, supplier_id, price } = req.body;
  if (!product_id || !supplier_id || price === undefined) {
    return res.status(400).json({ error: '参数不完整' });
  }
  
  // 检查是否已有该报价
  const existing = queryOne('SELECT * FROM supplier_prices WHERE product_id = ? AND supplier_id = ?', [product_id, supplier_id]);
  
  if (existing) {
    run('UPDATE supplier_prices SET price = ?, date = CURRENT_TIMESTAMP WHERE id = ?', [price, existing.id]);
  } else {
    run('INSERT INTO supplier_prices (product_id, supplier_id, price) VALUES (?, ?, ?)', [product_id, supplier_id, price]);
  }
  
  res.json({ success: true });
});

// 删除报价
router.delete('/:id', (req, res) => {
  run('DELETE FROM supplier_prices WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

module.exports = router;
