import React, { useState } from 'react';
import {
  X,
  Tablet,
  FileSpreadsheet,
  Package,
  Send,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  QrCode,
  Scissors,
  Trash2,
  ArrowLeftRight,
  Users,
} from 'lucide-react';
import type { Department, ErpRole, Sku, TransferSlip } from '../types/erp';
import { ERP_ROLES } from '../types/erp';
import { api } from '../api/client';

interface Props {
  dept: Department;
  allDepts: Department[];
  skus: Sku[];
  slips: TransferSlip[];
  activeRole: ErpRole | 'ALL';
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onOpenCreateSlip: (fromDeptId: number) => void;
  onOpenConfirmSlip: (slip: TransferSlip) => void;
  onScanQr: (qrCode: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const DepartmentSidePanel: React.FC<Props> = ({
  dept,
  skus,
  slips,
  activeRole,
  onClose,
  onRefresh,
  onOpenCreateSlip,
  onOpenConfirmSlip,
  onScanQr,
  onNotify,
}) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(dept.name);
  const [subtitle, setSubtitle] = useState(dept.subtitle);
  const [erpStatus, setErpStatus] = useState(dept.erpStatus);
  const [erpRole, setErpRole] = useState<string>(dept.erpRole || '');
  const [staffCount, setStaffCount] = useState(dept.staffCount);
  const [tasksText, setTasksText] = useState(dept.tasks.join('\n'));
  const [saving, setSaving] = useState(false);

  // Change size state (QC / Kho tổng)
  const [showChangeSize, setShowChangeSize] = useState(false);
  const [fromSkuId, setFromSkuId] = useState<number>(dept.inventories[0]?.skuId || skus[0]?.id || 0);
  const [toSkuId, setToSkuId] = useState<number>(skus[1]?.id || skus[0]?.id || 0);
  const [changeQty, setChangeQty] = useState(1);

  const incomingSlips = slips.filter((s) => s.toDeptId === dept.id && s.status === 'IN_TRANSIT');
  const defectiveItems = dept.inventories.filter((i) => i.itemType === 'DEFECTIVE' && i.quantity > 0);

  const handleSaveEdit = async () => {
    setSaving(true);
    try {
      await api.updateDepartment(dept.id, {
        name,
        subtitle,
        erpStatus,
        erpRole: erpStatus === 'NO_ERP' ? null : erpRole || null,
        staffCount: Number(staffCount),
        tasks: tasksText
          .split('\n')
          .map((t) => t.trim())
          .filter(Boolean),
      });
      await onRefresh();
      setEditing(false);
      onNotify(`Đã cập nhật phòng ban ${name}`, 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangeSize = async () => {
    try {
      await api.changeSize({
        deptId: dept.id,
        fromSkuId,
        toSkuId,
        itemType: 'FINISHED',
        quantity: changeQty,
        actorRole: dept.erpRole || 'Trưởng kiểm',
      });
      await onRefresh();
      setShowChangeSize(false);
      onNotify(`Đổi size thành công ${changeQty} chiếc tại ${dept.name}`, 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleScrap = async (inventoryId: number, maxQty: number) => {
    const roleToUse = activeRole === 'ALL' ? 'Quản trị viên' : activeRole;
    try {
      await api.scrapDefective({
        inventoryId,
        quantity: 1,
        actorRole: roleToUse,
        reason: 'Hủy hàng lỗi không thể tái chế',
      });
      await onRefresh();
      onNotify(`Đã duyệt hủy 1 chiếc hàng lỗi (còn ${maxQty - 1})`, 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const isErp = dept.erpStatus !== 'NO_ERP';

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-slate-900/95 backdrop-blur-xl border-l border-slate-700/80 shadow-2xl flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {isErp ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                <Tablet className="w-3 h-3" />
                {dept.erpStatus === 'FULL_ERP' ? 'Đã dùng ERP' : 'Một phần ERP'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <FileSpreadsheet className="w-3 h-3" />
                Chưa dùng ERP
              </span>
            )}
            {dept.erpRole && (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-sky-500/20 text-sky-300 border border-sky-500/30">
                {dept.erpRole}
              </span>
            )}
          </div>
          <h3 className="text-lg font-bold text-white leading-tight">{dept.name}</h3>
          <p className="text-xs text-slate-400 mt-0.5">{dept.subtitle}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setEditing(!editing)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Chỉnh sửa phòng ban"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {editing ? (
          <div className="space-y-3 bg-slate-800/60 p-3.5 rounded-xl border border-slate-700">
            <h4 className="text-sm font-semibold text-emerald-400">Chỉnh sửa nhanh phòng ban</h4>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Tên phòng ban</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Mô tả ngắn</label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Trạng thái ERP</label>
                <select
                  value={erpStatus}
                  onChange={(e) => setErpStatus(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
                >
                  <option value="FULL_ERP">Đã dùng ERP</option>
                  <option value="PARTIAL_ERP">Một phần ERP</option>
                  <option value="NO_ERP">Chưa dùng ERP</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Vai trò ERP</label>
                <select
                  value={erpRole}
                  disabled={erpStatus === 'NO_ERP'}
                  onChange={(e) => setErpRole(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white disabled:opacity-40"
                >
                  <option value="">-- Không có --</option>
                  {ERP_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Số nhân vật minh họa</label>
              <input
                type="number"
                min={1}
                max={12}
                value={staffCount}
                onChange={(e) => setStaffCount(Number(e.target.value))}
                className="w-24 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Đầu việc (mỗi dòng 1 việc)</label>
              <textarea
                rows={4}
                value={tasksText}
                onChange={(e) => setTasksText(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-lg text-xs bg-slate-700 text-slate-200 hover:bg-slate-600"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saving}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {saving ? 'Đang lưu...' : 'Lưu vào Backend'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Quick Actions */}
            {isErp && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => onOpenCreateSlip(dept.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  Tạo phiếu chuyển hàng
                </button>
                {(dept.code === 'QC' || dept.code === 'KHO_TONG') && (
                  <button
                    onClick={() => setShowChangeSize(!showChangeSize)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600/80 hover:bg-sky-500 text-white text-xs font-semibold transition"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Đổi size
                  </button>
                )}
              </div>
            )}

            {/* Inline Change Size Form */}
            {showChangeSize && (
              <div className="p-3 rounded-xl bg-sky-950/50 border border-sky-500/40 space-y-2">
                <div className="text-xs font-semibold text-sky-300">Đổi size thành phẩm tại {dept.name}</div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={fromSkuId}
                    onChange={(e) => setFromSkuId(Number(e.target.value))}
                    className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                  >
                    {skus.map((s) => (
                      <option key={s.id} value={s.id}>
                        Từ: {s.product?.productCode} {s.color} ({s.size})
                      </option>
                    ))}
                  </select>
                  <select
                    value={toSkuId}
                    onChange={(e) => setToSkuId(Number(e.target.value))}
                    className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                  >
                    {skus.map((s) => (
                      <option key={s.id} value={s.id}>
                        Sang: {s.product?.productCode} {s.color} ({s.size})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={changeQty}
                    onChange={(e) => setChangeQty(Number(e.target.value))}
                    className="w-20 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                  <button
                    onClick={handleChangeSize}
                    className="px-3 py-1 rounded bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
                  >
                    Xác nhận đổi size
                  </button>
                </div>
              </div>
            )}

            {/* Pending Incoming Slips (Việc của tôi -> Cần nhận) */}
            {incomingSlips.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                    Việc của tôi → Cần nhận ({incomingSlips.length})
                  </span>
                </div>
                {incomingSlips.map((slip) => (
                  <div
                    key={slip.id}
                    className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-700 flex items-center justify-between gap-2"
                  >
                    <div className="text-xs">
                      <div className="font-semibold text-white">{slip.slipCode}</div>
                      <div className="text-slate-400">
                        Từ: <span className="text-amber-300">{slip.fromDept.name}</span> ·{' '}
                        {slip.items.reduce((s, i) => s + i.sentQty, 0)} sp
                      </div>
                    </div>
                    <button
                      onClick={() => onOpenConfirmSlip(slip)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0"
                    >
                      Nhận & Đếm lại
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Inventory Summary */}
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/70 text-center">
                <div className="text-[10px] text-slate-400 uppercase">Bán TP</div>
                <div className="text-lg font-bold text-cyan-400">
                  {dept.inventorySummary.semiFinishedQty}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/70 text-center">
                <div className="text-[10px] text-slate-400 uppercase">Thành phẩm</div>
                <div className="text-lg font-bold text-emerald-400">
                  {dept.inventorySummary.finishedQty}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/70 text-center">
                <div className="text-[10px] text-slate-400 uppercase">Hàng lỗi</div>
                <div className="text-lg font-bold text-rose-400">
                  {dept.inventorySummary.defectiveQty}
                </div>
              </div>
            </div>

            {/* Detailed Inventory List (Clickable QR!) */}
            <div>
              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-emerald-400" />
                Tồn kho chi tiết (Bấm QR để quét)
              </h4>
              {dept.inventories.filter((i) => i.quantity > 0).length === 0 ? (
                <div className="text-xs text-slate-500 italic bg-slate-800/40 p-3 rounded-lg">
                  Hiện chưa có tồn kho tại trạm này.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {dept.inventories
                    .filter((i) => i.quantity > 0)
                    .map((inv) => (
                      <div
                        key={inv.id}
                        className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/60 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {inv.sku.product.productCode} · {inv.sku.color} / Size {inv.sku.size}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                inv.itemType === 'FINISHED'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : inv.itemType === 'DEFECTIVE'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-cyan-500/20 text-cyan-300'
                              }`}
                            >
                              {inv.itemType === 'FINISHED'
                                ? 'Thành phẩm'
                                : inv.itemType === 'DEFECTIVE'
                                ? 'Kho lỗi'
                                : `BTP (${inv.partName})`}
                            </span>
                            <button
                              onClick={() => onScanQr(inv.sku.qrCode)}
                              className="inline-flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300 underline"
                            >
                              <QrCode className="w-3 h-3" />
                              {inv.sku.qrCode}
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-bold text-white">{inv.quantity}</span>
                          {inv.itemType === 'DEFECTIVE' && (
                            <button
                              onClick={() => handleScrap(inv.id, inv.quantity)}
                              title="Duyệt hủy 1 hàng lỗi (Chỉ Quản trị viên)"
                              className="p-1 rounded bg-rose-600/80 hover:bg-rose-500 text-white"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Defective Scrap Warning */}
            {defectiveItems.length > 0 && (
              <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-[11px] text-rose-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>
                  Hủy hàng lỗi chỉ áp dụng cho vai trò <b>Quản trị viên</b>. Nếu đang lọc vai trò khác, hệ thống sẽ từ chối duyệt hủy.
                </span>
              </div>
            )}

            {/* Description & Tasks */}
            <div>
              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                Chức năng & Đầu việc ({dept.staffCount} nhân sự minh họa)
              </h4>
              <p className="text-xs text-slate-400 mb-2 leading-relaxed">{dept.description}</p>
              <ul className="space-y-1.5">
                {dept.tasks.map((t, i) => (
                  <li key={i} className="text-xs text-slate-200 flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            {dept.code === 'PHONG_CAT' && (
              <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/30 text-xs text-cyan-200 flex items-center gap-2">
                <Scissors className="w-4 h-4 text-cyan-400 shrink-0" />
                Chuyển sang tab <b>Mô phỏng xưởng</b> để nhập "Thực cắt" theo từng cây vải.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
