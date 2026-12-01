import React, { useEffect, useState } from 'react';
import { X, QrCode, MapPin, History, Search, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import type { QrLookupResult, Sku } from '../types/erp';
import { api } from '../api/client';

interface Props {
  initialQrCode?: string | null;
  skus: Sku[];
  onClose: () => void;
}

export const QrScannerModal: React.FC<Props> = ({ initialQrCode, skus, onClose }) => {
  const [query, setQuery] = useState(initialQrCode || skus[0]?.qrCode || '');
  const [result, setResult] = useState<QrLookupResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doLookup = async (code: string) => {
    if (!code.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.lookupQr(code.trim());
      setResult(data);
    } catch (err: any) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (query) {
      doLookup(query);
    }
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-sky-500/40 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-sky-950/30">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/20 text-sky-400">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Quét Tem QR — Truy Xuất Vị Trí Thời Gian Thực</h3>
              <p className="text-xs text-slate-400">Biết hàng đang ở đâu, số tồn từng trạm và lịch sử giao nhận gần nhất</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* Quick SKU selector + search */}
          <div className="flex flex-wrap gap-2">
            <div className="flex-1 flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && doLookup(query)}
                placeholder="Nhập mã QR (VD: QR-MSDR01-KEM-S)..."
                className="flex-1 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
              />
              <button
                onClick={() => doLookup(query)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
              >
                <Search className="w-3.5 h-3.5" />
                Quét QR
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {skus.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setQuery(s.qrCode);
                  doLookup(s.qrCode);
                }}
                className={`px-2 py-1 rounded-md text-[11px] font-medium border transition ${
                  result?.sku.qrCode === s.qrCode
                    ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                    : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {s.product?.productCode} · {s.color}/{s.size}
              </button>
            ))}
          </div>

          {loading && <div className="text-center py-8 text-xs text-slate-400">Đang truy xuất dữ liệu từ Backend...</div>}
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-300">
              {error}
            </div>
          )}

          {result && !loading && (
            <div className="space-y-4">
              {/* SKU Banner */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-sky-950/70 to-emerald-950/50 border border-sky-500/30 flex items-center justify-between">
                <div>
                  <div className="text-xs font-mono text-sky-300">{result.sku.qrCode}</div>
                  <div className="text-base font-bold text-white mt-0.5">
                    {result.sku.productCode} — {result.sku.productName}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    Màu: <b>{result.sku.color}</b> · Size: <b>{result.sku.size}</b>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase text-slate-400">Tổng tồn toàn hệ thống</div>
                  <div className="text-2xl font-extrabold text-emerald-400">{result.totalStock}</div>
                </div>
              </div>

              {/* Current Locations */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                  Vị trí hiện tại ({result.locations.length} trạm có hàng)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {result.locations.map((loc, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-800/70 border border-slate-700 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{loc.deptName}</div>
                        <div className="text-[11px] text-slate-400">
                          {loc.itemType === 'FINISHED'
                            ? 'Thành phẩm'
                            : loc.itemType === 'DEFECTIVE'
                            ? 'Kho lỗi'
                            : `Bán TP (${loc.partName})`}
                        </div>
                      </div>
                      <span
                        className={`text-base font-extrabold ${
                          loc.itemType === 'DEFECTIVE'
                            ? 'text-rose-400'
                            : loc.itemType === 'FINISHED'
                            ? 'text-emerald-400'
                            : 'text-cyan-400'
                        }`}
                      >
                        {loc.quantity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Transfer History */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-sky-400" />
                  Lịch sử giao nhận gần nhất ({result.recentTransfers.length})
                </h4>
                {result.recentTransfers.length === 0 ? (
                  <div className="text-xs text-slate-500 italic bg-slate-800/40 p-3 rounded-lg">
                    Chưa có lịch sử phiếu chuyển cho mã QR này.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {result.recentTransfers.map((tr) => (
                      <div
                        key={tr.id}
                        className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/70 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-sky-300">{tr.slipCode}</span>{' '}
                          <span className="text-slate-300">
                            {tr.fromDept} → {tr.toDept}
                          </span>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {tr.items
                              .map((it) => `Gửi ${it.sentQty} / Thực đếm ${it.actualQty ?? '...'}`)
                              .join(' · ')}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            tr.status === 'RECEIVED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : tr.status === 'DISCREPANCY'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {tr.status === 'RECEIVED' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : tr.status === 'DISCREPANCY' ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {tr.status === 'RECEIVED'
                            ? 'Đã nhận'
                            : tr.status === 'DISCREPANCY'
                            ? 'Chênh lệch'
                            : 'Đang chuyển'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
