import { useCallback, useEffect, useState } from 'react';
import {
  Network,
  Factory,
  Database,
  QrCode,
  BarChart3,
  RotateCcw,
  AlertTriangle,
  Filter,
  CheckCircle2,
  XCircle,
  Info,
  Sparkles,
  Box,
} from 'lucide-react';
import { api } from './api/client';
import type {
  Backorder,
  Department,
  DepartmentFlow,
  ErpRole,
  Product,
  ProductionOrder,
  ReportsOverview,
  SewingLine,
  Sku,
  TransferSlip,
} from './types/erp';
import { ERP_ROLES } from './types/erp';
import { DiagramView } from './components/DiagramView';
import { SimulationView, type ActiveAnimation } from './components/SimulationView';
import { ThreeDView } from './components/ThreeDView';
import { AdminCrudView } from './components/AdminCrudView';
import { DepartmentSidePanel } from './components/DepartmentSidePanel';
import { ConfirmTransferModal, CreateTransferModal } from './components/TransferModals';
import { QrScannerModal } from './components/QrScannerModal';
import { ReportsModal } from './components/ReportsModal';

type ViewMode = '3D' | 'DIAGRAM' | 'SIMULATION' | 'CRUD';

interface Toast {
  id: number;
  msg: string;
  type: 'success' | 'error' | 'info';
}

export default function App() {
  const [view, setView] = useState<ViewMode>('3D');
  const [activeRole, setActiveRole] = useState<ErpRole | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);

  // Dynamic Backend Data
  const [departments, setDepartments] = useState<Department[]>([]);
  const [flows, setFlows] = useState<DepartmentFlow[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [skus, setSkus] = useState<Sku[]>([]);
  const [sewingLines, setSewingLines] = useState<SewingLine[]>([]);
  const [productionOrders, setProductionOrders] = useState<ProductionOrder[]>([]);
  const [slips, setSlips] = useState<TransferSlip[]>([]);
  const [backorders, setBackorders] = useState<Backorder[]>([]);
  const [reports, setReports] = useState<ReportsOverview | null>(null);

  // Interactive Modals & Highlight States
  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [createSlipConfig, setCreateSlipConfig] = useState<{
    fromDeptId?: number;
    toDeptId?: number;
    slipType?: TransferSlip['slipType'];
    stepNumber?: number | null;
  } | null>(null);
  const [confirmingSlip, setConfirmingSlip] = useState<TransferSlip | null>(null);
  const [qrModalCode, setQrModalCode] = useState<string | null>(null);
  const [reportsModalTab, setReportsModalTab] = useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const [activeAnimation, setActiveAnimation] = useState<ActiveAnimation | null>(null);
  const [activeEdgeHighlight, setActiveEdgeHighlight] = useState<{
    fromDeptId: number;
    toDeptId: number;
    status: 'IN_TRANSIT' | 'RECEIVED' | 'DISCREPANCY';
  } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [runningDemo, setRunningDemo] = useState(false);

  const notify = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [deptsData, flowsData, prodsData, skusData, linesData, ordersData, slipsData, boData, repData] =
        await Promise.all([
          api.getDepartments(),
          api.getFlows(),
          api.getProducts(),
          api.getSkus(),
          api.getSewingLines(),
          api.getProductionOrders(),
          api.getTransfers(),
          api.getBackorders(),
          api.getReportsOverview(),
        ]);
      setDepartments(deptsData);
      setFlows(flowsData);
      setProducts(prodsData);
      setSkus(skusData);
      setSewingLines(linesData);
      setProductionOrders(ordersData);
      setSlips(slipsData);
      setBackorders(boData);
      setReports(repData);
    } catch (err: any) {
      notify(`Lỗi tải dữ liệu Backend: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const selectedDept = departments.find((d) => d.id === selectedDeptId) || null;

  const triggerSlipAnimation = (
    type: 'SENT' | 'RECEIVED' | 'DISCREPANCY',
    fromDeptId: number,
    toDeptId: number,
    fromName: string,
    toName: string,
    slipCode: string,
    detail: string
  ) => {
    setActiveAnimation({
      id: `${Date.now()}`,
      type,
      fromName,
      toName,
      slipCode,
      detail,
    });
    setActiveEdgeHighlight({
      fromDeptId,
      toDeptId,
      status: type === 'SENT' ? 'IN_TRANSIT' : type,
    });
    setTimeout(() => {
      setActiveAnimation(null);
    }, 4500);
    setTimeout(() => {
      setActiveEdgeHighlight(null);
    }, 6000);
  };

  // Quick Demo Scenario: "Tình huống lệch số (50 gửi vs 49 thực đếm)"
  const handleRunDemoDiscrepancy = async () => {
    if (runningDemo) return;
    setRunningDemo(true);
    try {
      // Beat 1: Create slip sending 50 pcs from Xưởng may -> QC
      const { slip, expectedActualQty } = await api.runDemoDiscrepancy();
      await refreshAll();
      triggerSlipAnimation(
        'SENT',
        slip.fromDeptId,
        slip.toDeptId,
        slip.fromDept.name,
        slip.toDept.name,
        slip.slipCode,
        'Gửi 50 chiếc (Kịch bản lệch số)...'
      );
      notify(`Nhịp 1: ${slip.fromDept.name} gửi 50 chiếc sang ${slip.toDept.name} (${slip.slipCode})`, 'info');

      // Beat 2 & 3 after 1.8s: QC counts 49 pcs -> RED DISCREPANCY flies to Điều hành SX!
      setTimeout(async () => {
        try {
          const confirmed = await api.confirmTransfer(slip.id, { actualQty: expectedActualQty });
          await refreshAll();
          triggerSlipAnimation(
            'DISCREPANCY',
            confirmed.fromDeptId,
            confirmed.toDeptId,
            confirmed.fromDept.name,
            confirmed.toDept.name,
            confirmed.slipCode,
            `Gửi 50 / Thực đếm 49 (Thiếu 1) → Đã ghi vào Bảng Thất Thoát!`
          );
          notify(
            `LỆCH SỐ! Phiếu ${confirmed.slipCode}: gửi 50 nhưng thực đếm 49. Đã bắn cảnh báo đỏ về Điều hành SX!`,
            'error'
          );
        } catch (e: any) {
          notify(e.message, 'error');
        } finally {
          setRunningDemo(false);
        }
      }, 1900);
    } catch (err: any) {
      notify(err.message, 'error');
      setRunningDemo(false);
    }
  };

  const handleResetDemo = async () => {
    if (!confirm('Khôi phục toàn bộ dữ liệu về trạng thái mẫu ban đầu (19 phòng ban, 8 tổ may)?')) return;
    try {
      await api.resetDemo();
      await refreshAll();
      setSelectedDeptId(null);
      notify('Đã reset về dữ liệu mẫu mặc định thành công!', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const openDiscrepancyCount = reports?.discrepancies.filter((d) => d.status === 'OPEN').length || 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* TOP CONTROL TOOLBAR */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-xl border-b border-slate-800 px-4 py-2.5">
        <div className="max-w-[1680px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-sky-500 flex items-center justify-center shadow-lg shadow-emerald-900/40">
              <Factory className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-white leading-none">
                GARMENT ERP SIMULATOR
              </h1>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Full-Stack · 19 Phòng Ban · Sơ Đồ Tương Tác & Mô Phỏng 3 Nhịp
              </p>
            </div>
          </div>

          {/* 4 View Switcher */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
            {[
              { id: '3D' as const, label: 'Mô phỏng 3D', icon: Box },
              { id: 'DIAGRAM' as const, label: 'Sơ đồ phòng ban', icon: Network },
              { id: 'SIMULATION' as const, label: 'Mô phỏng 2D', icon: Factory },
              { id: 'CRUD' as const, label: 'Quản trị dữ liệu', icon: Database },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  onClick={() => setView(m.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    view === m.id
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Role Filter + Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Role filter */}
            <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1.5 rounded-xl border border-slate-800">
              <Filter className="w-3.5 h-3.5 text-sky-400" />
              <select
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value as any)}
                className="bg-transparent text-xs font-semibold text-slate-200 focus:outline-none"
                title="Lọc theo vai trò ERP"
              >
                <option value="ALL" className="bg-slate-900">
                  Tất cả vai trò
                </option>
                {ERP_ROLES.map((r) => (
                  <option key={r} value={r} className="bg-slate-900">
                    Vai trò: {r}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setQrModalCode(skus[0]?.qrCode || '')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/40 text-sky-300 text-xs font-bold transition"
            >
              <QrCode className="w-3.5 h-3.5" />
              Quét QR
            </button>

            <button
              onClick={() => setReportsModalTab(1)}
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              5 Báo cáo
              {openDiscrepancyCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px]">
                  {openDiscrepancyCount}
                </span>
              )}
            </button>

            <button
              onClick={handleRunDemoDiscrepancy}
              disabled={runningDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-950/60 transition disabled:opacity-50"
              title="Chạy tự động: gửi 50 chiếc -> thực đếm 49 chiếc -> báo đỏ thất thoát"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              {runningDemo ? 'Đang chạy...' : 'Tình huống lệch số (50 vs 49)'}
            </button>

            <button
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
              title="Khôi phục dữ liệu mẫu"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset mẫu
            </button>
          </div>
        </div>
      </header>

      {/* 4 CORE BUSINESS MESSAGES STRIP (Section 7) */}
      <div className="bg-slate-900/50 border-b border-slate-800/80 px-4 py-2">
        <div className="max-w-[1680px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
          {[
            '1. Biết hàng đang ở đâu theo thời gian thực (Bộ đếm trạm, Diagram & Quét QR).',
            '2. Mọi lần chuyển tay đều gửi xác nhận & nhận đếm lại; lệch ở đâu ghi nhận ở đó.',
            '3. Nhìn rõ mã cắt thiếu, tổ may chậm, và đơn nợ nào đã có hàng "Trả được ngay".',
            '4. Số liệu giao nhận hằng ngày tự động cộng dồn thành 5 bảng báo cáo, không nhập lại.',
          ].map((msg, i) => (
            <div
              key={i}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/60 border border-slate-800/80 text-slate-300"
            >
              <Sparkles className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="truncate" title={msg}>
                {msg}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* MAIN WORKSPACE */}
      <main className="flex-1 max-w-[1680px] w-full mx-auto px-4 py-4">
        {loading ? (
          <div className="flex items-center justify-center h-[60vh] text-slate-400 text-sm">
            Đang kết nối Backend API & tải dữ liệu ERP...
          </div>
        ) : view === '3D' ? (
          <ThreeDView
            departments={departments}
            flows={flows}
            sewingLines={sewingLines}
            slips={slips}
            backorders={backorders}
            reports={reports}
            activeRole={activeRole}
            activeAnimation={activeAnimation}
            onSelectDept={(d) => setSelectedDeptId(d.id)}
            onOpenCreateSlip={(fromDeptId, toDeptId, slipType, stepNumber) =>
              setCreateSlipConfig({ fromDeptId, toDeptId, slipType, stepNumber })
            }
            onOpenConfirmSlip={(slip) => setConfirmingSlip(slip)}
          />
        ) : view === 'DIAGRAM' ? (
          <DiagramView
            departments={departments}
            flows={flows}
            slips={slips}
            activeRole={activeRole}
            activeEdgeHighlight={activeEdgeHighlight}
            onSelectDept={(d) => setSelectedDeptId(d.id)}
            onRefresh={refreshAll}
            onNotify={notify}
          />
        ) : view === 'SIMULATION' ? (
          <SimulationView
            departments={departments}
            sewingLines={sewingLines}
            productionOrders={productionOrders}
            skus={skus}
            slips={slips}
            backorders={backorders}
            reports={reports}
            activeRole={activeRole}
            activeAnimation={activeAnimation}
            onSelectDept={(d) => setSelectedDeptId(d.id)}
            onOpenCreateSlip={(fromDeptId, toDeptId, slipType, stepNumber) =>
              setCreateSlipConfig({ fromDeptId, toDeptId, slipType, stepNumber })
            }
            onOpenConfirmSlip={(slip) => setConfirmingSlip(slip)}
            onOpenReports={(t) => setReportsModalTab(t || 1)}
            onScanQr={(code) => setQrModalCode(code)}
            onRefresh={refreshAll}
            onNotify={notify}
          />
        ) : (
          <AdminCrudView
            departments={departments}
            products={products}
            skus={skus}
            sewingLines={sewingLines}
            productionOrders={productionOrders}
            backorders={backorders}
            onRefresh={refreshAll}
            onNotify={notify}
          />
        )}
      </main>

      {/* SIDE PANEL FOR SELECTED DEPARTMENT */}
      {selectedDept && (
        <DepartmentSidePanel
          dept={selectedDept}
          allDepts={departments}
          skus={skus}
          slips={slips}
          activeRole={activeRole}
          onClose={() => setSelectedDeptId(null)}
          onRefresh={refreshAll}
          onOpenCreateSlip={(fromDeptId) => setCreateSlipConfig({ fromDeptId })}
          onOpenConfirmSlip={(slip) => setConfirmingSlip(slip)}
          onScanQr={(code) => setQrModalCode(code)}
          onNotify={notify}
        />
      )}

      {/* CREATE TRANSFER SLIP MODAL (NHỊP 1) */}
      {createSlipConfig && (
        <CreateTransferModal
          departments={departments}
          skus={skus}
          backorders={backorders}
          defaultFromDeptId={createSlipConfig.fromDeptId}
          defaultToDeptId={createSlipConfig.toDeptId}
          defaultSlipType={createSlipConfig.slipType}
          defaultStepNumber={createSlipConfig.stepNumber}
          onClose={() => setCreateSlipConfig(null)}
          onCreated={async (slip) => {
            await refreshAll();
            const totalQty = slip.items.reduce((s, i) => s + i.sentQty, 0);
            triggerSlipAnimation(
              'SENT',
              slip.fromDeptId,
              slip.toDeptId,
              slip.fromDept.name,
              slip.toDept.name,
              slip.slipCode,
              `Đang chuyển ${totalQty} sản phẩm`
            );
            notify(`Nhịp 1: Đã tạo & gửi phiếu ${slip.slipCode} (${totalQty} sp)`, 'success');
          }}
          onNotify={notify}
        />
      )}

      {/* CONFIRM TRANSFER SLIP MODAL (NHỊP 2 & 3) */}
      {confirmingSlip && (
        <ConfirmTransferModal
          slip={confirmingSlip}
          onClose={() => setConfirmingSlip(null)}
          onConfirmed={async (res) => {
            await refreshAll();
            triggerSlipAnimation(
              res.hasDiscrepancy ? 'DISCREPANCY' : 'RECEIVED',
              res.fromDeptId,
              res.toDeptId,
              res.fromDept.name,
              res.toDept.name,
              res.slipCode,
              res.hasDiscrepancy
                ? 'Phát hiện chênh lệch số lượng! Đã ghi vào Bảng Thất Thoát.'
                : 'Đếm đủ 100%! Đã cập nhật tồn kho hai bên.'
            );
            notify(
              res.hasDiscrepancy
                ? `Phiếu ${res.slipCode} CHÊNH LỆCH! Đã ghi nhận Thất thoát tại Điều hành SX.`
                : `Phiếu ${res.slipCode} ĐÃ NHẬN ĐỦ! Tồn kho đã tự động đồng bộ.`,
              res.hasDiscrepancy ? 'error' : 'success'
            );
          }}
          onNotify={notify}
        />
      )}

      {/* QR SCANNER MODAL */}
      {qrModalCode !== null && (
        <QrScannerModal
          initialQrCode={qrModalCode}
          skus={skus}
          onClose={() => setQrModalCode(null)}
        />
      )}

      {/* 5 REPORTS MODAL */}
      {reportsModalTab !== null && (
        <ReportsModal
          reports={reports}
          initialTab={reportsModalTab}
          onClose={() => setReportsModalTab(null)}
          onRefresh={refreshAll}
          onScanQr={(code) => {
            setReportsModalTab(null);
            setQrModalCode(code);
          }}
          onNotify={notify}
        />
      )}

      {/* TOAST NOTIFICATIONS */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-3.5 py-2.5 rounded-xl border shadow-xl text-xs font-medium flex items-center gap-2 backdrop-blur-md ${
              t.type === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
                : t.type === 'error'
                ? 'bg-rose-950/95 border-rose-500/60 text-rose-100'
                : 'bg-slate-900/95 border-sky-500/50 text-sky-100'
            }`}
          >
            {t.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : t.type === 'error' ? (
              <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-sky-400 shrink-0" />
            )}
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
