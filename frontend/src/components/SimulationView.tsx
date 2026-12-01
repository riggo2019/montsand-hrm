import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Tablet,
  FileSpreadsheet,
  Phone,
  Scissors,
  CheckCircle2,
  AlertTriangle,
  Send,
  Bell,
  QrCode,
  BarChart3,
  Package,
  Store,
  UserCheck,
  Users,
  ArrowRight,
  Layers,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  Backorder,
  Department,
  ErpRole,
  ProductionOrder,
  ReportsOverview,
  SewingLine,
  Sku,
  TransferSlip,
} from '../types/erp';
import { api } from '../api/client';

export interface ActiveAnimation {
  id: string;
  type: 'SENT' | 'RECEIVED' | 'DISCREPANCY';
  fromName: string;
  toName: string;
  slipCode: string;
  detail: string;
}

interface Props {
  departments: Department[];
  sewingLines: SewingLine[];
  productionOrders: ProductionOrder[];
  skus: Sku[];
  slips: TransferSlip[];
  backorders: Backorder[];
  reports: ReportsOverview | null;
  activeRole: ErpRole | 'ALL';
  activeAnimation: ActiveAnimation | null;
  onSelectDept: (dept: Department) => void;
  onOpenCreateSlip: (
    fromDeptId: number,
    toDeptId?: number,
    slipType?: TransferSlip['slipType'],
    stepNumber?: number | null
  ) => void;
  onOpenConfirmSlip: (slip: TransferSlip) => void;
  onOpenReports: (tab?: 1 | 2 | 3 | 4 | 5) => void;
  onScanQr: (qrCode: string) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

// Animated mini characters: Tablet (ERP) vs Paper/Spreadsheet/Phone (No ERP)
const StaffCharacters: React.FC<{ count: number; isErp: boolean; deptCode: string }> = ({
  count,
  isErp,
  deptCode,
}) => {
  const displayCount = Math.min(Math.max(count, 1), 6);
  return (
    <div className="flex items-center gap-1.5 py-1">
      {Array.from({ length: displayCount }).map((_, idx) => (
        <motion.div
          key={idx}
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 1.6 + (idx % 3) * 0.35, repeat: Infinity, ease: 'easeInOut', delay: idx * 0.15 }}
          className={`relative w-7 h-7 rounded-full flex items-center justify-center border ${
            isErp
              ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/40 text-amber-300'
          }`}
          title={isErp ? 'Nhân viên thao tác trên máy tính bảng ERP' : 'Nhân viên làm việc với giấy / bảng tính / điện thoại'}
        >
          {isErp ? (
            <Tablet className="w-3.5 h-3.5" />
          ) : idx % 2 === 0 ? (
            <FileSpreadsheet className="w-3.5 h-3.5" />
          ) : (
            <Phone className="w-3.5 h-3.5" />
          )}
          {deptCode === 'CUA_HANG' && idx === displayCount - 1 && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-sky-400 animate-ping" />
          )}
        </motion.div>
      ))}
      {count > 6 && <span className="text-[10px] text-slate-400 font-semibold">+{count - 6}</span>}
    </div>
  );
};

export const SimulationView: React.FC<Props> = ({
  departments,
  sewingLines,
  productionOrders,
  skus,
  slips,
  backorders,
  reports,
  activeRole,
  activeAnimation,
  onSelectDept,
  onOpenCreateSlip,
  onOpenConfirmSlip,
  onOpenReports,
  onScanQr,
  onRefresh,
  onNotify,
}) => {
  const allCutOrders = useMemo(
    () => productionOrders.flatMap((po) => po.cutOrders),
    [productionOrders]
  );

  // Quick inline states for Phòng cắt ("Thực cắt"), Kho BTP ("Cấp đủ bộ + QR"), Xưởng may ("Báo may xong")
  const [cutOrderId, setCutOrderId] = useState<number>(allCutOrders[0]?.id || 0);
  const [cutAddQty, setCutAddQty] = useState<number>(10);
  const [issueLineId, setIssueLineId] = useState<number>(sewingLines[2]?.id || sewingLines[0]?.id || 0); // default Tổ 3 to top-up missing part easily!
  const [issueSkuId, setIssueSkuId] = useState<number>(skus[2]?.id || skus[0]?.id || 0);
  const [issueQty, setIssueQty] = useState<number>(15);
  const [sewQtyByLine, setSewQtyByLine] = useState<Record<number, number>>({});
  const [floatingCard, setFloatingCard] = useState<{ deptCode: string; text: string; ok: boolean } | null>(null);

  const triggerFloatingCard = (deptCode: string, text: string, ok = true) => {
    setFloatingCard({ deptCode, text, ok });
    setTimeout(() => setFloatingCard((cur) => (cur?.text === text ? null : cur)), 3800);
  };

  const deptByCode = (code: string) => departments.find((d) => d.code === code);
  const openDiscrepancies = reports?.discrepancies.filter((d) => d.status === 'OPEN') || [];
  const inTransitSlips = slips.filter((s) => s.status === 'IN_TRANSIT');
  const readyBackorders = backorders.filter((b) => b.status === 'READY_TO_SHIP');

  const isDimmed = (dept?: Department) => {
    if (!dept || activeRole === 'ALL') return false;
    return dept.erpRole !== activeRole;
  };

  const handleActualCut = async () => {
    const targetId = cutOrderId || allCutOrders[0]?.id;
    if (!targetId) return;
    try {
      await api.submitActualCut({ cutOrderId: targetId, addQty: cutAddQty });
      await onRefresh();
      triggerFloatingCard('PHONG_CAT', `Thực cắt +${cutAddQty} BTP · Đã cộng tồn Phòng cắt!`);
      onNotify(`Đã ghi nhận Thực cắt +${cutAddQty} bán thành phẩm`, 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleIssueToLine = async () => {
    const lineId = issueLineId || sewingLines[0]?.id;
    const skuId = issueSkuId || skus[0]?.id;
    if (!lineId || !skuId) return;
    try {
      const res = await api.issueToLine({ sewingLineId: lineId, skuId, quantity: issueQty });
      await onRefresh();
      triggerFloatingCard('KHO_BTP', `Cấp đủ bộ + In ${res.qrPrinted} tem QR (${res.qrCode})`);
      onNotify(`Kho BTP đã cấp ${issueQty} bộ đủ mảnh & in tem QR`, 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleSewingComplete = async (line: SewingLine) => {
    const qty = sewQtyByLine[line.id] || 5;
    // Choose SKU from line's cutOrders or inventories or first SKU
    const skuId =
      line.cutOrders[0]?.skuId || line.inventories[0]?.skuId || skus[0]?.id;
    if (!skuId) return;
    try {
      await api.reportSewingComplete({ sewingLineId: line.id, skuId, quantity: qty });
      await onRefresh();
      triggerFloatingCard('XUONG_MAY', `${line.name}: Báo may xong +${qty} TP (tự trừ BTP)`);
      onNotify(`${line.name} báo may xong +${qty} thành phẩm!`, 'success');
    } catch (err: any) {
      triggerFloatingCard('XUONG_MAY', `CHẶN: ${line.name} thiếu mảnh BTP!`, false);
      onNotify(err.message, 'error');
    }
  };

  const productionDepts = departments.filter((d) => d.block === 'PRODUCTION');
  const warehouseStoreDepts = departments.filter((d) => d.block === 'WAREHOUSE_STORE');
  const noErpDepts = departments.filter((d) => d.block === 'NO_ERP_BLOCK');

  return (
    <div className="space-y-5 pb-10 relative">
      {/* 3-BEAT FLYING SLIP & RED DISCREPANCY ALERT OVERLAY */}
      <AnimatePresence>
        {activeAnimation && (
          <motion.div
            key={activeAnimation.id}
            initial={{ opacity: 0, y: -30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -25, scale: 0.9 }}
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3.5 rounded-2xl border-2 shadow-2xl backdrop-blur-xl flex items-center gap-3.5 max-w-xl ${
              activeAnimation.type === 'DISCREPANCY'
                ? 'bg-rose-950/95 border-rose-500 text-rose-100 shadow-rose-900/60'
                : activeAnimation.type === 'RECEIVED'
                ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100 shadow-emerald-900/60'
                : 'bg-amber-950/95 border-amber-400 text-amber-100 shadow-amber-900/60'
            }`}
          >
            <motion.div
              animate={{ x: activeAnimation.type === 'SENT' ? [0, 12, 0] : [0, -4, 4, 0] }}
              transition={{ duration: 0.7, repeat: Infinity }}
              className="p-2.5 rounded-xl bg-black/30"
            >
              {activeAnimation.type === 'DISCREPANCY' ? (
                <AlertTriangle className="w-6 h-6 text-rose-400" />
              ) : activeAnimation.type === 'RECEIVED' ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              ) : (
                <Send className="w-6 h-6 text-amber-400" />
              )}
            </motion.div>
            <div className="text-xs">
              <div className="font-extrabold text-sm flex items-center gap-2">
                <span>
                  {activeAnimation.type === 'SENT'
                    ? `NHỊP 1 · ĐANG CHUYỂN (${activeAnimation.slipCode})`
                    : activeAnimation.type === 'RECEIVED'
                    ? `NHỊP 3 · ĐÃ NHẬN ĐỦ (${activeAnimation.slipCode})`
                    : `NHỊP 3 · CHÊNH LỆCH → BÁO ĐỎ VỀ BẢNG THẤT THOÁT!`}
                </span>
              </div>
              <div className="opacity-90 mt-0.5">
                <b>{activeAnimation.fromName}</b> → <b>{activeAnimation.toName}</b> · {activeAnimation.detail}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIVE IN-TRANSIT SLIPS BAR (Nhịp 1 → Nhịp 2) */}
      {inTransitSlips.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
            <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              Phiếu đang chuyển ({inTransitSlips.length}) — Nhịp 2: Bên nhận đếm lại & xác nhận
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {inTransitSlips.map((slip) => (
              <button
                key={slip.id}
                onClick={() => onOpenConfirmSlip(slip)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/50 text-xs font-semibold text-amber-200 transition"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>
                  {slip.slipCode}: {slip.fromDept.name} → {slip.toDept.name} (
                  {slip.items.reduce((s, i) => s + i.sentQty, 0)} sp)
                </span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-bold">Đếm & Nhận</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4-STEP FINISHED GOODS FLOW BAR */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 via-sky-950/40 to-slate-900 border border-sky-500/30">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-sky-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
              Luồng Thành Phẩm 4 Phiếu Chuẩn ERP (Bấm từng bước để tạo phiếu nhanh)
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Mỗi bước đều qua 3 nhịp: Tạo & Gửi → Nhận & Đếm lại → Đủ (Xanh) / Lệch (Đỏ)
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          {[
            { step: 1 as const, from: 'XUONG_MAY', to: 'QC', label: 'Phiếu 1/4', desc: 'Tổ may → Kiểm TP' },
            { step: 2 as const, from: 'QC', to: 'KHO_BTP', label: 'Phiếu 2/4', desc: 'Kiểm TP → Quản lý xưởng' },
            { step: 3 as const, from: 'KHO_BTP', to: 'DIEU_HANH_SX', label: 'Phiếu 3/4', desc: 'Quản lý xưởng → Kế toán SX' },
            { step: 4 as const, from: 'DIEU_HANH_SX', to: 'KHO_TONG', label: 'Phiếu 4/4', desc: 'Kế toán SX → Kho tổng' },
          ].map((item) => {
            const fromD = deptByCode(item.from);
            const toD = deptByCode(item.to);
            return (
              <button
                key={item.step}
                onClick={() =>
                  fromD && toD && onOpenCreateSlip(fromD.id, toD.id, 'FINISHED_GOODS_4_STEPS', item.step)
                }
                className="p-3 rounded-xl bg-slate-900/90 hover:bg-sky-950/70 border border-slate-700 hover:border-sky-400 transition text-left group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-sky-400">{item.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-300 group-hover:translate-x-0.5 transition" />
                </div>
                <div className="text-xs font-bold text-white mt-1">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION A: KHỐI SẢN XUẤT */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            A. Khối Sản Xuất ({productionDepts.length} bộ phận)
          </h2>
          <span className="text-xs text-slate-400">Nhân vật cầm tablet (ERP) vs sổ giấy/bản vẽ (Chưa ERP)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {productionDepts.map((dept) => {
            const isErp = dept.erpStatus !== 'NO_ERP';
            const dimmed = isDimmed(dept);
            const incoming = slips.filter((s) => s.toDeptId === dept.id && s.status === 'IN_TRANSIT');
            const isFloating = floatingCard?.deptCode === dept.code;

            return (
              <div
                key={dept.id}
                className={`relative rounded-2xl p-4 border transition-all flex flex-col justify-between ${
                  isErp
                    ? 'bg-slate-900/90 border-emerald-500/40 hover:border-emerald-400'
                    : 'bg-slate-900/60 border-dashed border-amber-500/40'
                } ${dimmed ? 'opacity-20 scale-[0.98]' : 'opacity-100'}`}
              >
                {/* Floating action card when ERP action executes */}
                <AnimatePresence>
                  {isFloating && floatingCard && (
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: -8 }}
                      exit={{ opacity: 0, y: -20 }}
                      className={`absolute -top-3 left-3 right-3 z-20 px-3 py-1.5 rounded-xl text-[11px] font-bold shadow-xl border ${
                        floatingCard.ok
                          ? 'bg-emerald-600 border-emerald-300 text-white'
                          : 'bg-rose-600 border-rose-300 text-white'
                      }`}
                    >
                      {floatingCard.text}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  {/* Top Inventory Counter Bar */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isErp
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {dept.erpRole || 'Chưa dùng ERP'}
                    </span>
                    {isErp && (
                      <div className="flex items-center gap-1.5 text-[11px] font-bold bg-slate-950/90 px-2 py-0.5 rounded-lg border border-slate-800">
                        <span className="text-cyan-400">BTP:{dept.inventorySummary.semiFinishedQty}</span>
                        <span className="text-emerald-400">TP:{dept.inventorySummary.finishedQty}</span>
                        {dept.inventorySummary.defectiveQty > 0 && (
                          <span className="text-rose-400">Lỗi:{dept.inventorySummary.defectiveQty}</span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Title + Animated Staff */}
                  <button
                    onClick={() => onSelectDept(dept)}
                    className="text-left w-full group"
                  >
                    <h4 className="text-sm font-bold text-white group-hover:text-emerald-300 transition">
                      {dept.name}
                    </h4>
                    <p className="text-[11px] text-slate-400 line-clamp-1">{dept.subtitle}</p>
                  </button>

                  <div className="my-2">
                    <StaffCharacters count={dept.staffCount} isErp={isErp} deptCode={dept.code} />
                  </div>

                  {/* Station-specific live control widgets */}
                  {dept.code === 'DIEU_HANH_SX' && (
                    <div className="mt-2 space-y-2">
                      <div
                        className={`p-2.5 rounded-xl border flex items-center justify-between ${
                          openDiscrepancies.length > 0
                            ? 'bg-rose-950/60 border-rose-500/70 animate-pulse'
                            : 'bg-slate-950/80 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <ShieldAlert
                            className={`w-4 h-4 ${
                              openDiscrepancies.length > 0 ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          />
                          <span className={openDiscrepancies.length > 0 ? 'text-rose-300' : 'text-slate-300'}>
                            Bảng Thất Thoát
                          </span>
                        </div>
                        <button
                          onClick={() => onOpenReports(3)}
                          className={`px-2 py-0.5 rounded text-xs font-extrabold ${
                            openDiscrepancies.length > 0
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-800 text-emerald-400'
                          }`}
                        >
                          {openDiscrepancies.length} lệch số
                        </button>
                      </div>
                      <button
                        onClick={() => onOpenReports(1)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        Mở 5 Bảng Báo Cáo ERP
                      </button>
                    </div>
                  )}

                  {dept.code === 'PHONG_CAT' && allCutOrders.length > 0 && (
                    <div className="mt-2 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase text-cyan-400 flex items-center gap-1">
                        <Scissors className="w-3 h-3" /> Nhập "Thực cắt" theo cây vải
                      </div>
                      <select
                        value={cutOrderId || allCutOrders[0]?.id}
                        onChange={(e) => setCutOrderId(Number(e.target.value))}
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-white"
                      >
                        {allCutOrders.map((co) => (
                          <option key={co.id} value={co.id}>
                            {co.cutCode} · {co.sku.product.productCode} ({co.sku.size}) [{co.actualCutQty}/{co.targetCutQty}]
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={cutAddQty}
                          onChange={(e) => setCutAddQty(Number(e.target.value))}
                          className="w-16 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white font-bold"
                        />
                        <button
                          onClick={handleActualCut}
                          className="flex-1 px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold"
                        >
                          + Ghi Thực cắt
                        </button>
                      </div>
                    </div>
                  )}

                  {dept.code === 'KHO_BTP' && sewingLines.length > 0 && (
                    <div className="mt-2 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
                        <QrCode className="w-3 h-3" /> Cấp đủ bộ cho Tổ & In tem QR
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <select
                          value={issueLineId || sewingLines[0]?.id}
                          onChange={(e) => setIssueLineId(Number(e.target.value))}
                          className="px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-white"
                        >
                          {sewingLines.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={issueSkuId || skus[0]?.id}
                          onChange={(e) => setIssueSkuId(Number(e.target.value))}
                          className="px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-white"
                        >
                          {skus.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.product?.productCode} ({s.size})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={issueQty}
                          onChange={(e) => setIssueQty(Number(e.target.value))}
                          className="w-14 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white font-bold"
                        />
                        <button
                          onClick={handleIssueToLine}
                          className="flex-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                        >
                          Cấp bộ + In QR
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer action row */}
                <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  {incoming.length > 0 ? (
                    <button
                      onClick={() => onOpenConfirmSlip(incoming[0])}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] animate-pulse"
                    >
                      Cần nhận ({incoming.length})
                    </button>
                  ) : isErp ? (
                    <button
                      onClick={() => onOpenCreateSlip(dept.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white text-[11px] font-semibold transition"
                    >
                      <Send className="w-3 h-3" />
                      Tạo phiếu
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-500 italic">Ghi sổ giấy / Excel</span>
                  )}
                  <button
                    onClick={() => onSelectDept(dept)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-[11px] text-slate-300"
                  >
                    Chi tiết
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* 8 SEWING LINES FLOOR (7 Tổ may + 1 Tổ gia công) */}
        <div
          className={`p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/35 transition ${
            activeRole !== 'ALL' && activeRole !== 'Trưởng may' ? 'opacity-25' : 'opacity-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-emerald-400" />
                Sàn Xưởng May — {sewingLines.length} Dãy Chuyền (7 Tổ may + 1 Tổ gia công)
              </h3>
              <p className="text-[11px] text-slate-400">
                Ràng buộc ERP: Nếu tổ chưa nhận đủ 4 mảnh (Thân chính, Lót, Phối, Chi tiết gia công) → hệ thống <b>CHẶN không cho Báo may xong</b> (thử bấm <b>Tổ may 3</b>!).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {sewingLines.map((line) => {
              const cut = line.cutOrders[0];
              const pct =
                cut && cut.actualCutQty > 0 ? Math.round((cut.sewnQty / cut.actualCutQty) * 100) : 0;
              const skuId = cut?.skuId || line.inventories[0]?.skuId;
              const partsForSku = line.inventories.filter((p) => p.skuId === skuId);
              const reqParts = ['Thân chính', 'Lót', 'Phối', 'Chi tiết gia công'];
              const missing = reqParts.filter(
                (rp) => !(partsForSku.find((p) => p.partName === rp)?.quantity || 0)
              );

              return (
                <div
                  key={line.id}
                  className={`p-3 rounded-xl border ${
                    line.isSubcontract
                      ? 'bg-purple-950/25 border-purple-500/40'
                      : missing.length > 0 && skuId
                      ? 'bg-rose-950/20 border-rose-500/40'
                      : 'bg-slate-950/75 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-xs text-white">{line.name}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        line.isSubcontract
                          ? 'bg-purple-500/20 text-purple-300'
                          : pct > 0 && pct < 40
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {line.isSubcontract ? 'Gia công' : pct > 0 && pct < 40 ? 'Chậm' : 'Hoạt động'}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="mb-2">
                    <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                      <span>{cut ? `${cut.sku.product.productCode} (${cut.sku.size})` : 'Sẵn sàng nhận lệnh'}</span>
                      <span className="font-bold text-white">{cut ? `${cut.sewnQty}/${cut.actualCutQty} (${pct}%)` : '0%'}</span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${pct < 40 && cut ? 'bg-rose-500' : 'bg-emerald-500'}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  {/* 4-part completeness chips */}
                  <div className="flex flex-wrap gap-1 mb-2.5">
                    {reqParts.map((rp) => {
                      const q = partsForSku.find((p) => p.partName === rp)?.quantity || 0;
                      return (
                        <span
                          key={rp}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${
                            q > 0
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {rp}: {q}
                        </span>
                      );
                    })}
                  </div>

                  {/* Báo may xong action */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      value={sewQtyByLine[line.id] ?? 5}
                      onChange={(e) =>
                        setSewQtyByLine((prev) => ({ ...prev, [line.id]: Number(e.target.value) }))
                      }
                      className="w-12 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white text-center font-bold"
                    />
                    <button
                      onClick={() => handleSewingComplete(line)}
                      className={`flex-1 py-1 rounded-lg text-[11px] font-bold transition ${
                        missing.length > 0 && skuId
                          ? 'bg-rose-600/80 hover:bg-rose-500 text-white'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      Báo may xong
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION B: KHO TỔNG & CỬA HÀNG (2 điểm bán + Đơn nợ) */}
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold text-sky-400 uppercase tracking-wider flex items-center gap-2">
          <Store className="w-4 h-4" />
          B. Kho Tổng & Cửa Hàng (Một phần trên ERP · Trả đơn nợ tự động)
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {warehouseStoreDepts.map((dept) => {
            const dimmed = isDimmed(dept);
            const incoming = slips.filter((s) => s.toDeptId === dept.id && s.status === 'IN_TRANSIT');
            const storeDept = deptByCode('CUA_HANG');

            return (
              <div
                key={dept.id}
                className={`rounded-2xl p-4 bg-slate-900/90 border border-sky-500/40 space-y-3 transition ${
                  dimmed ? 'opacity-20' : 'opacity-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300">
                        {dept.erpRole}
                      </span>
                      <span className="text-xs font-bold text-emerald-400">
                        Tồn TP: {dept.inventorySummary.finishedQty}
                      </span>
                    </div>
                    <h3
                      onClick={() => onSelectDept(dept)}
                      className="text-base font-bold text-white mt-1 cursor-pointer hover:text-sky-300"
                    >
                      {dept.name}
                    </h3>
                    <p className="text-xs text-slate-400">{dept.subtitle}</p>
                  </div>
                  <StaffCharacters count={dept.staffCount} isErp={true} deptCode={dept.code} />
                </div>

                {/* Kho tổng: "Trả được ngay" & Xuất gộp đơn nợ */}
                {dept.code === 'KHO_TONG' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-300">
                        Mục "Trả được ngay" ({readyBackorders.length} đơn nợ đủ hàng)
                      </span>
                      {storeDept && (
                        <button
                          onClick={() => onOpenCreateSlip(dept.id, storeDept.id, 'STORE_EXPORT')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Xuất gộp đơn nợ → Cửa hàng
                        </button>
                      )}
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {backorders
                        .filter((b) => b.status !== 'FULFILLED')
                        .map((bo) => (
                          <div
                            key={bo.id}
                            className="p-2 rounded-lg bg-slate-950/75 border border-slate-800 flex items-center justify-between text-xs"
                          >
                            <div>
                              <span className="font-bold text-white">{bo.orderCode}</span> · {bo.customerName}{' '}
                              <span className="text-slate-400">
                                ({bo.sku.product.productCode} {bo.sku.size} × {bo.quantity})
                              </span>
                            </div>
                            {bo.status === 'READY_TO_SHIP' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                                Trả được ngay
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">
                                Đang chờ (Tồn {bo.khoTongAvailable ?? 0})
                              </span>
                            )}
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Cửa hàng: 2 điểm bán + khách đứng chờ đơn nợ */}
                {dept.code === 'CUA_HANG' && (
                  <div className="space-y-2">
                    {incoming.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/50 flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300">
                          Có {incoming.length} phiếu từ Kho tổng đang tới!
                        </span>
                        <button
                          onClick={() => onOpenConfirmSlip(incoming[0])}
                          className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                        >
                          Xác nhận nhận & Trả đơn nợ
                        </button>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {['Cửa hàng 1 - Flagship Q1', 'Cửa hàng 2 - Showroom HN'].map((branch) => {
                        const branchOrders = backorders.filter((b) => b.storeBranch === branch);
                        return (
                          <div key={branch} className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1.5">
                            <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5" />
                              {branch}
                            </div>
                            {branchOrders.map((bo) => (
                              <div key={bo.id} className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-300 truncate">{bo.customerName}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    bo.status === 'FULFILLED'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : bo.status === 'READY_TO_SHIP'
                                      ? 'bg-sky-500/20 text-sky-300'
                                      : 'bg-amber-500/20 text-amber-300'
                                  }`}
                                >
                                  {bo.status === 'FULFILLED'
                                    ? 'Đã trả ✓'
                                    : bo.status === 'READY_TO_SHIP'
                                    ? 'Chờ xuất'
                                    : 'Đang chờ'}
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quick QR chips */}
                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {dept.inventories
                      .filter((i) => i.quantity > 0)
                      .slice(0, 3)
                      .map((inv) => (
                        <button
                          key={inv.id}
                          onClick={() => onScanQr(inv.sku.qrCode)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-sky-600/30 text-[10px] text-sky-300"
                        >
                          <QrCode className="w-3 h-3" />
                          {inv.sku.product.productCode} {inv.sku.size}: <b>{inv.quantity}</b>
                        </button>
                      ))}
                  </div>
                  <button
                    onClick={() => onSelectDept(dept)}
                    className="text-xs text-slate-400 hover:text-white underline"
                  >
                    Xem kho & thao tác
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION C: 9 BỘ PHẬN CHƯA DÙNG ERP */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-amber-400 uppercase tracking-wider flex items-center gap-2">
            <Users className="w-4 h-4" />
            C. Khối Chưa Dùng ERP ({noErpDepts.length} bộ phận · Giấy tờ, bảng tính, điện thoại)
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {noErpDepts.map((dept) => {
            const dimmed = activeRole !== 'ALL';
            return (
              <div
                key={dept.id}
                onClick={() => onSelectDept(dept)}
                className={`p-3.5 rounded-2xl bg-slate-900/55 border border-dashed border-amber-500/35 hover:border-amber-400/70 cursor-pointer transition ${
                  dimmed ? 'opacity-20' : 'opacity-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-100">{dept.name}</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">{dept.subtitle}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-300 font-semibold shrink-0">
                    Chưa ERP
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <StaffCharacters count={dept.staffCount} isErp={false} deptCode={dept.code} />
                  <span className="text-[10px] text-slate-500">{dept.tasks.length} đầu việc</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
