import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type Connection,
  type NodeProps,
} from '@xyflow/react';
import {
  Tablet,
  FileText,
  Save,
  Trash2,
  Bell,
  Package,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import type { Department, DepartmentFlow, ErpRole, TransferSlip } from '../types/erp';
import { api } from '../api/client';

interface DeptNodeData extends Record<string, unknown> {
  dept: Department;
  dimmed: boolean;
  highlighted: boolean;
  onSelect: (dept: Department) => void;
}

const DepartmentNode: React.FC<NodeProps> = ({ data }) => {
  const { dept, dimmed, highlighted, onSelect } = data as DeptNodeData;
  const isFullErp = dept.erpStatus === 'FULL_ERP';
  const isPartialErp = dept.erpStatus === 'PARTIAL_ERP';
  const isNoErp = dept.erpStatus === 'NO_ERP';

  const borderStyle = isFullErp
    ? 'border-2 border-emerald-500/80 bg-slate-900/95 shadow-lg shadow-emerald-950/60'
    : isPartialErp
    ? 'border-2 border-sky-400/80 bg-slate-900/95 shadow-lg shadow-sky-950/60'
    : 'border-2 border-dashed border-amber-500/60 bg-slate-900/85';

  return (
    <div
      onClick={() => onSelect(dept)}
      className={`w-[248px] rounded-xl p-3 cursor-pointer transition-all duration-200 select-none ${borderStyle} ${
        dimmed ? 'opacity-20 scale-95' : 'opacity-100 hover:scale-[1.02]'
      } ${highlighted ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-slate-950' : ''}`}
    >
      <Handle type="target" position={Position.Left} className="!w-2.5 !h-2.5 !bg-emerald-400 !border-slate-900" />
      <Handle type="target" position={Position.Top} id="top" className="!w-2.5 !h-2.5 !bg-emerald-400 !border-slate-900" />

      {/* Top row: status badge + pending count */}
      <div className="flex items-center justify-between gap-1.5 mb-1.5">
        <div className="flex items-center gap-1 min-w-0">
          {!isNoErp ? (
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                isFullErp
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-sky-500/20 text-sky-300'
              }`}
            >
              <Tablet className="w-3 h-3" />
              {dept.erpRole || 'ERP'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300">
              <FileText className="w-3 h-3" />
              Giấy / Excel
            </span>
          )}
        </div>
        {dept.pendingIncomingCount > 0 && (
          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-slate-950 animate-pulse">
            <Bell className="w-2.5 h-2.5" />
            {dept.pendingIncomingCount} chờ nhận
          </span>
        )}
      </div>

      {/* Name & subtitle */}
      <div className="font-bold text-sm text-white leading-snug truncate">{dept.name}</div>
      <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{dept.subtitle}</div>

      {/* Live Inventory Counters on ERP nodes */}
      {!isNoErp ? (
        <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-2">
            <span className="text-cyan-300 font-semibold" title="Bán thành phẩm">
              BTP: {dept.inventorySummary.semiFinishedQty}
            </span>
            <span className="text-emerald-300 font-semibold" title="Thành phẩm">
              TP: {dept.inventorySummary.finishedQty}
            </span>
            {dept.inventorySummary.defectiveQty > 0 && (
              <span className="text-rose-400 font-semibold flex items-center gap-0.5" title="Hàng lỗi">
                <AlertTriangle className="w-3 h-3" />
                {dept.inventorySummary.defectiveQty}
              </span>
            )}
          </div>
          <span className="text-[10px] text-slate-500 flex items-center gap-0.5">
            <Package className="w-3 h-3" />
            {dept.inventorySummary.totalQty}
          </span>
        </div>
      ) : (
        <div className="mt-2 pt-1.5 border-t border-slate-800/70 flex items-center justify-between text-[10px] text-slate-500">
          <span>Chưa kết nối ERP</span>
          <span>{dept.staffCount} nhân sự</span>
        </div>
      )}

      <Handle type="source" position={Position.Right} className="!w-2.5 !h-2.5 !bg-sky-400 !border-slate-900" />
      <Handle type="source" position={Position.Bottom} id="bottom" className="!w-2.5 !h-2.5 !bg-sky-400 !border-slate-900" />
    </div>
  );
};

const GroupHeaderNode: React.FC<NodeProps> = ({ data }) => {
  const { title, badge, color } = data as { title: string; badge: string; color: string };
  return (
    <div
      className={`pointer-events-none px-4 py-2 rounded-xl border ${color} backdrop-blur-sm flex items-center gap-2.5`}
    >
      <Layers className="w-4 h-4" />
      <span className="font-bold text-xs uppercase tracking-wider">{title}</span>
      <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/30">{badge}</span>
    </div>
  );
};

const nodeTypes = {
  department: DepartmentNode,
  groupHeader: GroupHeaderNode,
};

interface Props {
  departments: Department[];
  flows: DepartmentFlow[];
  slips: TransferSlip[];
  activeRole: ErpRole | 'ALL';
  activeEdgeHighlight: { fromDeptId: number; toDeptId: number; status: 'IN_TRANSIT' | 'RECEIVED' | 'DISCREPANCY' } | null;
  onSelectDept: (dept: Department) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const DiagramView: React.FC<Props> = ({
  departments,
  flows,
  slips,
  activeRole,
  activeEdgeHighlight,
  onSelectDept,
  onRefresh,
  onNotify,
}) => {
  const [newFlowType, setNewFlowType] = useState<DepartmentFlow['flowType']>('MAIN_PRODUCTION');
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [dirtyPositions, setDirtyPositions] = useState(false);

  // Compute React Flow nodes from backend departments + 3 swimlane header markers
  const initialNodes = useMemo<Node[]>(() => {
    const headers: Node[] = [
      {
        id: 'header-prod',
        type: 'groupHeader',
        position: { x: 60, y: 8 },
        draggable: false,
        selectable: false,
        data: {
          title: 'A. Khối Sản Xuất (ERP Cốt Lõi + Hỗ Trợ)',
          badge: '8 bộ phận',
          color: 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300',
        },
      },
      {
        id: 'header-store',
        type: 'groupHeader',
        position: { x: 1060, y: 65 },
        draggable: false,
        selectable: false,
        data: {
          title: 'B. Kho Tổng & Cửa Hàng',
          badge: 'Một phần ERP',
          color: 'bg-sky-950/50 border-sky-500/40 text-sky-300',
        },
      },
      {
        id: 'header-noerp',
        type: 'groupHeader',
        position: { x: 60, y: 665 },
        draggable: false,
        selectable: false,
        data: {
          title: 'C. Khối Chưa Dùng ERP (Vận hành giấy / Excel / Điện thoại)',
          badge: '9 bộ phận',
          color: 'bg-amber-950/40 border-amber-500/40 text-amber-300',
        },
      },
    ];

    const deptNodes: Node[] = departments.map((dept) => {
      const roleMatches = activeRole === 'ALL' || dept.erpRole === activeRole;
      return {
        id: String(dept.id),
        type: 'department',
        position: { x: dept.posX, y: dept.posY },
        data: {
          dept,
          dimmed: activeRole !== 'ALL' && !roleMatches,
          highlighted: activeRole !== 'ALL' && roleMatches,
          onSelect: onSelectDept,
        },
      };
    });

    return [...headers, ...deptNodes];
  }, [departments, activeRole, onSelectDept]);

  // Compute edges with live transfer animation classes
  const initialEdges = useMemo<Edge[]>(() => {
    return flows.map((f) => {
      // Check if any IN_TRANSIT slip or recent highlight matches this edge
      const inTransitMatch = slips.some(
        (s) => s.status === 'IN_TRANSIT' && s.fromDeptId === f.fromDeptId && s.toDeptId === f.toDeptId
      );
      const isHighlighted =
        activeEdgeHighlight &&
        activeEdgeHighlight.fromDeptId === f.fromDeptId &&
        activeEdgeHighlight.toDeptId === f.toDeptId;

      let className = '';
      if (isHighlighted) {
        className =
          activeEdgeHighlight.status === 'DISCREPANCY'
            ? 'edge-animated-red'
            : activeEdgeHighlight.status === 'RECEIVED'
            ? 'edge-animated-green'
            : 'edge-animated-amber';
      } else if (inTransitMatch) {
        className = 'edge-animated-amber';
      }

      const color =
        f.flowType === 'FINISHED_GOODS_4_STEPS'
          ? '#38bdf8'
          : f.flowType === 'SUBCONTRACT'
          ? '#c084fc'
          : f.flowType === 'OFFLINE_PAPER'
          ? '#64748b'
          : '#10b981';

      const isDashed = f.flowType === 'OFFLINE_PAPER' || f.flowType === 'SUBCONTRACT';

      return {
        id: String(f.id),
        source: String(f.fromDeptId),
        target: String(f.toDeptId),
        label: f.label,
        animated: f.flowType === 'FINISHED_GOODS_4_STEPS' || inTransitMatch || Boolean(isHighlighted),
        className,
        style: {
          stroke: color,
          strokeWidth: f.flowType === 'FINISHED_GOODS_4_STEPS' ? 2.5 : 1.8,
          strokeDasharray: isDashed ? '5 5' : undefined,
        },
        labelStyle: { fill: '#e2e8f0', fontSize: 10, fontWeight: 600 },
        labelBgStyle: { fill: '#0f172a', fillOpacity: 0.85 },
        labelBgPadding: [6, 3] as [number, number],
        labelBgBorderRadius: 4,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
        },
      };
    });
  }, [flows, slips, activeEdgeHighlight]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  const handleNodeDragStop = useCallback(
    async (_: any, node: Node) => {
      if (node.type !== 'department') return;
      setDirtyPositions(true);
      try {
        await api.savePositions([
          { id: Number(node.id), posX: Math.round(node.position.x), posY: Math.round(node.position.y) },
        ]);
        setDirtyPositions(false);
        onNotify('Đã lưu tọa độ phòng ban vào Backend', 'info');
      } catch (err: any) {
        onNotify(err.message, 'error');
      }
    },
    [onNotify]
  );

  const handleSaveAllPositions = async () => {
    const deptNodes = nodes.filter((n) => n.type === 'department');
    try {
      await api.savePositions(
        deptNodes.map((n) => ({
          id: Number(n.id),
          posX: Math.round(n.position.x),
          posY: Math.round(n.position.y),
        }))
      );
      setDirtyPositions(false);
      await onRefresh();
      onNotify(`Đã lưu tọa độ ${deptNodes.length} phòng ban`, 'success');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  const handleConnect = useCallback(
    async (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      try {
        const labelMap: Record<string, string> = {
          MAIN_PRODUCTION: 'Luồng sản xuất ERP',
          SUBCONTRACT: 'Phiếu gia công',
          FINISHED_GOODS_4_STEPS: 'Luồng TP 4 phiếu',
          OFFLINE_PAPER: 'Chứng từ giấy',
        };
        await api.createFlow({
          fromDeptId: Number(connection.source),
          toDeptId: Number(connection.target),
          flowType: newFlowType,
          label: labelMap[newFlowType] || 'Luồng mới',
        });
        await onRefresh();
        onNotify('Đã tạo luồng kết nối mới trong Backend', 'success');
      } catch (err: any) {
        onNotify(err.message, 'error');
      }
    },
    [newFlowType, onRefresh, onNotify]
  );

  const handleDeleteSelectedEdge = async () => {
    if (!selectedEdgeId) return;
    try {
      await api.deleteFlow(Number(selectedEdgeId));
      setSelectedEdgeId(null);
      await onRefresh();
      onNotify('Đã xóa luồng kết nối', 'info');
    } catch (err: any) {
      onNotify(err.message, 'error');
    }
  };

  return (
    <div className="relative w-full h-[calc(100vh-128px)] bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
      {/* Top-left floating Legend & Flow Editor Bar */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 bg-slate-900/90 backdrop-blur-md px-3 py-2 rounded-xl border border-slate-700/80 shadow-lg text-xs">
        <span className="font-semibold text-slate-300">Kéo nối để thêm luồng:</span>
        <select
          value={newFlowType}
          onChange={(e) => setNewFlowType(e.target.value as any)}
          className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs"
        >
          <option value="MAIN_PRODUCTION">Sản xuất chính (Xanh lá)</option>
          <option value="FINISHED_GOODS_4_STEPS">Thành phẩm 4 phiếu (Xanh dương)</option>
          <option value="SUBCONTRACT">Gia công công đoạn (Tím)</option>
          <option value="OFFLINE_PAPER">Giấy / Chưa ERP (Xám nét đứt)</option>
        </select>

        {selectedEdgeId && (
          <button
            onClick={handleDeleteSelectedEdge}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Xóa luồng đang chọn
          </button>
        )}

        <button
          onClick={handleSaveAllPositions}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition ${
            dirtyPositions
              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Save className="w-3.5 h-3.5" />
          Lưu bố cục
        </button>
      </div>

      {/* Bottom-left Legend */}
      <div className="absolute bottom-3 left-14 z-20 flex flex-wrap items-center gap-3 bg-slate-900/85 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-800 text-[11px] text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-emerald-400 inline-block" /> Luồng ERP chính
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-sky-400 inline-block" /> Luồng TP 4 phiếu
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-purple-400 inline-block border-b border-dashed" /> Gia công song song
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-slate-500 inline-block border-b border-dashed" /> Giấy tờ (Chưa ERP)
        </span>
        <span className="text-slate-500">| Bấm vào node để xem chi tiết & thao tác</span>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={handleNodeDragStop}
        onConnect={handleConnect}
        onEdgeClick={(_, edge) => setSelectedEdgeId(edge.id)}
        onPaneClick={() => setSelectedEdgeId(null)}
        fitView
        fitViewOptions={{ padding: 0.14 }}
        minZoom={0.35}
        maxZoom={1.6}
      >
        <Background color="#1e293b" gap={22} size={1} />
        <Controls className="!bg-slate-900 !border-slate-700 !text-slate-200" />
        <MiniMap
          nodeColor={(n) => {
            if (n.type !== 'department') return 'transparent';
            const d = (n.data as DeptNodeData).dept;
            return d.erpStatus === 'FULL_ERP'
              ? '#10b981'
              : d.erpStatus === 'PARTIAL_ERP'
              ? '#38bdf8'
              : '#f59e0b';
          }}
          className="!bg-slate-900/90 !border !border-slate-700"
        />
      </ReactFlow>
    </div>
  );
};
