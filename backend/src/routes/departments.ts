import { Router } from 'express';
import { prisma } from '../db.js';

export const departmentsRouter = Router();

// GET all departments with inventory summary & pending incoming slips count
departmentsRouter.get('/', async (_req, res) => {
  try {
    const depts = await prisma.department.findMany({
      include: {
        inventories: {
          include: { sku: { include: { product: true } } },
        },
        receivedSlips: {
          where: { status: 'IN_TRANSIT' },
        },
        sentSlips: {
          where: { status: 'IN_TRANSIT' },
        },
      },
      orderBy: { id: 'asc' },
    });

    const formatted = depts.map((d) => {
      const semiFinishedQty = d.inventories
        .filter((i) => i.itemType === 'SEMI_FINISHED')
        .reduce((sum, i) => sum + i.quantity, 0);
      const finishedQty = d.inventories
        .filter((i) => i.itemType === 'FINISHED')
        .reduce((sum, i) => sum + i.quantity, 0);
      const defectiveQty = d.inventories
        .filter((i) => i.itemType === 'DEFECTIVE')
        .reduce((sum, i) => sum + i.quantity, 0);
      return {
        ...d,
        tasks: (() => {
          try { return JSON.parse(d.tasks); } catch { return []; }
        })(),
        inventorySummary: {
          semiFinishedQty,
          finishedQty,
          defectiveQty,
          totalQty: semiFinishedQty + finishedQty + defectiveQty,
        },
        pendingIncomingCount: d.receivedSlips.length,
        pendingOutgoingCount: d.sentSlips.length,
      };
    });

    res.json(formatted);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST create department
departmentsRouter.post('/', async (req, res) => {
  try {
    const { code, name, subtitle, block, erpStatus, erpRole, description, tasks, posX, posY, staffCount } = req.body;
    if (!code || !name || !block || !erpStatus) {
      return res.status(400).json({ error: 'Thiếu thông tin bắt buộc (code, name, block, erpStatus)' });
    }
    const created = await prisma.department.create({
      data: {
        code: String(code).toUpperCase().replace(/\s+/g, '_'),
        name,
        subtitle: subtitle || '',
        block,
        erpStatus,
        erpRole: erpStatus === 'NO_ERP' ? null : (erpRole || null),
        description: description || '',
        tasks: JSON.stringify(Array.isArray(tasks) ? tasks : []),
        posX: typeof posX === 'number' ? posX : 120,
        posY: typeof posY === 'number' ? posY : 120,
        staffCount: Number(staffCount) || 3,
      },
    });
    await prisma.activityLog.create({
      data: {
        action: 'DEPT_CREATE',
        deptCode: created.code,
        actorRole: 'Quản trị viên',
        message: `Thêm phòng ban mới: ${created.name} (${created.erpStatus})`,
        severity: 'INFO',
      },
    });
    res.status(201).json({ ...created, tasks: JSON.parse(created.tasks) });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH batch update node positions (Diagram drag & drop save)
departmentsRouter.patch('/positions', async (req, res) => {
  try {
    const updates: Array<{ id: number; posX: number; posY: number }> = req.body.positions || [];
    await prisma.$transaction(
      updates.map((u) =>
        prisma.department.update({
          where: { id: Number(u.id) },
          data: { posX: Number(u.posX), posY: Number(u.posY) },
        })
      )
    );
    res.json({ updated: updates.length });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// PUT update department
departmentsRouter.put('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, subtitle, block, erpStatus, erpRole, description, tasks, posX, posY, staffCount } = req.body;
    const data: any = {};
    if (name !== undefined) data.name = name;
    if (subtitle !== undefined) data.subtitle = subtitle;
    if (block !== undefined) data.block = block;
    if (erpStatus !== undefined) {
      data.erpStatus = erpStatus;
      if (erpStatus === 'NO_ERP') data.erpRole = null;
    }
    if (erpRole !== undefined && data.erpStatus !== 'NO_ERP') data.erpRole = erpRole || null;
    if (description !== undefined) data.description = description;
    if (tasks !== undefined) data.tasks = JSON.stringify(Array.isArray(tasks) ? tasks : []);
    if (posX !== undefined) data.posX = Number(posX);
    if (posY !== undefined) data.posY = Number(posY);
    if (staffCount !== undefined) data.staffCount = Number(staffCount);

    const updated = await prisma.department.update({ where: { id }, data });
    res.json({ ...updated, tasks: JSON.parse(updated.tasks) });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE department
departmentsRouter.delete('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await prisma.department.delete({ where: { id } });
    res.json({ deleted: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Flows CRUD
export const flowsRouter = Router();

flowsRouter.get('/', async (_req, res) => {
  try {
    const flows = await prisma.departmentFlow.findMany({
      include: { fromDept: true, toDept: true },
      orderBy: { id: 'asc' },
    });
    res.json(flows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

flowsRouter.post('/', async (req, res) => {
  try {
    const { fromDeptId, toDeptId, flowType, label } = req.body;
    if (!fromDeptId || !toDeptId) {
      return res.status(400).json({ error: 'Thiếu phòng ban nguồn hoặc đích' });
    }
    const created = await prisma.departmentFlow.create({
      data: {
        fromDeptId: Number(fromDeptId),
        toDeptId: Number(toDeptId),
        flowType: flowType || 'MAIN_PRODUCTION',
        label: label || 'Luồng chuyển giao',
      },
      include: { fromDept: true, toDept: true },
    });
    res.status(201).json(created);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

flowsRouter.delete('/:id', async (req, res) => {
  try {
    await prisma.departmentFlow.delete({ where: { id: Number(req.params.id) } });
    res.json({ deleted: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
