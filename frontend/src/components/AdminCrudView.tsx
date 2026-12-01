import React, { useState } from 'react';
import {
  Building2,
  Package,
  Scissors,
  Users,
  ShoppingBag,
  Plus,
  Trash2,
  Database,
  Save,
} from 'lucide-react';
import type {
  Backorder,
  Department,
  Product,
  ProductionOrder,
  SewingLine,
  Sku,
} from '../types/erp';
import { ERP_ROLES } from '../types/erp';
import { api } from '../api/client';

interface Props {
  departments: Department[];
  products: Product[];
  skus: Sku[];
  sewingLines: SewingLine[];
  productionOrders: ProductionOrder[];
  backorders: Backorder[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type CrudTab = 'DEPTS' | 'PRODUCTS' | 'LINES' | 'INVENTORY' | 'ORDERS' | 'BACKORDERS';

export const AdminCrudView: React.FC<Props> = ({
  departments,
  products,
  skus,
  sewingLines,
  productionOrders,
  backorders,
  onRefresh,
  onNotify,
}) => {
  const [tab, setTab] = useState<CrudTab>('DEPTS');

  // New Department form
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptSubtitle, setDeptSubtitle] = useState('');
  const [deptBlock, setDeptBlock] = useState<'PRODUCTION' | 'WAREHOUSE_STORE' | 'NO_ERP_BLOCK'>('PRODUCTION');
  const [deptErpStatus, setDeptErpStatus] = useState<'FULL_ERP' | 'PARTIAL_ERP' | 'NO_ERP'>('FULL_ERP');
  const [deptErpRole, setDeptErpRole] = useState<string>('Trưởng kho');
  const [deptStaff, setDeptStaff] = useState(3);

  // New Product & SKU
  const [prodCode, setProdCode] = useState('');
  const [prodName, setProdName] = useState('');
  const [skuProdId, setSkuProdId] = useState<number>(products[0]?.id || 0);
  const [skuColor, setSkuColor] = useState('Xanh Navy');
  const [skuSize, setSkuSize] = useState('M');

  // New Sewing Line
  const [lineName, setLineName] = useState('');
  const [lineSub, setLineSub] = useState(false);
  const [lineCap, setLineCap] = useState(100);

  // Upsert Inventory
  const [invDeptId, setInvDeptId] = useState<number>(departments[0]?.id || 0);
  const [invSkuId, setInvSkuId] = useState<number>(skus[0]?.id || 0);
  const [invType, setInvType] = useState<'SEMI_FINISHED' | 'FINISHED' | 'DEFECTIVE'>('FINISHED');
  const [invQty, setInvQty] = useState(25);

  // New ProductionOrder & CutOrder
  const [poProdId, setPoProdId] = useState<number>(products[0]?.id || 0);
  const [poTarget, setPoTarget] = useState(120);
  const [cutPoId, setCutPoId] = useState<number>(productionOrders[0]?.id || 0);
  const [cutSkuId, setCutSkuId] = useState<number>(skus[0]?.id || 0);
  const [cutLineId, setCutLineId] = useState<number>(sewingLines[0]?.id || 0);
  const [cutRoll, setCutRoll] = useState('VAI-MOI-01');
  const [cutTarget, setCutTarget] = useState(60);

  // New Backorder
  const [boCustomer, setBoCustomer] = useState('');
  const [boBranch, setBoBranch] = useState('Cửa hàng 1 - Flagship Q1');
  const [boSkuId, setBoSkuId] = useState<number>(skus[0]?.id || 0);
  const [boQty, setBoQty] = useState(3);

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createDepartment({
        code: deptCode,
        name: deptName,
        subtitle: deptSubtitle,
        block: deptBlock,
        erpStatus: deptErpStatus,
        erpRole: deptErpStatus === 'NO_ERP' ? null : deptErpRole,
        staffCount: deptStaff,
        posX: 180 + Math.round(Math.random() * 400),
        posY: 180 + Math.round(Math.random() * 300),
      });
      setDeptCode('');
      setDeptName('');
      setDeptSubtitle('');
      await onRefresh();
      onNotify('Đã thêm phòng ban mới vào cơ sở dữ liệu', 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleToggleErp = async (d: Department) => {
    const nextStatus = d.erpStatus === 'NO_ERP' ? 'FULL_ERP' : 'NO_ERP';
    try {
      await api.updateDepartment(d.id, {
        erpStatus: nextStatus,
        erpRole: nextStatus === 'NO_ERP' ? null : 'Trưởng kho',
      });
      await onRefresh();
      onNotify(`Đã chuyển "${d.name}" sang trạng thái ${nextStatus}`, 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleDeleteDept = async (id: number, name: string) => {
    if (!confirm(`Xóa phòng ban "${name}" khỏi Database?`)) return;
    try {
      await api.deleteDepartment(id);
      await onRefresh();
      onNotify(`Đã xóa phòng ban ${name}`, 'info');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createProduct({ productCode: prodCode, name: prodName });
      setProdCode('');
      setProdName('');
      await onRefresh();
      onNotify('Đã thêm mã hàng mới', 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleCreateSku = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createSku({ productId: skuProdId || products[0]?.id, color: skuColor, size: skuSize });
      await onRefresh();
      onNotify('Đã thêm SKU & tự sinh mã tem QR', 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleCreateLine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createSewingLine({ name: lineName, isSubcontract: lineSub, capacity: lineCap });
      setLineName('');
      await onRefresh();
      onNotify('Đã thêm tổ may mới', 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleUpsertInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.upsertInventory({
        deptId: invDeptId || departments[0]?.id,
        skuId: invSkuId || skus[0]?.id,
        itemType: invType,
        quantity: invQty,
      });
      await onRefresh();
      onNotify('Đã cập nhật tồn kho trực tiếp vào DB', 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createProductionOrder({ productId: poProdId || products[0]?.id, targetQty: poTarget });
      await onRefresh();
      onNotify('Đã tạo Lệnh sản xuất mới', 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleCreateCutOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCutOrder({
        productionOrderId: cutPoId || productionOrders[0]?.id,
        skuId: cutSkuId || skus[0]?.id,
        sewingLineId: cutLineId || sewingLines[0]?.id,
        fabricRollCode: cutRoll,
        targetCutQty: cutTarget,
      });
      await onRefresh();
      onNotify('Đã tạo Lệnh cắt mới', 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleCreateBackorder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createBackorder({
        customerName: boCustomer,
        storeBranch: boBranch,
        skuId: boSkuId || skus[0]?.id,
        quantity: boQty,
      });
      setBoCustomer('');
      await onRefresh();
      onNotify('Đã tạo đơn hàng nợ mới (tự động kiểm tra tồn Kho tổng)', 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4 pb-10">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 bg-slate-900/80 p-2 rounded-2xl border border-slate-800">
        {[
          { id: 'DEPTS' as const, label: `Phòng ban (${departments.length})`, icon: Building2 },
          { id: 'LINES' as const, label: `Tổ may (${sewingLines.length})`, icon: Users },
          { id: 'PRODUCTS' as const, label: `Mã hàng & SKU (${skus.length})`, icon: Package },
          { id: 'INVENTORY' as const, label: 'Điều chỉnh tồn kho', icon: Database },
          { id: 'ORDERS' as const, label: `Lệnh SX & Lệnh cắt (${productionOrders.length})`, icon: Scissors },
          { id: 'BACKORDERS' as const, label: `Đơn hàng nợ (${backorders.length})`, icon: ShoppingBag },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB: DEPARTMENTS */}
      {tab === 'DEPTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form
            onSubmit={handleCreateDept}
            className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Thêm Phòng Ban / Trạm Mới
            </h3>
            <input
              required
              placeholder="Mã code (VD: KHO_PHU_KIEN)"
              value={deptCode}
              onChange={(e) => setDeptCode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              required
              placeholder="Tên phòng ban"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              placeholder="Mô tả ngắn"
              value={deptSubtitle}
              onChange={(e) => setDeptSubtitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={deptBlock}
                onChange={(e) => setDeptBlock(e.target.value as any)}
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="PRODUCTION">Khối Sản xuất</option>
                <option value="WAREHOUSE_STORE">Kho tổng & Cửa hàng</option>
                <option value="NO_ERP_BLOCK">Khối chưa dùng ERP</option>
              </select>
              <select
                value={deptErpStatus}
                onChange={(e) => setDeptErpStatus(e.target.value as any)}
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="FULL_ERP">Đã dùng ERP</option>
                <option value="PARTIAL_ERP">Một phần ERP</option>
                <option value="NO_ERP">Chưa dùng ERP</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                disabled={deptErpStatus === 'NO_ERP'}
                value={deptErpRole}
                onChange={(e) => setDeptErpRole(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white disabled:opacity-40"
              >
                {ERP_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={12}
                value={deptStaff}
                onChange={(e) => setDeptStaff(Number(e.target.value))}
                placeholder="Số nhân vật"
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              Lưu Phòng Ban Mới
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto max-h-[65vh]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-800/80 text-slate-300 sticky top-0">
                  <tr>
                    <th className="p-3">Phòng ban</th>
                    <th className="p-3">Khối</th>
                    <th className="p-3">Trạng thái ERP</th>
                    <th className="p-3">Vai trò</th>
                    <th className="p-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {departments.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-800/40">
                      <td className="p-3">
                        <div className="font-bold text-white">{d.name}</div>
                        <div className="text-[10px] font-mono text-slate-400">{d.code}</div>
                      </td>
                      <td className="p-3 text-slate-300">{d.block}</td>
                      <td className="p-3">
                        <button
                          onClick={() => handleToggleErp(d)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            d.erpStatus === 'FULL_ERP'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : d.erpStatus === 'PARTIAL_ERP'
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                          title="Bấm để chuyển nhanh ERP / Chưa ERP"
                        >
                          {d.erpStatus} ↻
                        </button>
                      </td>
                      <td className="p-3 text-sky-300">{d.erpRole || '—'}</td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleDeleteDept(d.id, d.name)}
                          className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SEWING LINES */}
      {tab === 'LINES' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form onSubmit={handleCreateLine} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-emerald-400">Thêm Tổ May / Tổ Gia Công</h3>
            <input
              required
              placeholder="Tên tổ (VD: Tổ may 8)"
              value={lineName}
              onChange={(e) => setLineName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="number"
              min={10}
              value={lineCap}
              onChange={(e) => setLineCap(Number(e.target.value))}
              placeholder="Công suất / tuần"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={lineSub}
                onChange={(e) => setLineSub(e.target.checked)}
                className="accent-purple-500"
              />
              Là tổ gia công ngoài
            </label>
            <button type="submit" className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
              Thêm Tổ May
            </button>
          </form>

          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sewingLines.map((l) => (
              <div key={l.id} className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-white">{l.name}</div>
                  <div className="text-xs text-slate-400">
                    Mã: {l.code} · Công suất: {l.capacity} · {l.isSubcontract ? 'Gia công' : 'Nội bộ'}
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await api.deleteSewingLine(l.id);
                    await onRefresh();
                    onNotify(`Đã xóa ${l.name}`, 'info');
                  }}
                  className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: PRODUCTS & SKUS */}
      {tab === 'PRODUCTS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-4">
            <form onSubmit={handleCreateProduct} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <h3 className="text-sm font-bold text-emerald-400">Thêm Mã Hàng Mới</h3>
              <input
                required
                placeholder="Mã hàng (VD: MS-JK04)"
                value={prodCode}
                onChange={(e) => setProdCode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <input
                required
                placeholder="Tên sản phẩm"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <button type="submit" className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
                Tạo Mã Hàng
              </button>
            </form>

            <form onSubmit={handleCreateSku} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <h3 className="text-sm font-bold text-sky-400">Thêm SKU (Màu / Size / QR)</h3>
              <select
                value={skuProdId || products[0]?.id}
                onChange={(e) => setSkuProdId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.productCode} — {p.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Màu sắc"
                  value={skuColor}
                  onChange={(e) => setSkuColor(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                />
                <select
                  value={skuSize}
                  onChange={(e) => setSkuSize(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                >
                  {['S', 'M', 'L', 'XL'].map((s) => (
                    <option key={s} value={s}>
                      Size {s}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold">
                Thêm SKU & Sinh QR
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 space-y-3">
            {products.map((p) => (
              <div key={p.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="font-mono font-bold text-emerald-400">{p.productCode}</span>{' '}
                    <span className="font-bold text-white">{p.name}</span>
                    <div className="text-[11px] text-slate-400">
                      Định mức mảnh: {p.requiredParts.join(' · ')}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.skus.map((s) => (
                    <div
                      key={s.id}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs flex items-center gap-2"
                    >
                      <span>
                        <b>{s.color}</b> / Size <b>{s.size}</b>
                      </span>
                      <span className="font-mono text-[10px] text-sky-400">{s.qrCode}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: INVENTORY */}
      {tab === 'INVENTORY' && (
        <form
          onSubmit={handleUpsertInventory}
          className="max-w-xl p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
        >
          <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-1.5">
            <Save className="w-4 h-4" /> Thiết Lập / Điều Chỉnh Tồn Kho Trực Tiếp
          </h3>
          <div>
            <label className="text-xs text-slate-400 block mb-1">Trạm / Phòng ban</label>
            <select
              value={invDeptId || departments[0]?.id}
              onChange={(e) => setInvDeptId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">SKU</label>
            <select
              value={invSkuId || skus[0]?.id}
              onChange={(e) => setInvSkuId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              {skus.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.product?.productCode} · {s.color} / Size {s.size}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Loại hàng</label>
              <select
                value={invType}
                onChange={(e) => setInvType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              >
                <option value="SEMI_FINISHED">Bán thành phẩm (BTP)</option>
                <option value="FINISHED">Thành phẩm (TP)</option>
                <option value="DEFECTIVE">Hàng lỗi (Kho lỗi)</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Số lượng tồn mới</label>
              <input
                type="number"
                min={0}
                value={invQty}
                onChange={(e) => setInvQty(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-bold"
              />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
            Lưu Tồn Kho Vào Database
          </button>
        </form>
      )}

      {/* TAB: PRODUCTION ORDERS & CUT ORDERS */}
      {tab === 'ORDERS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleCreatePO} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-emerald-400">Tạo Lệnh Sản Xuất Mới</h3>
            <select
              value={poProdId || products[0]?.id}
              onChange={(e) => setPoProdId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.productCode} — {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={poTarget}
              onChange={(e) => setPoTarget(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button type="submit" className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold">
              Tạo Lệnh Sản Xuất
            </button>
          </form>

          <form onSubmit={handleCreateCutOrder} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-cyan-400">Chia Đợt Cắt (Lệnh Cắt Mới)</h3>
            <select
              value={cutPoId || productionOrders[0]?.id}
              onChange={(e) => setCutPoId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              {productionOrders.map((po) => (
                <option key={po.id} value={po.id}>
                  {po.orderCode} ({po.product.productCode})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={cutSkuId || skus[0]?.id}
                onChange={(e) => setCutSkuId(Number(e.target.value))}
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              >
                {skus.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.product?.productCode} ({s.color}/{s.size})
                  </option>
                ))}
              </select>
              <select
                value={cutLineId || sewingLines[0]?.id}
                onChange={(e) => setCutLineId(Number(e.target.value))}
                className="px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              >
                {sewingLines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={cutRoll}
                onChange={(e) => setCutRoll(e.target.value)}
                placeholder="Mã cây vải"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                value={cutTarget}
                onChange={(e) => setCutTarget(Number(e.target.value))}
                placeholder="Chỉ tiêu cắt"
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <button type="submit" className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold">
              Tạo Lệnh Cắt
            </button>
          </form>
        </div>
      )}

      {/* TAB: BACKORDERS */}
      {tab === 'BACKORDERS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form onSubmit={handleCreateBackorder} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3 h-fit">
            <h3 className="text-sm font-bold text-sky-400">Thêm Đơn Hàng Nợ Khách Đặt</h3>
            <input
              required
              placeholder="Tên khách hàng"
              value={boCustomer}
              onChange={(e) => setBoCustomer(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <select
              value={boBranch}
              onChange={(e) => setBoBranch(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="Cửa hàng 1 - Flagship Q1">Cửa hàng 1 - Flagship Q1</option>
              <option value="Cửa hàng 2 - Showroom HN">Cửa hàng 2 - Showroom HN</option>
            </select>
            <select
              value={boSkuId || skus[0]?.id}
              onChange={(e) => setBoSkuId(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              {skus.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.product?.productCode} · {s.color} / {s.size}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              value={boQty}
              onChange={(e) => setBoQty(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button type="submit" className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold">
              Tạo Đơn Hàng Nợ
            </button>
          </form>

          <div className="lg:col-span-2 space-y-2">
            {backorders.map((bo) => (
              <div
                key={bo.id}
                className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-white">{bo.orderCode}</span> ·{' '}
                  <span className="font-semibold text-sky-300">{bo.customerName}</span> ({bo.storeBranch})
                  <div className="text-slate-400">
                    {bo.sku.product.productCode} ({bo.sku.color}/{bo.sku.size}) × <b>{bo.quantity}</b> · Trạng thái:{' '}
                    <b>{bo.status}</b>
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await api.deleteBackorder(bo.id);
                    await onRefresh();
                    onNotify(`Đã xóa đơn nợ ${bo.orderCode}`, 'info');
                  }}
                  className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
