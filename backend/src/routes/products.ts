import { Router } from 'express';
import { prisma } from '../db.js';

export const productsRouter = Router();

// GET all products with SKUs
productsRouter.get('/', async (_req, res) => {
  try {
    const products = await prisma.product.findMany({
      include: { skus: true },
      orderBy: { id: 'asc' },
    });
    res.json(
      products.map((p) => ({
        ...p,
        requiredParts: (() => {
          try { return JSON.parse(p.requiredParts); } catch { return []; }
        })(),
      }))
    );
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET all SKUs flat
productsRouter.get('/skus', async (_req, res) => {
  try {
    const skus = await prisma.sku.findMany({
      include: { product: true },
      orderBy: { id: 'asc' },
    });
    res.json(skus);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST create product
productsRouter.post('/', async (req, res) => {
  try {
    const { productCode, name, category, requiredParts } = req.body;
    if (!productCode || !name) {
      return res.status(400).json({ error: 'Thiếu mã hàng hoặc tên sản phẩm' });
    }
    const created = await prisma.product.create({
      data: {
        productCode: String(productCode).toUpperCase().trim(),
        name,
        category: category || 'Thời trang',
        requiredParts: JSON.stringify(
          Array.isArray(requiredParts) && requiredParts.length > 0
            ? requiredParts
            : ['Thân chính', 'Lót', 'Phối', 'Chi tiết gia công']
        ),
      },
      include: { skus: true },
    });
    res.status(201).json({ ...created, requiredParts: JSON.parse(created.requiredParts) });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// PUT update product
productsRouter.put('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, category, requiredParts } = req.body;
    const data: any = {};
    if (name !== undefined) data.name = name;
    if (category !== undefined) data.category = category;
    if (requiredParts !== undefined) {
      data.requiredParts = JSON.stringify(Array.isArray(requiredParts) ? requiredParts : []);
    }
    const updated = await prisma.product.update({ where: { id }, data, include: { skus: true } });
    res.json({ ...updated, requiredParts: JSON.parse(updated.requiredParts) });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE product
productsRouter.delete('/:id', async (req, res) => {
  try {
    await prisma.product.delete({ where: { id: Number(req.params.id) } });
    res.json({ deleted: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST create SKU
productsRouter.post('/skus', async (req, res) => {
  try {
    const { productId, color, size, qrCode } = req.body;
    if (!productId || !color || !size) {
      return res.status(400).json({ error: 'Thiếu productId, màu hoặc size' });
    }
    const product = await prisma.product.findUnique({ where: { id: Number(productId) } });
    if (!product) return res.status(404).json({ error: 'Không tìm thấy mã hàng' });

    const autoQr =
      qrCode ||
      `QR-${product.productCode.replace(/[^A-Z0-9]/gi, '')}-${color
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Z0-9]/gi, '')
        .toUpperCase()
        .slice(0, 6)}-${size.toUpperCase()}`;

    const created = await prisma.sku.create({
      data: {
        productId: Number(productId),
        color,
        size: size.toUpperCase(),
        qrCode: autoQr,
      },
      include: { product: true },
    });
    res.status(201).json(created);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE SKU
productsRouter.delete('/skus/:id', async (req, res) => {
  try {
    await prisma.sku.delete({ where: { id: Number(req.params.id) } });
    res.json({ deleted: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// GET QR Scan Lookup: returns current locations, stock counts, and recent transfer history
productsRouter.get('/qr/:code', async (req, res) => {
  try {
    const code = req.params.code;
    const sku = await prisma.sku.findFirst({
      where: {
        OR: [
          { qrCode: code },
          { id: Number.isNaN(Number(code)) ? -1 : Number(code) },
        ],
      },
      include: {
        product: true,
        inventories: {
          where: { quantity: { gt: 0 } },
          include: { dept: true },
        },
        backorders: {
          include: { storeDept: true },
        },
      },
    });
    if (!sku) return res.status(404).json({ error: `Không tìm thấy tem QR: ${code}` });

    const allSlips = await prisma.transferSlip.findMany({
      include: { fromDept: true, toDept: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const history = allSlips
      .filter((s) => {
        try {
          const items = JSON.parse(s.items);
          return Array.isArray(items) && items.some((it: any) => Number(it.skuId) === sku.id);
        } catch {
          return false;
        }
      })
      .slice(0, 10)
      .map((s) => ({
        id: s.id,
        slipCode: s.slipCode,
        fromDept: s.fromDept.name,
        toDept: s.toDept.name,
        status: s.status,
        slipType: s.slipType,
        createdAt: s.createdAt,
        confirmedAt: s.confirmedAt,
        items: JSON.parse(s.items).filter((it: any) => Number(it.skuId) === sku.id),
      }));

    res.json({
      sku: {
        id: sku.id,
        qrCode: sku.qrCode,
        color: sku.color,
        size: sku.size,
        productCode: sku.product.productCode,
        productName: sku.product.name,
      },
      locations: sku.inventories.map((inv) => ({
        deptId: inv.deptId,
        deptCode: inv.dept.code,
        deptName: inv.dept.name,
        itemType: inv.itemType,
        partName: inv.partName,
        quantity: inv.quantity,
      })),
      totalStock: sku.inventories.reduce((s, i) => s + i.quantity, 0),
      backorders: sku.backorders,
      recentTransfers: history,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
