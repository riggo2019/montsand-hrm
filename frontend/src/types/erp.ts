export type ErpStatus = 'FULL_ERP' | 'PARTIAL_ERP' | 'NO_ERP';
export type BlockType = 'PRODUCTION' | 'WAREHOUSE_STORE' | 'NO_ERP_BLOCK';
export type ErpRole =
  | 'Quản trị viên'
  | 'Trưởng cắt'
  | 'Trưởng kiểm'
  | 'Trưởng kho'
  | 'Trưởng may'
  | 'Điểm nhận';

export const ERP_ROLES: ErpRole[] = [
  'Quản trị viên',
  'Trưởng cắt',
  'Trưởng kiểm',
  'Trưởng kho',
  'Trưởng may',
  'Điểm nhận',
];

export interface Product {
  id: number;
  productCode: string;
  name: string;
  category: string;
  requiredParts: string[];
  skus: Sku[];
}

export interface Sku {
  id: number;
  productId: number;
  color: string;
  size: string;
  qrCode: string;
  product?: Product;
}

export interface InventoryItem {
  id: number;
  deptId: number;
  skuId: number;
  itemType: 'SEMI_FINISHED' | 'FINISHED' | 'DEFECTIVE';
  partName: string;
  quantity: number;
  dept?: Department;
  sku: Sku & { product: Product };
}

export interface Department {
  id: number;
  code: string;
  name: string;
  subtitle: string;
  block: BlockType;
  erpStatus: ErpStatus;
  erpRole: string | null;
  description: string;
  tasks: string[];
  posX: number;
  posY: number;
  staffCount: number;
  inventories: InventoryItem[];
  inventorySummary: {
    semiFinishedQty: number;
    finishedQty: number;
    defectiveQty: number;
    totalQty: number;
  };
  pendingIncomingCount: number;
  pendingOutgoingCount: number;
}

export interface DepartmentFlow {
  id: number;
  fromDeptId: number;
  toDeptId: number;
  flowType: 'MAIN_PRODUCTION' | 'SUBCONTRACT' | 'FINISHED_GOODS_4_STEPS' | 'OFFLINE_PAPER';
  label: string;
  fromDept?: Department;
  toDept?: Department;
}

export interface SewingLinePart {
  id: number;
  sewingLineId: number;
  skuId: number;
  partName: string;
  quantity: number;
  sku: Sku & { product: Product };
}

export interface CutOrder {
  id: number;
  cutCode: string;
  productionOrderId: number;
  skuId: number;
  sewingLineId: number | null;
  fabricRollCode: string;
  targetCutQty: number;
  actualCutQty: number;
  sewnQty: number;
  status: string;
  sku: Sku & { product: Product };
  sewingLine?: SewingLine | null;
  productionOrder?: ProductionOrder;
}

export interface ProductionOrder {
  id: number;
  orderCode: string;
  productId: number;
  targetQty: number;
  status: string;
  product: Product;
  cutOrders: CutOrder[];
}

export interface SewingLine {
  id: number;
  code: string;
  name: string;
  isSubcontract: boolean;
  capacity: number;
  status: string;
  inventories: SewingLinePart[];
  cutOrders: CutOrder[];
}

export interface SlipItem {
  skuId: number;
  qrCode: string;
  productCode: string;
  productName: string;
  color: string;
  size: string;
  itemType: 'SEMI_FINISHED' | 'FINISHED' | 'DEFECTIVE';
  partName: string;
  sentQty: number;
  actualQty: number | null;
}

export interface TransferSlip {
  id: number;
  slipCode: string;
  fromDeptId: number;
  toDeptId: number;
  slipType: 'STANDARD' | 'SUBCONTRACT_STEP' | 'STORE_EXPORT' | 'FINISHED_GOODS_4_STEPS';
  stepNumber: number | null;
  items: SlipItem[];
  backorderIds: number[];
  note: string;
  status: 'IN_TRANSIT' | 'RECEIVED' | 'DISCREPANCY';
  createdAt: string;
  confirmedAt: string | null;
  fromDept: Department;
  toDept: Department;
  discrepancies?: DiscrepancyLog[];
}

export interface DiscrepancyLog {
  id: number;
  slipId: number;
  fromDeptId: number;
  toDeptId: number;
  skuId: number | null;
  skuLabel: string;
  sentQty: number;
  actualQty: number;
  diffQty: number;
  status: 'OPEN' | 'RESOLVED';
  resolution: string;
  createdAt: string;
  slip?: TransferSlip;
  fromDept?: Department;
  toDept?: Department;
}

export interface Backorder {
  id: number;
  orderCode: string;
  customerName: string;
  storeDeptId: number;
  storeBranch: string;
  skuId: number;
  quantity: number;
  status: 'WAITING' | 'READY_TO_SHIP' | 'FULFILLED';
  khoTongAvailable?: number;
  createdAt: string;
  storeDept?: Department;
  sku: Sku & { product: Product };
}

export interface ActivityLog {
  id: number;
  action: string;
  deptCode: string;
  actorRole: string;
  message: string;
  severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  createdAt: string;
}

export interface ReportsOverview {
  productionProgress: Array<{
    id: number;
    cutCode: string;
    orderCode: string;
    productCode: string;
    productName: string;
    color: string;
    size: string;
    fabricRollCode: string;
    sewingLineName: string;
    targetCutQty: number;
    actualCutQty: number;
    cutShortage: number;
    sewnQty: number;
    sewPercent: number;
    isCutShort: boolean;
    isSlowSewing: boolean;
  }>;
  stockMovement: Array<{
    id: number;
    deptName: string;
    deptCode: string;
    productCode: string;
    skuLabel: string;
    qrCode: string;
    itemType: string;
    totalIn: number;
    totalOut: number;
    currentStock: number;
  }>;
  discrepancies: DiscrepancyLog[];
  backorders: Backorder[];
  storeExports: Array<{
    id: number;
    slipCode: string;
    fromDept: string;
    toDept: string;
    status: string;
    note: string;
    items: SlipItem[];
    backorderIds: number[];
    createdAt: string;
    confirmedAt: string | null;
  }>;
}

export interface QrLookupResult {
  sku: {
    id: number;
    qrCode: string;
    color: string;
    size: string;
    productCode: string;
    productName: string;
  };
  locations: Array<{
    deptId: number;
    deptCode: string;
    deptName: string;
    itemType: string;
    partName: string;
    quantity: number;
  }>;
  totalStock: number;
  backorders: Backorder[];
  recentTransfers: Array<{
    id: number;
    slipCode: string;
    fromDept: string;
    toDept: string;
    status: string;
    slipType: string;
    createdAt: string;
    confirmedAt: string | null;
    items: SlipItem[];
  }>;
}
