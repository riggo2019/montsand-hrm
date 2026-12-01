import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { prisma } from './db.js';
import { seedDatabase } from './seed.js';
import { departmentsRouter, flowsRouter } from './routes/departments.js';
import { productsRouter } from './routes/products.js';
import { productionRouter } from './routes/production.js';
import { inventoryRouter } from './routes/inventory.js';
import { transfersRouter } from './routes/transfers.js';
import { backordersRouter } from './routes/backorders.js';
import { reportsRouter } from './routes/reports.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'garment-erp-simulation-api' });
});

// Reset database to default demo seed data
app.post('/api/reset', async (_req, res) => {
  try {
    const result = await seedDatabase();
    res.json({ success: true, message: 'Đã khôi phục dữ liệu mẫu mặc định', ...result });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Activity logs feed
app.get('/api/activity', async (_req, res) => {
  try {
    const logs = await prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.use('/api/departments', departmentsRouter);
app.use('/api/flows', flowsRouter);
app.use('/api/products', productsRouter);
app.use('/api/production', productionRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/transfers', transfersRouter);
app.use('/api/backorders', backordersRouter);
app.use('/api/reports', reportsRouter);

const PORT = Number(process.env.PORT) || 4000;

async function start() {
  const count = await prisma.department.count();
  if (count === 0) {
    console.log('Database empty — seeding initial 19 departments & sample ERP data...');
    await seedDatabase();
  }
  app.listen(PORT, () => {
    console.log(`Garment ERP Backend running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
