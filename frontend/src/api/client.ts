import type {
  ActivityLog,
  Backorder,
  Department,
  DepartmentFlow,
  Product,
  ProductionOrder,
  QrLookupResult,
  ReportsOverview,
  SewingLine,
  Sku,
  TransferSlip,
} from '../types/erp';

const BASE =
  typeof window !== 'undefined' && window.location.port === '5173'
    ? '/api'
    : 'http://localhost:4000/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  // System
  resetDemo: () => request<{ success: boolean; message: string }>('/reset', { method: 'POST' }),
  getActivity: () => request<ActivityLog[]>('/activity'),

  // Departments & Flows
  getDepartments: () => request<Department[]>('/departments'),
  createDepartment: (payload: Partial<Department>) =>
    request<Department>('/departments', { method: 'POST', body: JSON.stringify(payload) }),
  updateDepartment: (id: number, payload: Partial<Department>) =>
    request<Department>(`/departments/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteDepartment: (id: number) =>
    request<{ deleted: boolean }>(`/departments/${id}`, { method: 'DELETE' }),
  savePositions: (positions: Array<{ id: number; posX: number; posY: number }>) =>
    request<{ updated: number }>('/departments/positions', {
      method: 'PATCH',
      body: JSON.stringify({ positions }),
    }),

  getFlows: () => request<DepartmentFlow[]>('/flows'),
  createFlow: (payload: { fromDeptId: number; toDeptId: number; flowType: string; label: string }) =>
    request<DepartmentFlow>('/flows', { method: 'POST', body: JSON.stringify(payload) }),
  deleteFlow: (id: number) => request<{ deleted: boolean }>(`/flows/${id}`, { method: 'DELETE' }),

  // Products, SKUs & QR
  getProducts: () => request<Product[]>('/products'),
  getSkus: () => request<Sku[]>('/products/skus'),
  createProduct: (payload: { productCode: string; name: string; category?: string; requiredParts?: string[] }) =>
    request<Product>('/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id: number, payload: Partial<Product>) =>
    request<Product>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteProduct: (id: number) => request<{ deleted: boolean }>(`/products/${id}`, { method: 'DELETE' }),
  createSku: (payload: { productId: number; color: string; size: string; qrCode?: string }) =>
    request<Sku>('/products/skus', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSku: (id: number) => request<{ deleted: boolean }>(`/products/skus/${id}`, { method: 'DELETE' }),
  lookupQr: (code: string) => request<QrLookupResult>(`/products/qr/${encodeURIComponent(code)}`),

  // Production & Sewing Lines
  getProductionOrders: () => request<ProductionOrder[]>('/production/orders'),
  createProductionOrder: (payload: { orderCode?: string; productId: number; targetQty: number }) =>
    request<ProductionOrder>('/production/orders', { method: 'POST', body: JSON.stringify(payload) }),
  createCutOrder: (payload: {
    cutCode?: string;
    productionOrderId: number;
    skuId: number;
    sewingLineId?: number | null;
    fabricRollCode?: string;
    targetCutQty: number;
  }) => request('/production/cut-orders', { method: 'POST', body: JSON.stringify(payload) }),
  submitActualCut: (payload: { cutOrderId: number; addQty: number; fabricRollCode?: string }) =>
    request('/production/actual-cut', { method: 'POST', body: JSON.stringify(payload) }),
  getSewingLines: () => request<SewingLine[]>('/production/sewing-lines'),
  createSewingLine: (payload: { code?: string; name: string; isSubcontract?: boolean; capacity?: number }) =>
    request<SewingLine>('/production/sewing-lines', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSewingLine: (id: number) =>
    request<{ deleted: boolean }>(`/production/sewing-lines/${id}`, { method: 'DELETE' }),
  issueToLine: (payload: { sewingLineId: number; skuId: number; quantity: number; parts?: string[] }) =>
    request<{ success: boolean; qrPrinted: number; qrCode: string; partsIssued: string[] }>(
      '/production/issue-to-line',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  reportSewingComplete: (payload: { sewingLineId: number; skuId: number; quantity: number }) =>
    request<{ success: boolean; completedQty: number; lineName: string }>('/production/sewing-complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Inventory operations
  upsertInventory: (payload: {
    deptId: number;
    skuId: number;
    itemType: string;
    partName?: string;
    quantity: number;
  }) => request('/inventory', { method: 'PUT', body: JSON.stringify(payload) }),
  changeSize: (payload: {
    deptId: number;
    fromSkuId: number;
    toSkuId: number;
    itemType?: string;
    quantity: number;
    actorRole?: string;
  }) => request('/inventory/change-size', { method: 'POST', body: JSON.stringify(payload) }),
  markDefective: (payload: {
    deptId: number;
    skuId: number;
    fromItemType?: string;
    quantity: number;
    reason?: string;
  }) => request('/inventory/mark-defective', { method: 'POST', body: JSON.stringify(payload) }),
  scrapDefective: (payload: {
    inventoryId: number;
    quantity: number;
    actorRole: string;
    reason?: string;
  }) => request('/inventory/scrap-defective', { method: 'POST', body: JSON.stringify(payload) }),

  // 3-Beat Transfer Slips
  getTransfers: () => request<TransferSlip[]>('/transfers'),
  createTransfer: (payload: {
    fromDeptId: number;
    toDeptId: number;
    slipType?: string;
    stepNumber?: number | null;
    items: Array<{ skuId: number; itemType: string; partName?: string; sentQty: number }>;
    backorderIds?: number[];
    note?: string;
  }) => request<TransferSlip>('/transfers', { method: 'POST', body: JSON.stringify(payload) }),
  confirmTransfer: (
    id: number,
    payload: { actualCounts?: Array<{ skuId: number; actualQty: number }>; actualQty?: number }
  ) =>
    request<TransferSlip & { hasDiscrepancy: boolean }>(`/transfers/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runDemoDiscrepancy: () =>
    request<{ slip: TransferSlip; expectedActualQty: number }>('/transfers/demo-discrepancy', {
      method: 'POST',
    }),

  // Backorders
  getBackorders: () => request<Backorder[]>('/backorders'),
  createBackorder: (payload: {
    customerName: string;
    storeBranch?: string;
    skuId: number;
    quantity: number;
  }) => request<Backorder>('/backorders', { method: 'POST', body: JSON.stringify(payload) }),
  deleteBackorder: (id: number) => request<{ deleted: boolean }>(`/backorders/${id}`, { method: 'DELETE' }),

  // Reports (5 tables)
  getReportsOverview: () => request<ReportsOverview>('/reports/overview'),
  resolveDiscrepancy: (id: number, resolution: string) =>
    request(`/reports/discrepancies/${id}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify({ resolution }),
    }),
};
