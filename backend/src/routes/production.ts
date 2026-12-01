import { Router } from 'express';
import { prisma } from '../db.js';

export const productionRouter = Router();

// GET production orders with cut orders
productionRouter.get('/orders', async (_req, res) => {
  try {
    const orders = await prisma.productionOrder.findMany({
      include: {
        product: true,
        cutOrders: {
          include: { sku: { include: { product: true } }, sewingLine: true },
          orderBy: { id: 'asc' },
        },
      },
      orderBy: { id: 'desc' },
    });
    res.json(orders);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST create production order
productionRouter.post('/orders', async (req, res) => {
  try {
    const { orderCode, productId, targetQty } = req.body;
    if (!productId || !targetQty) {
      return res.status(400).json({ error: 'Thiếu mã hàng hoặc số lượng mục tiêu' });
    }
    const code = orderCode || `LSX-2026-${String(Date.now()).slice(-4)}`;
    const created = await prisma.productionOrder.create({
      data: {
        orderCode: code,
        productId: Number(productId),
        targetQty: Number(targetQty),
        status: 'IN_PROGRESS',
      },
      include: { product: true, cutOrders: true },
    });
    res.status(201).json(created);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST create cut order
productionRouter.post('/cut-orders', async (req, res) => {
  try {
    const { cutCode, productionOrderId, skuId, sewingLineId, fabricRollCode, targetCutQty } = req.body;
    if (!productionOrderId || !skuId || !targetCutQty) {
      return res.status(400).json({ error: 'Thiếu thông tin lệnh cắt' });
    }
    const created = await prisma.cutOrder.create({
      data: {
        cutCode: cutCode || `LC-${String(Date.now()).slice(-4)}`,
        productionOrderId: Number(productionOrderId),
        skuId: Number(skuId),
        sewingLineId: sewingLineId ? Number(sewingLineId) : null,
        fabricRollCode: fabricRollCode || 'VAI-01',
        targetCutQty: Number(targetCutQty),
        status: 'CUTTING',
      },
      include: { sku: { include: { product: true } }, sewingLine: true },
    });
    res.status(201).json(created);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST Thực cắt (Phòng cắt): increases actualCutQty AND increases SEMI_FINISHED inventory at PHONG_CAT
productionRouter.post('/actual-cut', async (req, res) => {
  try {
    const { cutOrderId, addQty, fabricRollCode } = req.body;
    const qty = Number(addQty);
    if (!cutOrderId || !qty || qty <= 0) {
      return res.status(400).json({ error: 'Số lượng thực cắt phải lớn hơn 0' });
    }
    const cutOrder = await prisma.cutOrder.findUnique({
      where: { id: Number(cutOrderId) },
      include: { sku: { include: { product: true } } },
    });
    if (!cutOrder) return res.status(404).json({ error: 'Không tìm thấy lệnh cắt' });

    const phongCat = await prisma.department.findUnique({ where: { code: 'PHONG_CAT' } });
    if (!phongCat) return res.status(404).json({ error: 'Không tìm thấy trạm Phòng cắt' });

    const updatedCut = await prisma.cutOrder.update({
      where: { id: cutOrder.id },
      data: {
        actualCutQty: { increment: qty },
        fabricRollCode: fabricRollCode || cutOrder.fabricRollCode,
        status: cutOrder.actualCutQty + qty >= cutOrder.targetCutQty ? 'SEWING' : 'CUTTING',
      },
      include: { sku: { include: { product: true } }, sewingLine: true },
    });

    // Increase SEMI_FINISHED inventory at PHONG_CAT
    await prisma.inventory.upsert({
      where: {
        deptId_skuId_itemType_partName: {
          deptId: phongCat.id,
          skuId: cutOrder.skuId,
          itemType: 'SEMI_FINISHED',
          partName: 'FULL_SET',
        },
      },
      update: { quantity: { increment: qty } },
      create: {
        deptId: phongCat.id,
        skuId: cutOrder.skuId,
        itemType: 'SEMI_FINISHED',
        partName: 'FULL_SET',
        quantity: qty,
      },
    });

    await prisma.activityLog.create({
      data: {
        action: 'ACTUAL_CUT',
        deptCode: 'PHONG_CAT',
        actorRole: 'Trưởng cắt',
        message: `Thực cắt +${qty} BTP ${cutOrder.sku.product.productCode} (${cutOrder.sku.color}/${cutOrder.sku.size}) theo cây vải ${updatedCut.fabricRollCode}. Tồn BTP Phòng cắt đã tăng +${qty}.`,
        severity: 'SUCCESS',
      },
    });

    res.json({ cutOrder: updatedCut, addedToPhongCat: qty });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// GET sewing lines with their parts & cut orders
productionRouter.get('/sewing-lines', async (_req, res) => {
  try {
    const lines = await prisma.sewingLine.findMany({
      include: {
        inventories: {
          include: { sku: { include: { product: true } } },
        },
        cutOrders: {
          include: { sku: { include: { product: true } }, productionOrder: true },
        },
      },
      orderBy: { id: 'asc' },
    });
    res.json(lines);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST create sewing line
productionRouter.post('/sewing-lines', async (req, res) => {
  try {
    const { code, name, isSubcontract, capacity } = req.body;
    const created = await prisma.sewingLine.create({
      data: {
        code: code || `TO_${Date.now().toString().slice(-3)}`,
        name: name || 'Tổ may mới',
        isSubcontract: Boolean(isSubcontract),
        capacity: Number(capacity) || 100,
      },
    });
    res.status(201).json(created);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE sewing line
productionRouter.delete('/sewing-lines/:id', async (req, res) => {
  try {
    await prisma.sewingLine.delete({ where: { id: Number(req.params.id) } });
    res.json({ deleted: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST Kho BTP cấp đủ bộ (hoặc cấp bổ sung mảnh) cho Tổ may + In tem QR
productionRouter.post('/issue-to-line', async (req, res) => {
  try {
    const { sewingLineId, skuId, quantity, parts } = req.body;
    const qty = Number(quantity);
    if (!sewingLineId || !skuId || !qty || qty <= 0) {
      return res.status(400).json({ error: 'Thiếu tổ may, SKU hoặc số lượng cấp' });
    }
    const sku = await prisma.sku.findUnique({
      where: { id: Number(skuId) },
      include: { product: true },
    });
    const line = await prisma.sewingLine.findUnique({ where: { id: Number(sewingLineId) } });
    if (!sku || !line) return res.status(404).json({ error: 'Không tìm thấy SKU hoặc Tổ may' });

    const requiredParts: string[] =
      Array.isArray(parts) && parts.length > 0
        ? parts
        : (() => {
            try { return JSON.parse(sku.product.requiredParts); } catch { return ['Thân chính', 'Lót', 'Phối', 'Chi tiết gia công']; }
          })();

    for (const partName of requiredParts) {
      await prisma.sewingLinePart.upsert({
        where: {
          sewingLineId_skuId_partName: {
            sewingLineId: line.id,
            skuId: sku.id,
            partName,
          },
        },
        update: { quantity: { increment: qty } },
        create: {
          sewingLineId: line.id,
          skuId: sku.id,
          partName,
          quantity: qty,
        },
      });
    }

    // Also reflect SEMI_FINISHED at XUONG_MAY and deduct from KHO_BTP if available
    const khoBtp = await prisma.department.findUnique({ where: { code: 'KHO_BTP' } });
    const xuongMay = await prisma.department.findUnique({ where: { code: 'XUONG_MAY' } });
    if (khoBtp) {
      const existing = await prisma.inventory.findUnique({
        where: {
          deptId_skuId_itemType_partName: {
            deptId: khoBtp.id,
            skuId: sku.id,
            itemType: 'SEMI_FINISHED',
            partName: 'FULL_SET',
          },
        },
      });
      if (existing && existing.quantity >= qty) {
        await prisma.inventory.update({
          where: { id: existing.id },
          data: { quantity: { decrement: qty } },
        });
      }
    }
    if (xuongMay) {
      await prisma.inventory.upsert({
        where: {
          deptId_skuId_itemType_partName: {
            deptId: xuongMay.id,
            skuId: sku.id,
            itemType: 'SEMI_FINISHED',
            partName: 'FULL_SET',
          },
        },
        update: { quantity: { increment: qty } },
        create: {
          deptId: xuongMay.id,
          skuId: sku.id,
          itemType: 'SEMI_FINISHED',
          partName: 'FULL_SET',
          quantity: qty,
        },
      });
    }

    await prisma.activityLog.create({
      data: {
        action: 'ISSUE_BTP_QR',
        deptCode: 'KHO_BTP',
        actorRole: 'Trưởng kho',
        message: `Cấp ${qty} bộ (${requiredParts.join(', ')}) cho ${line.name} & in ${qty} tem QR (${sku.qrCode}).`,
        severity: 'SUCCESS',
      },
    });

    res.json({
      success: true,
      qrPrinted: qty,
      qrCode: sku.qrCode,
      partsIssued: requiredParts,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST Báo may xong (Xưởng may): STRICT VALIDATION — blocks if missing any required part!
productionRouter.post('/sewing-complete', async (req, res) => {
  try {
    const { sewingLineId, skuId, quantity } = req.body;
    const qty = Number(quantity);
    if (!sewingLineId || !skuId || !qty || qty <= 0) {
      return res.status(400).json({ error: 'Số lượng báo may xong phải lớn hơn 0' });
    }

    const line = await prisma.sewingLine.findUnique({ where: { id: Number(sewingLineId) } });
    const sku = await prisma.sku.findUnique({
      where: { id: Number(skuId) },
      include: { product: true },
    });
    if (!line || !sku) return res.status(404).json({ error: 'Không tìm thấy tổ may hoặc SKU' });

    const requiredParts: string[] = (() => {
      try { return JSON.parse(sku.product.requiredParts); } catch { return ['Thân chính', 'Lót', 'Phối', 'Chi tiết gia công']; }
    })();

    const lineParts = await prisma.sewingLinePart.findMany({
      where: { sewingLineId: line.id, skuId: sku.id },
    });

    const missingParts: Array<{ partName: string; available: number; required: number }> = [];
    for (const partName of requiredParts) {
      const found = lineParts.find((p) => p.partName === partName);
      const avail = found ? found.quantity : 0;
      if (avail < qty) {
        missingParts.push({ partName, available: avail, required: qty });
      }
    }

    if (missingParts.length > 0) {
      const detail = missingParts
        .map((m) => `${m.partName} (có ${m.available}/${m.required})`)
        .join(', ');
      await prisma.activityLog.create({
        data: {
          action: 'SEWING_BLOCKED',
          deptCode: 'XUONG_MAY',
          actorRole: 'Trưởng may',
          message: `CHẶN BÁO MAY XONG tại ${line.name} (${sku.product.productCode} ${sku.size}): Thiếu mảnh bán thành phẩm — ${detail}.`,
          severity: 'ERROR',
        },
      });
      return res.status(422).json({
        error: `Không thể báo may xong! ${line.name} chưa nhận đủ mảnh bán thành phẩm: ${detail}.`,
        missingParts,
      });
    }

    // All parts sufficient -> deduct parts from line, deduct SEMI_FINISHED and add FINISHED at XUONG_MAY
    const xuongMay = await prisma.department.findUnique({ where: { code: 'XUONG_MAY' } });
    await prisma.$transaction(async (tx) => {
      for (const partName of requiredParts) {
        await tx.sewingLinePart.update({
          where: {
            sewingLineId_skuId_partName: {
              sewingLineId: line.id,
              skuId: sku.id,
              partName,
            },
          },
          data: { quantity: { decrement: qty } },
        });
      }

      if (xuongMay) {
        const semi = await tx.inventory.findUnique({
          where: {
            deptId_skuId_itemType_partName: {
              deptId: xuongMay.id,
              skuId: sku.id,
              itemType: 'SEMI_FINISHED',
              partName: 'FULL_SET',
            },
          },
        });
        if (semi) {
          await tx.inventory.update({
            where: { id: semi.id },
            data: { quantity: Math.max(0, semi.quantity - qty) },
          });
        }
        await tx.inventory.upsert({
          where: {
            deptId_skuId_itemType_partName: {
              deptId: xuongMay.id,
              skuId: sku.id,
              itemType: 'FINISHED',
              partName: 'FULL_SET',
            },
          },
          update: { quantity: { increment: qty } },
          create: {
            deptId: xuongMay.id,
            skuId: sku.id,
            itemType: 'FINISHED',
            partName: 'FULL_SET',
            quantity: qty,
          },
        });
      }

      // Update cut order progress if linked
      const matchingCut = await tx.cutOrder.findFirst({
        where: { sewingLineId: line.id, skuId: sku.id },
      });
      if (matchingCut) {
        await tx.cutOrder.update({
          where: { id: matchingCut.id },
          data: { sewnQty: { increment: qty } },
        });
      }
    });

    await prisma.activityLog.create({
      data: {
        action: 'SEWING_COMPLETE',
        deptCode: 'XUONG_MAY',
        actorRole: 'Trưởng may',
        message: `${line.name} báo may xong +${qty} thành phẩm ${sku.product.productCode} (${sku.color}/${sku.size}). Tự động trừ BTP & cộng tồn TP.`,
        severity: 'SUCCESS',
      },
    });

    res.json({ success: true, completedQty: qty, lineName: line.name });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
