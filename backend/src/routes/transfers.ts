import { Router } from 'express';
import { prisma } from '../db.js';
import { syncBackorderReadiness } from './backorders.js';

export const transfersRouter = Router();

interface SlipItemInput {
  skuId: number;
  itemType: string;
  partName?: string;
  sentQty: number;
  actualQty?: number | null;
}

// GET all transfer slips (optional ?status=IN_TRANSIT&toDeptId=...)
transfersRouter.get('/', async (req, res) => {
  try {
    const where: any = {};
    if (req.query.status) where.status = String(req.query.status);
    if (req.query.toDeptId) where.toDeptId = Number(req.query.toDeptId);
    if (req.query.fromDeptId) where.fromDeptId = Number(req.query.fromDeptId);

    const slips = await prisma.transferSlip.findMany({
      where,
      include: {
        fromDept: true,
        toDept: true,
        discrepancies: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      slips.map((s) => ({
        ...s,
        items: (() => {
          try { return JSON.parse(s.items); } catch { return []; }
        })(),
        backorderIds: (() => {
          try { return JSON.parse(s.backorderIds); } catch { return []; }
        })(),
      }))
    );
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// NHỊP 1 — Tạo & Gửi phiếu chuyển hàng (status = IN_TRANSIT)
transfersRouter.post('/', async (req, res) => {
  try {
    const { fromDeptId, toDeptId, slipType, stepNumber, items, backorderIds, note } = req.body;
    if (!fromDeptId || !toDeptId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Thiếu nơi gửi, nơi nhận hoặc danh sách hàng' });
    }
    if (Number(fromDeptId) === Number(toDeptId)) {
      return res.status(400).json({ error: 'Nơi gửi và nơi nhận phải khác nhau' });
    }

    const fromDept = await prisma.department.findUnique({ where: { id: Number(fromDeptId) } });
    const toDept = await prisma.department.findUnique({ where: { id: Number(toDeptId) } });
    if (!fromDept || !toDept) return res.status(404).json({ error: 'Không tìm thấy phòng ban gửi/nhận' });

    // Enrich items with SKU info
    const enrichedItems = [];
    for (const raw of items as SlipItemInput[]) {
      const sku = await prisma.sku.findUnique({
        where: { id: Number(raw.skuId) },
        include: { product: true },
      });
      if (!sku) return res.status(404).json({ error: `Không tìm thấy SKU #${raw.skuId}` });
      enrichedItems.push({
        skuId: sku.id,
        qrCode: sku.qrCode,
        productCode: sku.product.productCode,
        productName: sku.product.name,
        color: sku.color,
        size: sku.size,
        itemType: raw.itemType || 'FINISHED',
        partName: raw.partName || 'FULL_SET',
        sentQty: Number(raw.sentQty),
        actualQty: null,
      });
    }

    const prefix =
      slipType === 'STORE_EXPORT'
        ? 'PXCH'
        : slipType === 'SUBCONTRACT_STEP'
        ? 'PGC'
        : slipType === 'FINISHED_GOODS_4_STEPS'
        ? `P4B${stepNumber || 1}`
        : 'PC';
    const slipCode = `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;

    const created = await prisma.transferSlip.create({
      data: {
        slipCode,
        fromDeptId: fromDept.id,
        toDeptId: toDept.id,
        slipType: slipType || 'STANDARD',
        stepNumber: stepNumber ? Number(stepNumber) : null,
        items: JSON.stringify(enrichedItems),
        backorderIds: JSON.stringify(Array.isArray(backorderIds) ? backorderIds.map(Number) : []),
        note: note || '',
        status: 'IN_TRANSIT',
      },
      include: { fromDept: true, toDept: true },
    });

    const totalSent = enrichedItems.reduce((s, it) => s + it.sentQty, 0);
    await prisma.activityLog.create({
      data: {
        action: 'TRANSFER_SENT',
        deptCode: fromDept.code,
        actorRole: fromDept.erpRole || 'Nhân viên',
        message: `[Nhịp 1] ${fromDept.name} tạo phiếu ${slipCode} gửi ${totalSent} sp sang ${toDept.name} (Đang chuyển).`,
        severity: 'INFO',
      },
    });

    res.status(201).json({
      ...created,
      items: enrichedItems,
      backorderIds: Array.isArray(backorderIds) ? backorderIds.map(Number) : [],
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// NHỊP 2 & 3 — Nhận & Đếm lại -> Xác nhận kết quả (RECEIVED hoặc DISCREPANCY)
transfersRouter.post('/:id/confirm', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { actualCounts } = req.body; // Array<{ skuId, actualQty }> or single number actualQty
    const slip = await prisma.transferSlip.findUnique({
      where: { id },
      include: { fromDept: true, toDept: true },
    });
    if (!slip) return res.status(404).json({ error: 'Không tìm thấy phiếu chuyển' });
    if (slip.status !== 'IN_TRANSIT') {
      return res.status(400).json({ error: 'Phiếu chuyển này đã được xác nhận trước đó' });
    }

    const parsedItems: any[] = JSON.parse(slip.items);
    let hasDiscrepancy = false;
    const createdDiscrepancies: any[] = [];

    const updatedItems = parsedItems.map((item, idx) => {
      let actual = item.sentQty;
      if (Array.isArray(actualCounts)) {
        const match = actualCounts.find((c: any) => Number(c.skuId) === Number(item.skuId)) || actualCounts[idx];
        if (match !== undefined && match.actualQty !== undefined) {
          actual = Number(match.actualQty);
        }
      } else if (req.body.actualQty !== undefined && idx === 0) {
        actual = Number(req.body.actualQty);
      }
      if (actual !== Number(item.sentQty)) {
        hasDiscrepancy = true;
      }
      return { ...item, actualQty: actual };
    });

    const newStatus = hasDiscrepancy ? 'DISCREPANCY' : 'RECEIVED';

    await prisma.$transaction(async (tx) => {
      // Update slip
      await tx.transferSlip.update({
        where: { id: slip.id },
        data: {
          items: JSON.stringify(updatedItems),
          status: newStatus,
          confirmedAt: new Date(),
        },
      });

      // Update inventories: deduct sentQty from sender, add actualQty to receiver
      for (const item of updatedItems) {
        const fromInv = await tx.inventory.findUnique({
          where: {
            deptId_skuId_itemType_partName: {
              deptId: slip.fromDeptId,
              skuId: Number(item.skuId),
              itemType: item.itemType,
              partName: item.partName || 'FULL_SET',
            },
          },
        });
        if (fromInv) {
          await tx.inventory.update({
            where: { id: fromInv.id },
            data: { quantity: Math.max(0, fromInv.quantity - Number(item.sentQty)) },
          });
        }

        await tx.inventory.upsert({
          where: {
            deptId_skuId_itemType_partName: {
              deptId: slip.toDeptId,
              skuId: Number(item.skuId),
              itemType: item.itemType,
              partName: item.partName || 'FULL_SET',
            },
          },
          update: { quantity: { increment: Number(item.actualQty) } },
          create: {
            deptId: slip.toDeptId,
            skuId: Number(item.skuId),
            itemType: item.itemType,
            partName: item.partName || 'FULL_SET',
            quantity: Number(item.actualQty),
          },
        });

        // If discrepancy, create DiscrepancyLog automatically
        if (Number(item.actualQty) !== Number(item.sentQty)) {
          const disc = await tx.discrepancyLog.create({
            data: {
              slipId: slip.id,
              fromDeptId: slip.fromDeptId,
              toDeptId: slip.toDeptId,
              skuId: Number(item.skuId),
              skuLabel: `${item.productCode} (${item.color}/${item.size})`,
              sentQty: Number(item.sentQty),
              actualQty: Number(item.actualQty),
              diffQty: Number(item.actualQty) - Number(item.sentQty),
              status: 'OPEN',
            },
          });
          createdDiscrepancies.push(disc);
        }
      }

      // If STORE_EXPORT and backorderIds present -> fulfill those backorders!
      const backorderIds: number[] = (() => {
        try { return JSON.parse(slip.backorderIds); } catch { return []; }
      })();
      if (slip.slipType === 'STORE_EXPORT' && backorderIds.length > 0) {
        await tx.backorder.updateMany({
          where: { id: { in: backorderIds } },
          data: { status: 'FULFILLED' },
        });
      }
    });

    // Re-sync backorder readiness (in case Kho tổng received finished goods!)
    await syncBackorderReadiness();

    const summaryText = updatedItems
      .map((i) => `${i.productCode} ${i.size}: gửi ${i.sentQty} / thực đếm ${i.actualQty}`)
      .join('; ');

    await prisma.activityLog.create({
      data: {
        action: hasDiscrepancy ? 'TRANSFER_DISCREPANCY' : 'TRANSFER_RECEIVED',
        deptCode: slip.toDept.code,
        actorRole: slip.toDept.erpRole || 'Điểm nhận',
        message: hasDiscrepancy
          ? `[Nhịp 3 - LỆCH SỐ] Phiếu ${slip.slipCode} (${slip.fromDept.name} → ${slip.toDept.name}): ${summaryText}. Đã báo đỏ về bảng Thất thoát tại Điều hành SX!`
          : `[Nhịp 3 - ĐỦ HÀNG] Phiếu ${slip.slipCode} (${slip.fromDept.name} → ${slip.toDept.name}) xác nhận ĐÃ NHẬN: ${summaryText}.`,
        severity: hasDiscrepancy ? 'ERROR' : 'SUCCESS',
      },
    });

    const finalSlip = await prisma.transferSlip.findUnique({
      where: { id: slip.id },
      include: { fromDept: true, toDept: true, discrepancies: true },
    });

    res.json({
      ...finalSlip,
      items: updatedItems,
      backorderIds: JSON.parse(slip.backorderIds || '[]'),
      hasDiscrepancy,
      createdDiscrepancies,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// QUICK DEMO SCENARIO: "Tình huống lệch số" — Tự động tạo phiếu 50 chiếc -> thực đếm 49 chiếc
transfersRouter.post('/demo-discrepancy', async (req, res) => {
  try {
    const fromDept = await prisma.department.findUnique({ where: { code: 'XUONG_MAY' } });
    const toDept = await prisma.department.findUnique({ where: { code: 'QC' } });
    const sku = await prisma.sku.findFirst({ include: { product: true } });
    if (!fromDept || !toDept || !sku) {
      return res.status(400).json({ error: 'Thiếu dữ liệu mẫu để chạy kịch bản lệch số' });
    }

    // Ensure sender has at least 50 FINISHED to keep inventory clean
    await prisma.inventory.upsert({
      where: {
        deptId_skuId_itemType_partName: {
          deptId: fromDept.id,
          skuId: sku.id,
          itemType: 'FINISHED',
          partName: 'FULL_SET',
        },
      },
      update: { quantity: { increment: 50 } },
      create: {
        deptId: fromDept.id,
        skuId: sku.id,
        itemType: 'FINISHED',
        partName: 'FULL_SET',
        quantity: 50,
      },
    });

    const slipCode = `DEMO-LECH-${String(Date.now()).slice(-4)}`;
    const item = {
      skuId: sku.id,
      qrCode: sku.qrCode,
      productCode: sku.product.productCode,
      productName: sku.product.name,
      color: sku.color,
      size: sku.size,
      itemType: 'FINISHED',
      partName: 'FULL_SET',
      sentQty: 50,
      actualQty: null as number | null,
    };

    const slip = await prisma.transferSlip.create({
      data: {
        slipCode,
        fromDeptId: fromDept.id,
        toDeptId: toDept.id,
        slipType: 'FINISHED_GOODS_4_STEPS',
        stepNumber: 1,
        items: JSON.stringify([item]),
        note: 'Kịch bản demo: Gửi 50 chiếc — thực đếm 49 chiếc (thiếu 1)',
        status: 'IN_TRANSIT',
      },
      include: { fromDept: true, toDept: true },
    });

    res.status(201).json({
      slip: { ...slip, items: [item], backorderIds: [] },
      expectedActualQty: 49,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
