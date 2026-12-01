import { Router } from 'express';
import { prisma } from '../db.js';
import { syncBackorderReadiness } from './backorders.js';

export const reportsRouter = Router();

// GET all 5 auto-aggregated ERP reports at once
reportsRouter.get('/overview', async (_req, res) => {
  try {
    await syncBackorderReadiness();

    // 1. Tiến độ sản xuất (Cut shortage + Slow sewing lines)
    const cutOrders = await prisma.cutOrder.findMany({
      include: {
        productionOrder: { include: { product: true } },
        sku: { include: { product: true } },
        sewingLine: true,
      },
      orderBy: { id: 'asc' },
    });
    const productionProgress = cutOrders.map((co) => {
      const cutShortage = Math.max(0, co.targetCutQty - co.actualCutQty);
      const sewPercent = co.actualCutQty > 0 ? Math.round((co.sewnQty / co.actualCutQty) * 100) : 0;
      const isCutShort = cutShortage > 0;
      const isSlowSewing = co.actualCutQty > 0 && sewPercent < 40;
      return {
        id: co.id,
        cutCode: co.cutCode,
        orderCode: co.productionOrder.orderCode,
        productCode: co.sku.product.productCode,
        productName: co.sku.product.name,
        color: co.sku.color,
        size: co.sku.size,
        fabricRollCode: co.fabricRollCode,
        sewingLineName: co.sewingLine?.name || 'Chưa phân tổ',
        targetCutQty: co.targetCutQty,
        actualCutQty: co.actualCutQty,
        cutShortage,
        sewnQty: co.sewnQty,
        sewPercent,
        isCutShort,
        isSlowSewing,
      };
    });

    // 2. Xuất nhập tồn (aggregated from Inventories + TransferSlips)
    const inventories = await prisma.inventory.findMany({
      include: { dept: true, sku: { include: { product: true } } },
    });
    const allSlips = await prisma.transferSlip.findMany({
      include: { fromDept: true, toDept: true },
      orderBy: { createdAt: 'desc' },
    });

    const inByDeptSku = new Map<string, number>();
    const outByDeptSku = new Map<string, number>();
    for (const slip of allSlips) {
      if (slip.status === 'IN_TRANSIT') continue;
      const items: any[] = (() => {
        try { return JSON.parse(slip.items); } catch { return []; }
      })();
      for (const it of items) {
        const outKey = `${slip.fromDeptId}-${it.skuId}-${it.itemType}`;
        const inKey = `${slip.toDeptId}-${it.skuId}-${it.itemType}`;
        outByDeptSku.set(outKey, (outByDeptSku.get(outKey) || 0) + Number(it.sentQty || 0));
        inByDeptSku.set(inKey, (inByDeptSku.get(inKey) || 0) + Number(it.actualQty ?? it.sentQty ?? 0));
      }
    }

    const stockMovement = inventories
      .filter((inv) => inv.quantity > 0 || inByDeptSku.has(`${inv.deptId}-${inv.skuId}-${inv.itemType}`))
      .map((inv) => {
        const key = `${inv.deptId}-${inv.skuId}-${inv.itemType}`;
        return {
          id: inv.id,
          deptName: inv.dept.name,
          deptCode: inv.dept.code,
          productCode: inv.sku.product.productCode,
          skuLabel: `${inv.sku.product.productCode} · ${inv.sku.color} / ${inv.sku.size}`,
          qrCode: inv.sku.qrCode,
          itemType: inv.itemType,
          totalIn: inByDeptSku.get(key) || 0,
          totalOut: outByDeptSku.get(key) || 0,
          currentStock: inv.quantity,
        };
      });

    // 3. Thất thoát (DiscrepancyLogs)
    const discrepancies = await prisma.discrepancyLog.findMany({
      include: { slip: true, fromDept: true, toDept: true },
      orderBy: { createdAt: 'desc' },
    });

    // 4. Nợ hàng (Backorders with READY_TO_SHIP highlight)
    const khoTong = await prisma.department.findUnique({ where: { code: 'KHO_TONG' } });
    const khoTongInv = khoTong
      ? await prisma.inventory.findMany({ where: { deptId: khoTong.id, itemType: 'FINISHED' } })
      : [];
    const khoTongStock = new Map<number, number>();
    for (const i of khoTongInv) {
      khoTongStock.set(i.skuId, (khoTongStock.get(i.skuId) || 0) + i.quantity);
    }
    const backorders = (
      await prisma.backorder.findMany({
        include: { storeDept: true, sku: { include: { product: true } } },
        orderBy: { id: 'desc' },
      })
    ).map((bo) => ({
      ...bo,
      khoTongAvailable: khoTongStock.get(bo.skuId) || 0,
    }));

    // 5. Nhật ký xuất cửa hàng (TransferSlips where slipType === STORE_EXPORT)
    const storeExports = allSlips
      .filter((s) => s.slipType === 'STORE_EXPORT')
      .map((s) => ({
        id: s.id,
        slipCode: s.slipCode,
        fromDept: s.fromDept.name,
        toDept: s.toDept.name,
        status: s.status,
        note: s.note,
        items: (() => {
          try { return JSON.parse(s.items); } catch { return []; }
        })(),
        backorderIds: (() => {
          try { return JSON.parse(s.backorderIds); } catch { return []; }
        })(),
        createdAt: s.createdAt,
        confirmedAt: s.confirmedAt,
      }));

    res.json({
      productionProgress,
      stockMovement,
      discrepancies,
      backorders,
      storeExports,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH resolve discrepancy log (Điều hành SX)
reportsRouter.patch('/discrepancies/:id/resolve', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { resolution } = req.body;
    const updated = await prisma.discrepancyLog.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        resolution: resolution || 'Đã kiểm tra & đối soát xử lý xong',
      },
      include: { slip: true, fromDept: true, toDept: true },
    });
    await prisma.activityLog.create({
      data: {
        action: 'DISCREPANCY_RESOLVED',
        deptCode: 'DIEU_HANH_SX',
        actorRole: 'Quản trị viên',
        message: `Đã xử lý chênh lệch phiếu ${updated.slip.slipCode} (${updated.skuLabel}, lệch ${updated.diffQty}): ${updated.resolution}`,
        severity: 'SUCCESS',
      },
    });
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
