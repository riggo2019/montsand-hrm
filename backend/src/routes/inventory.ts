import { Router } from 'express';
import { prisma } from '../db.js';

export const inventoryRouter = Router();

// GET all inventories
inventoryRouter.get('/', async (req, res) => {
  try {
    const deptId = req.query.deptId ? Number(req.query.deptId) : undefined;
    const inventories = await prisma.inventory.findMany({
      where: deptId ? { deptId } : undefined,
      include: {
        dept: true,
        sku: { include: { product: true } },
      },
      orderBy: [{ deptId: 'asc' }, { skuId: 'asc' }],
    });
    res.json(inventories);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PUT / upsert inventory directly (Admin CRUD)
inventoryRouter.put('/', async (req, res) => {
  try {
    const { deptId, skuId, itemType, partName, quantity } = req.body;
    if (!deptId || !skuId || !itemType) {
      return res.status(400).json({ error: 'Thiếu deptId, skuId hoặc itemType' });
    }
    const updated = await prisma.inventory.upsert({
      where: {
        deptId_skuId_itemType_partName: {
          deptId: Number(deptId),
          skuId: Number(skuId),
          itemType,
          partName: partName || 'FULL_SET',
        },
      },
      update: { quantity: Math.max(0, Number(quantity)) },
      create: {
        deptId: Number(deptId),
        skuId: Number(skuId),
        itemType,
        partName: partName || 'FULL_SET',
        quantity: Math.max(0, Number(quantity)),
      },
      include: { dept: true, sku: { include: { product: true } } },
    });
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST Đổi size (QC / Kho tổng)
inventoryRouter.post('/change-size', async (req, res) => {
  try {
    const { deptId, fromSkuId, toSkuId, itemType, quantity, actorRole } = req.body;
    const qty = Number(quantity);
    if (!deptId || !fromSkuId || !toSkuId || !qty || qty <= 0) {
      return res.status(400).json({ error: 'Thiếu thông tin đổi size' });
    }
    if (Number(fromSkuId) === Number(toSkuId)) {
      return res.status(400).json({ error: 'Size nguồn và size đích phải khác nhau' });
    }

    const type = itemType || 'FINISHED';
    const src = await prisma.inventory.findUnique({
      where: {
        deptId_skuId_itemType_partName: {
          deptId: Number(deptId),
          skuId: Number(fromSkuId),
          itemType: type,
          partName: 'FULL_SET',
        },
      },
      include: { dept: true, sku: { include: { product: true } } },
    });
    if (!src || src.quantity < qty) {
      return res.status(400).json({ error: 'Không đủ tồn kho để đổi size' });
    }

    const toSku = await prisma.sku.findUnique({
      where: { id: Number(toSkuId) },
      include: { product: true },
    });
    if (!toSku) return res.status(404).json({ error: 'Không tìm thấy SKU đích' });

    await prisma.$transaction([
      prisma.inventory.update({
        where: { id: src.id },
        data: { quantity: { decrement: qty } },
      }),
      prisma.inventory.upsert({
        where: {
          deptId_skuId_itemType_partName: {
            deptId: Number(deptId),
            skuId: Number(toSkuId),
            itemType: type,
            partName: 'FULL_SET',
          },
        },
        update: { quantity: { increment: qty } },
        create: {
          deptId: Number(deptId),
          skuId: Number(toSkuId),
          itemType: type,
          partName: 'FULL_SET',
          quantity: qty,
        },
      }),
    ]);

    await prisma.activityLog.create({
      data: {
        action: 'CHANGE_SIZE',
        deptCode: src.dept.code,
        actorRole: actorRole || 'Trưởng kiểm',
        message: `Đổi size ${qty} chiếc ${src.sku.product.productCode} từ size ${src.sku.size} → size ${toSku.size} tại ${src.dept.name}.`,
        severity: 'INFO',
      },
    });

    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST QC tách hàng lỗi sang Kho lỗi (DEFECTIVE)
inventoryRouter.post('/mark-defective', async (req, res) => {
  try {
    const { deptId, skuId, fromItemType, quantity, reason } = req.body;
    const qty = Number(quantity);
    if (!deptId || !skuId || !qty || qty <= 0) {
      return res.status(400).json({ error: 'Thiếu thông tin tách hàng lỗi' });
    }
    const src = await prisma.inventory.findUnique({
      where: {
        deptId_skuId_itemType_partName: {
          deptId: Number(deptId),
          skuId: Number(skuId),
          itemType: fromItemType || 'FINISHED',
          partName: 'FULL_SET',
        },
      },
      include: { dept: true, sku: { include: { product: true } } },
    });
    if (!src || src.quantity < qty) {
      return res.status(400).json({ error: 'Tồn kho không đủ để tách hàng lỗi' });
    }

    await prisma.$transaction([
      prisma.inventory.update({
        where: { id: src.id },
        data: { quantity: { decrement: qty } },
      }),
      prisma.inventory.upsert({
        where: {
          deptId_skuId_itemType_partName: {
            deptId: Number(deptId),
            skuId: Number(skuId),
            itemType: 'DEFECTIVE',
            partName: 'FULL_SET',
          },
        },
        update: { quantity: { increment: qty } },
        create: {
          deptId: Number(deptId),
          skuId: Number(skuId),
          itemType: 'DEFECTIVE',
          partName: 'FULL_SET',
          quantity: qty,
        },
      }),
    ]);

    await prisma.activityLog.create({
      data: {
        action: 'MARK_DEFECTIVE',
        deptCode: src.dept.code,
        actorRole: 'Trưởng kiểm',
        message: `QC tách ${qty} chiếc lỗi ${src.sku.product.productCode} (${src.sku.size}) sang Kho lỗi. Lý do: ${reason || 'Lỗi đường may/vải'}.`,
        severity: 'WARNING',
      },
    });

    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST Duyệt hủy hàng lỗi (CHỈ Quản trị viên)
inventoryRouter.post('/scrap-defective', async (req, res) => {
  try {
    const { inventoryId, quantity, actorRole, reason } = req.body;
    if (actorRole !== 'Quản trị viên') {
      return res.status(403).json({
        error: 'Từ chối quyền! Chỉ vai trò "Quản trị viên" (Điều hành sản xuất) mới được duyệt hủy hàng lỗi.',
      });
    }
    const qty = Number(quantity);
    const inv = await prisma.inventory.findUnique({
      where: { id: Number(inventoryId) },
      include: { dept: true, sku: { include: { product: true } } },
    });
    if (!inv || inv.itemType !== 'DEFECTIVE') {
      return res.status(404).json({ error: 'Không tìm thấy bản ghi hàng lỗi' });
    }
    if (!qty || qty <= 0 || qty > inv.quantity) {
      return res.status(400).json({ error: `Số lượng hủy không hợp lệ (tối đa ${inv.quantity})` });
    }

    const updated = await prisma.inventory.update({
      where: { id: inv.id },
      data: { quantity: { decrement: qty } },
    });

    await prisma.activityLog.create({
      data: {
        action: 'SCRAP_DEFECTIVE',
        deptCode: 'DIEU_HANH_SX',
        actorRole: 'Quản trị viên',
        message: `Quản trị viên duyệt HỦY ${qty} chiếc hàng lỗi ${inv.sku.product.productCode} (${inv.sku.color}/${inv.sku.size}). Đã trừ khỏi tồn DB. Lý do: ${reason || 'Không thể sửa chữa'}.`,
        severity: 'WARNING',
      },
    });

    res.json({ success: true, remaining: updated.quantity });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
