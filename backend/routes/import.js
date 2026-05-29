const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const { run, queryOne, saveDatabase, beginBatch, endBatch } = require('../database');

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
const upload = multer({ dest: uploadDir });

function s(val, def = '') {
  return (val === undefined || val === null) ? def : val;
}

// ========================================
// 1. 下载导入模板
// ========================================
router.get('/template', (req, res) => {
  const wb = XLSX.utils.book_new();

  const productsData = [
    { '货品名称': '康师傅方便面', '规格': '箱装24包', '单位': '箱', '分类': '方便食品' },
    { '货品名称': '可口可乐', '规格': '500ml', '单位': '瓶', '分类': '饮料' },
  ];
  const ws1 = XLSX.utils.json_to_sheet(productsData);
  XLSX.utils.book_append_sheet(wb, ws1, '货品');

  const suppliersData = [
    { '供应商名称': '鑫源批发部', '联系人': '张老板', '电话': '13800138001' },
    { '供应商名称': '宏达商贸', '联系人': '李经理', '电话': '13900139002' },
  ];
  const ws2 = XLSX.utils.json_to_sheet(suppliersData);
  XLSX.utils.book_append_sheet(wb, ws2, '供应商');

  const pricesData = [
    { '货品名称': '康师傅方便面', '供应商名称': '鑫源批发部', '报价(元)': 48 },
    { '货品名称': '康师傅方便面', '供应商名称': '宏达商贸', '报价(元)': 45 },
    { '货品名称': '可口可乐', '供应商名称': '鑫源批发部', '报价(元)': 2.5 },
    { '货品名称': '可口可乐', '供应商名称': '宏达商贸', '报价(元)': 2.3 },
  ];
  const ws3 = XLSX.utils.json_to_sheet(pricesData);
  XLSX.utils.book_append_sheet(wb, ws3, '报价');

  const purchasesData = [
    { '货品名称': '康师傅方便面', '进货价(元)': 46, '数量': 10, '供应商名称': '鑫源批发部', '进货日期': '2026-05-20', '备注': '' },
    { '货品名称': '可口可乐', '进货价(元)': 2.4, '数量': 50, '供应商名称': '宏达商贸', '进货日期': '2026-05-22', '备注': '整箱采购' },
  ];
  const ws4 = XLSX.utils.json_to_sheet(purchasesData);
  XLSX.utils.book_append_sheet(wb, ws4, '进货记录');

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  const encodedName = encodeURIComponent('副食店数据导入模板.xlsx');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodedName}`);
  res.send(buffer);
});

// ========================================
// 2. 导入数据（使用批量模式防卡死）
// ========================================
router.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: '请上传Excel文件' });
  }

  const filePath = req.file.path;
  try {
    const workbook = XLSX.readFile(filePath);
    const result = { products: 0, suppliers: 0, prices: 0, purchases: 0 };

    // 开启批量模式：只在结束时写一次磁盘
    beginBatch();

    try {
      // ----- 导入货品 -----
      const productSheet = workbook.Sheets['货品'];
      if (productSheet) {
        const products = XLSX.utils.sheet_to_json(productSheet);
        for (const p of products) {
          if (p['货品名称']) {
            run('INSERT INTO products (name, spec, unit, category) VALUES (?, ?, ?, ?)',
                [s(p['货品名称']), s(p['规格']), s(p['单位'], '个'), s(p['分类'], '其他')]);
            result.products++;
          }
        }
      }

      // ----- 导入供应商 -----
      const supplierSheet = workbook.Sheets['供应商'];
      if (supplierSheet) {
        const suppliers = XLSX.utils.sheet_to_json(supplierSheet);
        for (const sRecord of suppliers) {
          if (sRecord['供应商名称']) {
            run('INSERT INTO suppliers (name, contact, phone, address) VALUES (?, ?, ?, ?)',
                [s(sRecord['供应商名称']), s(sRecord['联系人']), s(sRecord['电话']), s(sRecord['地址'])]);
            result.suppliers++;
          }
        }
      }

      // ----- 导入报价 -----
      const priceSheet = workbook.Sheets['报价'];
      if (priceSheet) {
        const prices = XLSX.utils.sheet_to_json(priceSheet);
        for (const p of prices) {
          const prodName = p['货品名称'];
          const suppName = p['供应商名称'];
          const price = p['报价(元)'];
          if (prodName && suppName && price !== undefined && price !== null && Number(price) > 0) {
            const product = queryOne('SELECT id FROM products WHERE name = ?', [prodName]);
            const supplier = queryOne('SELECT id FROM suppliers WHERE name = ?', [suppName]);
            if (product && supplier) {
              run('INSERT INTO supplier_prices (product_id, supplier_id, price) VALUES (?, ?, ?)',
                  [product.id, supplier.id, Number(price)]);
              result.prices++;
            }
          }
        }
      }

      // ----- 导入进货记录 -----
      const purchaseSheet = workbook.Sheets['进货记录'];
      if (purchaseSheet) {
        const purchases = XLSX.utils.sheet_to_json(purchaseSheet);
        for (const p of purchases) {
          const prodName = p['货品名称'];
          const price = p['进货价(元)'];
          const qty = p['数量'];
          if (prodName && price !== undefined && price !== null && Number(price) > 0 &&
              qty !== undefined && qty !== null && Number(qty) > 0) {
            const product = queryOne('SELECT id FROM products WHERE name = ?', [prodName]);
            if (product) {
              let supplierId = null;
              if (p['供应商名称']) {
                const supplier = queryOne('SELECT id FROM suppliers WHERE name = ?', [p['供应商名称']]);
                supplierId = supplier ? supplier.id : null;
              }
              const dateStr = p['进货日期'] ? String(p['进货日期']).trim() : new Date().toISOString().slice(0, 10);
              const note = p['备注'] ? String(p['备注']) : '';
              run('INSERT INTO purchase_records (product_id, purchase_price, quantity, supplier_id, purchase_date, note) VALUES (?, ?, ?, ?, ?, ?)',
                  [product.id, Number(price), Number(qty), supplierId, dateStr, note]);
              result.purchases++;
            }
          }
        }
      }

      endBatch();
    } catch (e) {
      // 批量模式出错时也要结束事务
      try { endBatch(); } catch(_) {}
      throw e;
    }

    fs.unlinkSync(filePath);

    res.json({
      success: true,
      message: `导入完成！新增货品 ${result.products} 个、供应商 ${result.suppliers} 个、报价 ${result.prices} 条、进货记录 ${result.purchases} 条`,
      result
    });

  } catch (e) {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    console.error('导入失败:', e);
    res.status(500).json({ error: '导入失败: ' + (e.message || '未知错误') });
  }
});

module.exports = router;
