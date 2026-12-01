import { Router } from 'express';
import { prisma } from '../db.js';

export const backordersRouter = Router();

// Helper: automatically update WAITING <-> READY_TO_SHIP based on Kho tổng FINISHED stock
export async function syncBackorderReadiness() {
  const khoTong = await prisma.department.findUnique({ where: { code: 'KHO_TONG' } });
  if (!khoTong) return;

  const khoTongInv = await prisma.inventory.findMany({
    where: { deptId: khoTong.id, itemType: 'FINISHED' },
  });
  const stockBySku = new Map<number, number>();
  for (const inv of khoTongInv) {
    stockBySku.set(inv.skuId, (stockBySku.get(inv.skuId) || 0) + inv.quantity);
  }

  const openBackorders = await prisma.backorder.findMany({
    where: { status: { in: ['WAITING', 'READY_TO_SHIP'] } },
  });

  for (const bo of openBackorders) {
    const avail = stockBySku.get(bo.skuId) || 0;
    const nextStatus = avail >= bo.quantity ? 'READY_TO_SHIP' : 'WAITING';
    if (bo.status !== nextStatus) {
      await prisma.backorder.update({
        where: { id: bo.id },
        data: { status: nextStatus },
      });
    }
  }
}

// GET all backorders (enriched with Kho tổng available stock)
backordersRouter.get('/', async (_req, res) => {
  try {
    await syncBackorderReadiness();
    const khoTong = await prisma.department.findUnique({ where: { code: 'KHO_TONG' } });
    const khoTongInv = khoTong
      ? await prisma.inventory.findMany({ where: { deptId: khoTong.id, itemType: 'FINISHED' } })
      : [];
    const stockMap = new Map<number, number>();
    for (const i of khoTongInv) {
      stockMap.set(i.skuId, (stockMap.get(i.skuId) || 0) + i.quantity);
    }

    const backorders = await prisma.backorder.findMany({
      include: {
        storeDept: true,
        sku: { include: { product: true } },
      },
      orderBy: [{ status: 'asc' }, { id: 'desc' }],
    });

    res.json(
      backorders.map((bo) => ({
        ...bo,
        khoTongAvailable: stockMap.get(bo.skuId) || 0,
      }))
    );
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST create backorder
backordersRouter.post('/', async (req, res) => {
  try {
    const { orderCode, customerName, storeDeptId, storeBranch, skuId, quantity } = req.body;
    if (!customerName || !skuId || !quantity) {
      return res.status(400).json({ error: 'Thiếu tên khách, SKU hoặc số lượng' });
    }
    let targetStoreId = storeDeptId ? Number(storeDeptId) : undefined;
    if (!targetStoreId) {
      const store = await prisma.department.findUnique({ where: { code: 'CUA_HANG' } });
      if (!store) return res.status(404).json({ error: 'Không tìm thấy phòng ban Cửa hàng' });
      targetStoreId = store.id;
    }

    const created = await prisma.backorder.create({
      data: {
        orderCode: orderCode || `DN-2026-${String(Date.now()).slice(-4)}`,
        customerName,
        storeDeptId: targetStoreId,
        storeBranch: storeBranch || 'Cửa hàng 1 - Flagship Q1',
        skuId: Number(skuId),
        quantity: Number(quantity),
        status: 'WAITING',
      },
      include: { storeDept: true, sku: { include: { product: true } } },
    });

    await syncBackorderReadiness();
    const refreshed = await prisma.backorder.findUnique({
      where: { id: created.id },
      include: { storeDept: true, sku: { include: { product: true } } },
    });
    res.status(201).json(refreshed);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE backorder
backordersRouter.delete('/:id', async (req, res) => {
  try {
    await prisma.backorder.delete({ where: { id: Number(req.params.id) } });
    res.json({ deleted: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
