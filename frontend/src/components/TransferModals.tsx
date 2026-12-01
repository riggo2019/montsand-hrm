import React, { useMemo, useState } from 'react';
import { X, Send, CheckCircle2, AlertTriangle, PackageCheck, Layers } from 'lucide-react';
import type { Backorder, Department, Sku, TransferSlip } from '../types/erp';
import { api } from '../api/client';

interface CreateModalProps {
  departments: Department[];
  skus: Sku[];
  backorders: Backorder[];
  defaultFromDeptId?: number;
  defaultToDeptId?: number;
  defaultSlipType?: TransferSlip['slipType'];
  defaultStepNumber?: number | null;
  onClose: () => void;
  onCreated: (slip: TransferSlip) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const CreateTransferModal: React.FC<CreateModalProps> = ({
  departments,
  skus,
  backorders,
  defaultFromDeptId,
  defaultToDeptId,
  defaultSlipType = 'STANDARD',
  defaultStepNumber = null,
  onClose,
  onCreated,
  onNotify,
}) => {
  const erpDepts = useMemo(() => departments.filter((d) => d.erpStatus !== 'NO_ERP'), [departments]);
  const [fromDeptId, setFromDeptId] = useState<number>(defaultFromDeptId || erpDepts[0]?.id || 0);
  const [toDeptId, setToDeptId] = useState<number>(
    defaultToDeptId || erpDepts.find((d) => d.id !== (defaultFromDeptId || erpDepts[0]?.id))?.id || 0
  );
  const [slipType, setSlipType] = useState<TransferSlip['slipType']>(defaultSlipType);
  const [stepNumber, setStepNumber] = useState<number | null>(defaultStepNumber);
  const [skuId, setSkuId] = useState<number>(skus[0]?.id || 0);
  const [itemType, setItemType] = useState<'SEMI_FINISHED' | 'FINISHED'>(
    defaultSlipType === 'FINISHED_GOODS_4_STEPS' || defaultSlipType === 'STORE_EXPORT'
      ? 'FINISHED'
      : 'SEMI_FINISHED'
  );
  const [sentQty, setSentQty] = useState<number>(20);
  const [note, setNote] = useState<string>('');
  const [selectedBackorders, setSelectedBackorders] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const readyBackorders = useMemo(
    () => backorders.filter((b) => b.status === 'READY_TO_SHIP'),
    [backorders]
  );

  const toggleBackorder = (id: number) => {
    setSelectedBackorders((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const apply4StepPreset = (step: 1 | 2 | 3 | 4) => {
    const byCode = (c: string) => departments.find((d) => d.code === c)?.id;
    setSlipType('FINISHED_GOODS_4_STEPS');
    setStepNumber(step);
    setItemType('FINISHED');
    if (step === 1) {
      setFromDeptId(byCode('XUONG_MAY') || fromDeptId);
      setToDeptId(byCode('QC') || toDeptId);
      setNote('Phiếu 1/4: Tổ may bàn giao thành phẩm sang Kiểm TP');
    } else if (step === 2) {
      setFromDeptId(byCode('QC') || fromDeptId);
      setToDeptId(byCode('KHO_BTP') || toDeptId);
      setNote('Phiếu 2/4: Kiểm TP bàn giao sang Quản lý xưởng');
    } else if (step === 3) {
      setFromDeptId(byCode('KHO_BTP') || fromDeptId);
      setToDeptId(byCode('DIEU_HANH_SX') || toDeptId);
      setNote('Phiếu 3/4: Quản lý xưởng bàn giao sang Kế toán SX');
    } else {
      setFromDeptId(byCode('DIEU_HANH_SX') || fromDeptId);
      setToDeptId(byCode('KHO_TONG') || toDeptId);
      setNote('Phiếu 4/4: Kế toán SX bàn giao nhập Kho tổng');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let itemsToSend = [{ skuId, itemType, partName: 'FULL_SET', sentQty: Number(sentQty) }];

      // If STORE_EXPORT and backorders selected, bundle all selected backorders into 1 slip!
      if (slipType === 'STORE_EXPORT' && selectedBackorders.length > 0) {
        const chosen = readyBackorders.filter((b) => selectedBackorders.includes(b.id));
        const grouped = new Map<number, number>();
        for (const bo of chosen) {
          grouped.set(bo.skuId, (grouped.get(bo.skuId) || 0) + bo.quantity);
        }
        itemsToSend = Array.from(grouped.entries()).map(([sId, q]) => ({
          skuId: sId,
          itemType: 'FINISHED',
          partName: 'FULL_SET',
          sentQty: q,
        }));
      }

      const slip = await api.createTransfer({
        fromDeptId,
        toDeptId,
        slipType,
        stepNumber,
        items: itemsToSend,
        backorderIds: slipType === 'STORE_EXPORT' ? selectedBackorders : [],
        note,
      });
      onCreated(slip);
      onClose();
    } catch (err: any) {
      onNotify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              Nhịp 1 / 3 · Tạo & Gửi phiếu
            </span>
            <h3 className="text-base font-bold text-white">Tạo Phiếu Chuyển Hàng ERP</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Quick 4-step presets */}
          <div>
            <label className="text-xs text-slate-400 block mb-1.5">Chọn nhanh Luồng Thành Phẩm 4 Phiếu:</label>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { s: 1 as const, label: '1/4 May→QC' },
                { s: 2 as const, label: '2/4 QC→QLX' },
                { s: 3 as const, label: '3/4 QLX→KTSX' },
                { s: 4 as const, label: '4/4 KTSX→Kho' },
              ].map((p) => (
                <button
                  type="button"
                  key={p.s}
                  onClick={() => apply4StepPreset(p.s)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition ${
                    slipType === 'FINISHED_GOODS_4_STEPS' && stepNumber === p.s
                      ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Bên gửi</label>
              <select
                value={fromDeptId}
                onChange={(e) => setFromDeptId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Bên nhận</label>
              <select
                value={toDeptId}
                onChange={(e) => setToDeptId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Loại phiếu</label>
              <select
                value={slipType}
                onChange={(e) => setSlipType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
              >
                <option value="STANDARD">Phiếu chuyển tiêu chuẩn</option>
                <option value="SUBCONTRACT_STEP">Phiếu Công đoạn gia công</option>
                <option value="FINISHED_GOODS_4_STEPS">Luồng thành phẩm 4 phiếu</option>
                <option value="STORE_EXPORT">Xuất cửa hàng (gộp đơn nợ)</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Loại hàng</label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
              >
                <option value="SEMI_FINISHED">Bán thành phẩm (BTP)</option>
                <option value="FINISHED">Thành phẩm (TP)</option>
              </select>
            </div>
          </div>

          {/* Bundle ready backorders if STORE_EXPORT */}
          {slipType === 'STORE_EXPORT' && readyBackorders.length > 0 && (
            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 space-y-2">
              <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Gộp nhiều đơn nợ "Trả được ngay" vào 1 phiếu xuất:
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {readyBackorders.map((bo) => (
                  <label
                    key={bo.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-900/80 border border-slate-700/70 cursor-pointer text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedBackorders.includes(bo.id)}
                        onChange={() => toggleBackorder(bo.id)}
                        className="accent-emerald-500"
                      />
                      <div>
                        <span className="font-semibold text-white">{bo.orderCode}</span> · {bo.customerName}
                        <div className="text-[11px] text-slate-400">
                          {bo.sku.product.productCode} ({bo.sku.color}/{bo.sku.size}) · {bo.storeBranch}
                        </div>
                      </div>
                    </div>
                    <span className="font-bold text-emerald-400">SL: {bo.quantity}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {!(slipType === 'STORE_EXPORT' && selectedBackorders.length > 0) && (
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="text-xs text-slate-400 block mb-1">Mã hàng / SKU</label>
                <select
                  value={skuId}
                  onChange={(e) => setSkuId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
                >
                  {skus.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.product?.productCode} · {s.color} / Size {s.size} ({s.qrCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Số lượng gửi</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={sentQty}
                  onChange={(e) => setSentQty(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white font-bold"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-xs text-slate-400 block mb-1">Ghi chú phiếu chuyển</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Chuyển lô đợt 2 sang QC kiểm đếm..."
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium hover:bg-slate-700"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/50 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Đang gửi...' : 'Gửi hàng (Nhịp 1)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ConfirmModalProps {
  slip: TransferSlip;
  onClose: () => void;
  onConfirmed: (result: TransferSlip & { hasDiscrepancy: boolean }) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ConfirmTransferModal: React.FC<ConfirmModalProps> = ({
  slip,
  onClose,
  onConfirmed,
  onNotify,
}) => {
  const [counts, setCounts] = useState<Record<number, number>>(() => {
    const map: Record<number, number> = {};
    slip.items.forEach((it) => {
      map[it.skuId] = it.sentQty;
    });
    return map;
  });
  const [submitting, setSubmitting] = useState(false);

  const willHaveDiscrepancy = slip.items.some((it) => Number(counts[it.skuId]) !== Number(it.sentQty));

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const actualCounts = slip.items.map((it) => ({
        skuId: it.skuId,
        actualQty: Number(counts[it.skuId] ?? it.sentQty),
      }));
      const res = await api.confirmTransfer(slip.id, { actualCounts });
      onConfirmed(res);
      onClose();
    } catch (err: any) {
      onNotify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-amber-500/50 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-amber-500/10">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              Nhịp 2 & 3 · Việc của tôi → Cần nhận → Đếm lại
            </span>
            <h3 className="text-base font-bold text-white">Xác Nhận Nhận Hàng: {slip.slipCode}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs bg-slate-800/70 p-3 rounded-xl border border-slate-700">
            <div>
              <span className="text-slate-400">Bên gửi: </span>
              <span className="font-bold text-white">{slip.fromDept.name}</span>
            </div>
            <span className="text-amber-400 font-bold">→</span>
            <div>
              <span className="text-slate-400">Bên nhận: </span>
              <span className="font-bold text-emerald-300">{slip.toDept.name}</span>
            </div>
          </div>

          {slip.note && <div className="text-xs text-slate-400 italic">Ghi chú: {slip.note}</div>}

          <div className="space-y-2.5">
            {slip.items.map((it) => {
              const actual = counts[it.skuId] ?? it.sentQty;
              const diff = actual - it.sentQty;
              return (
                <div
                  key={it.skuId}
                  className={`p-3 rounded-xl border ${
                    diff !== 0
                      ? 'bg-rose-950/40 border-rose-500/60'
                      : 'bg-slate-800/60 border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div>
                      <div className="text-xs font-bold text-white">
                        {it.productCode} · {it.color} / Size {it.size}
                      </div>
                      <div className="text-[11px] text-slate-400">{it.productName}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-xs font-semibold text-slate-300">
                      Số gửi: {it.sentQty}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs text-slate-300 font-medium">Số lượng thực đếm:</label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCounts((c) => ({ ...c, [it.skuId]: Math.max(0, it.sentQty - 1) }))}
                        className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-semibold"
                      >
                        Thiếu 1
                      </button>
                      <button
                        type="button"
                        onClick={() => setCounts((c) => ({ ...c, [it.skuId]: it.sentQty }))}
                        className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-semibold"
                      >
                        Đủ ({it.sentQty})
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={actual}
                        onChange={(e) => setCounts((c) => ({ ...c, [it.skuId]: Number(e.target.value) }))}
                        className="w-20 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-600 text-sm font-bold text-white text-center"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {willHaveDiscrepancy ? (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/50 text-xs text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>
                <b>Cảnh báo lệch số!</b> Phiếu sẽ chuyển màu đỏ <b>"Chênh lệch"</b> và tự động bắn dấu cảnh báo về bảng <b>"Thất thoát"</b> tại trạm Điều hành sản xuất.
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Số thực đếm khớp 100%. Phiếu chuyển xanh "Đã nhận" và cập nhật tồn kho hai bên.</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium hover:bg-slate-700"
            >
              Để sau
            </button>
            <button
              onClick={handleConfirm}
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold shadow-lg disabled:opacity-50 ${
                willHaveDiscrepancy
                  ? 'bg-rose-600 hover:bg-rose-500'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              <PackageCheck className="w-4 h-4" />
              {submitting ? 'Đang xác nhận...' : 'Xác nhận đã nhận (Nhịp 3)'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
