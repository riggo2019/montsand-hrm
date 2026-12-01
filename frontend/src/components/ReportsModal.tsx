import React, { useState } from 'react';
import {
  X,
  BarChart3,
  AlertTriangle,
  Package,
  Clock,
  Store,
  CheckCircle2,
  QrCode,
  TrendingDown,
} from 'lucide-react';
import type { ReportsOverview } from '../types/erp';
import { api } from '../api/client';

interface Props {
  reports: ReportsOverview | null;
  initialTab?: 1 | 2 | 3 | 4 | 5;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onScanQr: (qrCode: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ReportsModal: React.FC<Props> = ({
  reports,
  initialTab = 1,
  onClose,
  onRefresh,
  onScanQr,
  onNotify,
}) => {
  const [tab, setTab] = useState<1 | 2 | 3 | 4 | 5>(initialTab);
  const [resolvingId, setResolvingId] = useState<number | null>(null);

  const handleResolve = async (id: number) => {
    setResolvingId(id);
    try {
      await api.resolveDiscrepancy(id, 'Điều hành SX đã kiểm đếm đối soát & chốt xử lý');
      await onRefresh();
      onNotify('Đã đánh dấu xử lý xong bản ghi thất thoát', 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    } finally {
      setResolvingId(null);
    }
  };

  const openDiscCount = reports?.discrepancies.filter((d) => d.status === 'OPEN').length || 0;
  const readyBackordersCount = reports?.backorders.filter((b) => b.status === 'READY_TO_SHIP').length || 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              Trạm Điều Hành Sản Xuất · Tự Động Cộng Dồn Từ Giao Nhận DB (Không Nhập Lại)
            </span>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-400" />
              5 Bảng Báo Cáo Quản Trị ERP Trực Tiếp
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 5 Tabs */}
        <div className="px-5 pt-3 border-b border-slate-800 flex flex-wrap gap-1.5 bg-slate-950/50">
          {[
            { id: 1 as const, label: '1. Tiến độ sản xuất', icon: TrendingDown },
            { id: 2 as const, label: '2. Xuất nhập tồn', icon: Package },
            {
              id: 3 as const,
              label: `3. Thất thoát${openDiscCount > 0 ? ` (${openDiscCount})` : ''}`,
              icon: AlertTriangle,
              alert: openDiscCount > 0,
            },
            {
              id: 4 as const,
              label: `4. Nợ hàng${readyBackordersCount > 0 ? ` (${readyBackordersCount} trả ngay)` : ''}`,
              icon: Clock,
            },
            { id: 5 as const, label: '5. Nhật ký xuất cửa hàng', icon: Store },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition ${
                  tab === t.id
                    ? t.alert
                      ? 'bg-rose-500/15 border-rose-500 text-rose-300'
                      : 'bg-slate-800 border-emerald-400 text-emerald-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {!reports ? (
            <div className="text-center py-12 text-slate-400 text-sm">Đang tổng hợp báo cáo...</div>
          ) : (
            <>
              {/* TAB 1: Tiến độ sản xuất */}
              {tab === 1 && (
                <div className="space-y-3">
                  <div className="text-xs text-slate-400">
                    Nhận diện ngay <span className="text-amber-300 font-semibold">mã hàng cắt thiếu</span> và{' '}
                    <span className="text-rose-300 font-semibold">tổ may chậm tiến độ (&lt;40%)</span>.
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-800">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-800/80 text-slate-300">
                        <tr>
                          <th className="p-3">Lệnh cắt / LSX</th>
                          <th className="p-3">Mã hàng / SKU</th>
                          <th className="p-3">Cây vải</th>
                          <th className="p-3">Tổ may</th>
                          <th className="p-3 text-right">Chỉ tiêu cắt</th>
                          <th className="p-3 text-right">Thực cắt</th>
                          <th className="p-3 text-right">May xong</th>
                          <th className="p-3">Cảnh báo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {reports.productionProgress.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-800/40">
                            <td className="p-3 font-mono font-semibold text-white">
                              {r.cutCode}
                              <div className="text-[10px] text-slate-400">{r.orderCode}</div>
                            </td>
                            <td className="p-3">
                              <div className="font-semibold text-slate-200">{r.productCode}</div>
                              <div className="text-[11px] text-slate-400">
                                {r.color} / Size {r.size}
                              </div>
                            </td>
                            <td className="p-3 font-mono text-slate-300">{r.fabricRollCode}</td>
                            <td className="p-3 font-medium text-sky-300">{r.sewingLineName}</td>
                            <td className="p-3 text-right font-semibold">{r.targetCutQty}</td>
                            <td className="p-3 text-right font-bold">
                              <span className={r.isCutShort ? 'text-amber-400' : 'text-emerald-400'}>
                                {r.actualCutQty}
                              </span>
                            </td>
                            <td className="p-3 text-right">
                              <div className="font-bold text-white">
                                {r.sewnQty} ({r.sewPercent}%)
                              </div>
                              <div className="w-20 ml-auto h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                                <div
                                  className={`h-full ${r.isSlowSewing ? 'bg-rose-500' : 'bg-emerald-500'}`}
                                  style={{ width: `${Math.min(100, r.sewPercent)}%` }}
                                />
                              </div>
                            </td>
                            <td className="p-3">
                              <div className="flex flex-wrap gap-1">
                                {r.isCutShort && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                    Cắt thiếu {r.cutShortage}
                                  </span>
                                )}
                                {r.isSlowSewing && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                    May chậm
                                  </span>
                                )}
                                {!r.isCutShort && !r.isSlowSewing && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300">
                                    Đúng tiến độ
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: Xuất nhập tồn */}
              {tab === 2 && (
                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-800/80 text-slate-300">
                      <tr>
                        <th className="p-3">Trạm / Phòng ban</th>
                        <th className="p-3">SKU</th>
                        <th className="p-3">Loại hàng</th>
                        <th className="p-3 text-right">Tổng Nhập (Phiếu)</th>
                        <th className="p-3 text-right">Tổng Xuất (Phiếu)</th>
                        <th className="p-3 text-right">Tồn hiện tại</th>
                        <th className="p-3 text-center">Truy xuất QR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {reports.stockMovement.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-800/40">
                          <td className="p-3 font-semibold text-white">{m.deptName}</td>
                          <td className="p-3 text-slate-200">{m.skuLabel}</td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                m.itemType === 'FINISHED'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : m.itemType === 'DEFECTIVE'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-cyan-500/20 text-cyan-300'
                              }`}
                            >
                              {m.itemType === 'FINISHED'
                                ? 'Thành phẩm'
                                : m.itemType === 'DEFECTIVE'
                                ? 'Kho lỗi'
                                : 'Bán TP'}
                            </span>
                          </td>
                          <td className="p-3 text-right text-emerald-400 font-semibold">+{m.totalIn}</td>
                          <td className="p-3 text-right text-amber-400 font-semibold">-{m.totalOut}</td>
                          <td className="p-3 text-right font-extrabold text-white">{m.currentStock}</td>
                          <td className="p-3 text-center">
                            <button
                              onClick={() => onScanQr(m.qrCode)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-[10px] font-semibold"
                            >
                              <QrCode className="w-3 h-3" />
                              Quét
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB 3: Thất thoát */}
              {tab === 3 && (
                <div className="space-y-3">
                  {reports.discrepancies.length === 0 ? (
                    <div className="p-8 text-center rounded-xl bg-slate-800/40 border border-slate-800 text-slate-400 text-sm">
                      Chưa ghi nhận phiếu chênh lệch nào. Hãy thử nút <b>"Tình huống lệch số (50 vs 49)"</b> trên thanh công cụ!
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-rose-500/30">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-rose-950/50 text-rose-200">
                          <tr>
                            <th className="p-3">Mã phiếu</th>
                            <th className="p-3">Chặng giao nhận</th>
                            <th className="p-3">Mã hàng / SKU</th>
                            <th className="p-3 text-right">Số gửi</th>
                            <th className="p-3 text-right">Thực đếm</th>
                            <th className="p-3 text-right">Chênh lệch</th>
                            <th className="p-3">Trạng thái</th>
                            <th className="p-3 text-right">Hành động</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {reports.discrepancies.map((d) => (
                            <tr key={d.id} className="hover:bg-slate-800/40">
                              <td className="p-3 font-mono font-bold text-rose-300">{d.slip?.slipCode}</td>
                              <td className="p-3 text-slate-200">
                                {d.fromDept?.name} → {d.toDept?.name}
                              </td>
                              <td className="p-3 font-medium text-white">{d.skuLabel}</td>
                              <td className="p-3 text-right font-semibold">{d.sentQty}</td>
                              <td className="p-3 text-right font-semibold">{d.actualQty}</td>
                              <td className="p-3 text-right font-extrabold text-rose-400">
                                {d.diffQty > 0 ? `+${d.diffQty}` : d.diffQty}
                              </td>
                              <td className="p-3">
                                {d.status === 'OPEN' ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                                    Chưa xử lý
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                                    Đã xử lý
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-right">
                                {d.status === 'OPEN' ? (
                                  <button
                                    disabled={resolvingId === d.id}
                                    onClick={() => handleResolve(d.id)}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                                  >
                                    Xác nhận đã xử lý
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-slate-400">{d.resolution}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: Nợ hàng */}
              {tab === 4 && (
                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-800/80 text-slate-300">
                      <tr>
                        <th className="p-3">Mã đơn nợ</th>
                        <th className="p-3">Khách hàng</th>
                        <th className="p-3">Điểm bán</th>
                        <th className="p-3">SKU</th>
                        <th className="p-3 text-right">SL đặt</th>
                        <th className="p-3 text-right">Tồn Kho tổng</th>
                        <th className="p-3">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {reports.backorders.map((bo) => (
                        <tr key={bo.id} className="hover:bg-slate-800/40">
                          <td className="p-3 font-mono font-bold text-white">{bo.orderCode}</td>
                          <td className="p-3 font-medium text-slate-200">{bo.customerName}</td>
                          <td className="p-3 text-slate-400">{bo.storeBranch}</td>
                          <td className="p-3">
                            {bo.sku.product.productCode} · {bo.sku.color} / {bo.sku.size}
                          </td>
                          <td className="p-3 text-right font-bold text-white">{bo.quantity}</td>
                          <td className="p-3 text-right font-semibold text-sky-300">
                            {bo.khoTongAvailable ?? 0}
                          </td>
                          <td className="p-3">
                            {bo.status === 'READY_TO_SHIP' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                <CheckCircle2 className="w-3 h-3" />
                                Trả được ngay
                              </span>
                            ) : bo.status === 'FULFILLED' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300">
                                Đã trả khách
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">
                                Đang chờ hàng
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB 5: Nhật ký xuất cửa hàng */}
              {tab === 5 && (
                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-800/80 text-slate-300">
                      <tr>
                        <th className="p-3">Mã phiếu xuất</th>
                        <th className="p-3">Từ → Đến</th>
                        <th className="p-3">Chi tiết hàng</th>
                        <th className="p-3">Đơn nợ gộp</th>
                        <th className="p-3">Trạng thái</th>
                        <th className="p-3">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {reports.storeExports.map((ex) => (
                        <tr key={ex.id} className="hover:bg-slate-800/40">
                          <td className="p-3 font-mono font-bold text-sky-300">{ex.slipCode}</td>
                          <td className="p-3 text-slate-200">
                            {ex.fromDept} → {ex.toDept}
                          </td>
                          <td className="p-3 text-slate-300">
                            {ex.items.map((it, i) => (
                              <div key={i}>
                                {it.productCode} ({it.color}/{it.size}): gửi <b>{it.sentQty}</b> / nhận{' '}
                                <b>{it.actualQty ?? '...'}</b>
                              </div>
                            ))}
                          </td>
                          <td className="p-3">
                            {ex.backorderIds.length > 0 ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                Gộp {ex.backorderIds.length} đơn nợ
                              </span>
                            ) : (
                              <span className="text-slate-500">Xuất bổ sung</span>
                            )}
                          </td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                ex.status === 'RECEIVED'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : ex.status === 'DISCREPANCY'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {ex.status === 'RECEIVED'
                                ? 'Đã nhận'
                                : ex.status === 'DISCREPANCY'
                                ? 'Chênh lệch'
                                : 'Đang chuyển'}
                            </span>
                          </td>
                          <td className="p-3 text-slate-400">{ex.note || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
