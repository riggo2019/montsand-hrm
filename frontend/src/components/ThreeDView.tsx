import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import {
  Box,
  Camera,
  Eye,
  EyeOff,
  RotateCw,
  Send,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import type {
  Backorder,
  Department,
  DepartmentFlow,
  ErpRole,
  ReportsOverview,
  SewingLine,
  TransferSlip,
} from '../types/erp';
import type { ActiveAnimation } from './SimulationView';

interface Props {
  departments: Department[];
  flows: DepartmentFlow[];
  sewingLines: SewingLine[];
  slips: TransferSlip[];
  backorders: Backorder[];
  reports: ReportsOverview | null;
  activeRole: ErpRole | 'ALL';
  activeAnimation: ActiveAnimation | null;
  onSelectDept: (dept: Department) => void;
  onOpenCreateSlip: (fromDeptId: number, toDeptId?: number, slipType?: TransferSlip['slipType'], stepNumber?: number | null) => void;
  onOpenConfirmSlip: (slip: TransferSlip) => void;
}

type CameraPresetKey = 'OVERVIEW' | 'PRODUCTION' | 'SEWING' | 'STORE' | 'NO_ERP';

const CAMERA_PRESETS: Record<
  CameraPresetKey,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  OVERVIEW: { label: 'Toàn cảnh 3D', pos: [0, 34, 42], target: [0, 0, 2] },
  PRODUCTION: { label: 'Khối Sản xuất', pos: [-10, 18, 16], target: [-8, 0, -5] },
  SEWING: { label: 'Xưởng may (8 tổ)', pos: [6, 12, 10], target: [3, 0, -3] },
  STORE: { label: 'Kho tổng & Cửa hàng', pos: [26, 15, 14], target: [18, 0, -2] },
  NO_ERP: { label: 'Khối chưa ERP (9 BP)', pos: [0, 20, 32], target: [0, 0, 15] },
};

// Map each department's 2D diagram coordinates (or default layout) into a crisp 3D factory floor coordinate
function getDept3DPos(dept: Department, idx: number): THREE.Vector3 {
  const fixedMap: Record<string, [number, number]> = {
    // A. Khối Sản xuất (left-center, z from -14 to +2)
    DIEU_HANH_SX: [-18, -12],
    PHONG_CAT: [-18, -3],
    QC: [-7, -9],
    KHO_BTP: [-7, 0],
    XUONG_MAY: [4.5, -5],
    GIA_CONG: [4.5, 4.5],
    KY_THUAT_SO_DO: [-18, 5],
    KHO_VAI_PL: [-7, 7.5],
    // B. Kho tổng & Cửa hàng (right wing)
    KHO_TONG: [18, -8],
    CUA_HANG: [18, 2.5],
    // C. Khối chưa dùng ERP (9 office pods along south pavilion)
    RD: [-18, 15.5],
    CUNG_UNG_XNK: [-10.5, 15.5],
    KD_NOI_DIA: [-3, 15.5],
    KD_QT_ONLINE: [4.5, 15.5],
    KD_SI_QT: [12, 15.5],
    MARKETING: [-14, 22],
    KE_TOAN: [-4.5, 22],
    NHAN_SU_HC: [5, 22],
    BAN_GIAM_DOC: [14.5, 22],
  };

  if (fixedMap[dept.code]) {
    const [x, z] = fixedMap[dept.code];
    return new THREE.Vector3(x, 0, z);
  }
  // Fallback for user-added custom departments
  const col = idx % 5;
  const row = Math.floor(idx / 5);
  return new THREE.Vector3(-16 + col * 8, 0, -18 - row * 6);
}

// Helper to build a stylized 3D mini-character (ERP holds glowing tablet; No-ERP has paper ledger)
function createMiniCharacter(isErp: boolean, colorHex: number): THREE.Group {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.15 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 });

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.65, 10), bodyMat);
  torso.position.y = 0.55;
  torso.castShadow = true;
  g.add(torso);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 12), headMat);
  head.position.y = 1.05;
  head.castShadow = true;
  g.add(head);

  if (isErp) {
    // Glowing ERP Tablet in hands
    const tablet = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.22, 0.04),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    tablet.position.set(0, 0.68, 0.28);
    tablet.rotation.x = -0.35;
    g.add(tablet);
  } else {
    // Paper / clipboard in hands
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.03, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
    );
    paper.position.set(0, 0.64, 0.28);
    g.add(paper);
  }

  return g;
}

export const ThreeDView: React.FC<Props> = ({
  departments,
  flows,
  sewingLines,
  slips,
  backorders,
  reports,
  activeRole,
  activeAnimation,
  onSelectDept,
  onOpenCreateSlip,
  onOpenConfirmSlip,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetKey>('OVERVIEW');

  // Refs for camera animation & controls without rebuilding scene
  const cameraTargetGoal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;

  // Keep latest callbacks in refs
  const onSelectDeptRef = useRef(onSelectDept);
  onSelectDeptRef.current = onSelectDept;
  const onOpenConfirmSlipRef = useRef(onOpenConfirmSlip);
  onOpenConfirmSlipRef.current = onOpenConfirmSlip;

  const moveCameraTo = (preset: CameraPresetKey) => {
    setActivePreset(preset);
    const p = CAMERA_PRESETS[preset];
    cameraTargetGoal.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // 1. Scene, Camera, WebGLRenderer, CSS2DRenderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);
    scene.fog = new THREE.FogExp2(0x060b16, 0.0085);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 220);
    camera.position.set(...CAMERA_PRESETS.OVERVIEW.pos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.setSize(width, height);
    labelRenderer.domElement.style.position = 'absolute';
    labelRenderer.domElement.style.top = '0';
    labelRenderer.domElement.style.left = '0';
    labelRenderer.domElement.style.pointerEvents = 'none';
    container.appendChild(labelRenderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.minDistance = 8;
    controls.maxDistance = 85;
    controls.target.set(...CAMERA_PRESETS.OVERVIEW.target);

    // 2. Lighting
    const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x0f172a, 0.95);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.35);
    dirLight.position.set(22, 38, 24);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 5;
    dirLight.shadow.camera.far = 110;
    dirLight.shadow.camera.left = -35;
    dirLight.shadow.camera.right = 35;
    dirLight.shadow.camera.top = 35;
    dirLight.shadow.camera.bottom = -35;
    scene.add(dirLight);

    const accentEmerald = new THREE.PointLight(0x10b981, 1.2, 40);
    accentEmerald.position.set(-8, 10, -4);
    scene.add(accentEmerald);

    const accentSky = new THREE.PointLight(0x38bdf8, 1.1, 35);
    accentSky.position.set(18, 10, -2);
    scene.add(accentSky);

    // 3. Factory Floor Grid + 3 Architectural Zone Pads
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 90),
      new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.9, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(100, 50, 0x1e293b, 0x111a2d);
    grid.position.y = 0.02;
    scene.add(grid);

    const createZonePad = (
      x: number,
      z: number,
      w: number,
      d: number,
      color: number,
      borderColor: number,
      title: string
    ) => {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.12, d),
        new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.35, roughness: 0.8 })
      );
      pad.position.set(x, 0.06, z);
      pad.receiveShadow = true;
      scene.add(pad);

      const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.14, d));
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: borderColor }));
      line.position.set(x, 0.08, z);
      scene.add(line);

      const div = document.createElement('div');
      div.className =
        'px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider bg-slate-950/85 border border-slate-700/80 text-slate-200 whitespace-nowrap shadow-lg';
      div.textContent = title;
      const lbl = new CSS2DObject(div);
      lbl.position.set(x - w / 2 + 4.5, 0.4, z - d / 2 + 1.1);
      scene.add(lbl);
    };

    createZonePad(-6, -2.5, 32, 26, 0x064e3b, 0x10b981, 'KHU A · KHỐI SẢN XUẤT (ERP)');
    createZonePad(18, -2.5, 11.5, 22, 0x0c4a6e, 0x38bdf8, 'KHU B · KHO TỔNG & CỬA HÀNG');
    createZonePad(-1.5, 18.8, 41, 13, 0x451a03, 0xf59e0b, 'KHU C · 9 BỘ PHẬN CHƯA DÙNG ERP');

    // 4. Build 3D Stations for all Departments
    const deptPositions = new Map<number, THREE.Vector3>();
    const clickableMeshes: THREE.Object3D[] = [];
    const animatedCharacters: Array<{ mesh: THREE.Object3D; phase: number; baseY: number }> = [];
    const pulsingBeacons: THREE.Mesh[] = [];
    const labelObjects: CSS2DObject[] = [];

    const openDiscrepancies = reports?.discrepancies.filter((d) => d.status === 'OPEN').length || 0;

    departments.forEach((dept, idx) => {
      const pos = getDept3DPos(dept, idx);
      deptPositions.set(dept.id, pos);

      const isFullErp = dept.erpStatus === 'FULL_ERP';
      const isPartialErp = dept.erpStatus === 'PARTIAL_ERP';
      const isErp = dept.erpStatus !== 'NO_ERP';
      const isDimmed = activeRole !== 'ALL' && dept.erpRole !== activeRole;

      const stationGroup = new THREE.Group();
      stationGroup.position.copy(pos);
      stationGroup.userData = { dept };

      // Base platform size (Xưởng may is bigger to hold 8 sewing lines!)
      const isSewingFloor = dept.code === 'XUONG_MAY';
      const baseW = isSewingFloor ? 8.2 : dept.code === 'KHO_TONG' || dept.code === 'CUA_HANG' ? 6.6 : 5.4;
      const baseD = isSewingFloor ? 7.4 : 4.6;

      const baseColor = isFullErp ? 0x0f2922 : isPartialErp ? 0x0f2438 : 0x1e2433;
      const rimColor = isFullErp ? 0x10b981 : isPartialErp ? 0x38bdf8 : 0xf59e0b;

      const platformMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.65,
        metalness: 0.2,
        transparent: isDimmed,
        opacity: isDimmed ? 0.2 : 1,
      });
      const platform = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.35, baseD), platformMat);
      platform.position.y = 0.2;
      platform.castShadow = true;
      platform.receiveShadow = true;
      platform.userData = { dept };
      stationGroup.add(platform);
      clickableMeshes.push(platform);

      // Glowing rim outline
      const rim = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(baseW + 0.05, 0.38, baseD + 0.05)),
        new THREE.LineBasicMaterial({ color: rimColor, transparent: true, opacity: isDimmed ? 0.2 : 0.95 })
      );
      rim.position.y = 0.21;
      stationGroup.add(rim);

      // --- Custom 3D Props per Department ---
      if (dept.code === 'DIEU_HANH_SX') {
        // Control room screen wall + Red Discrepancy Alarm Tower
        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(3.8, 2.0, 0.2),
          new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.45,
            transparent: isDimmed,
            opacity: isDimmed ? 0.2 : 1,
          })
        );
        screen.position.set(0, 1.5, -1.4);
        screen.castShadow = true;
        stationGroup.add(screen);

        // Red Alarm Beacon for Bảng Thất Thoát
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 16, 16),
          new THREE.MeshStandardMaterial({
            color: openDiscrepancies > 0 ? 0xef4444 : 0x10b981,
            emissive: openDiscrepancies > 0 ? 0xef4444 : 0x10b981,
            emissiveIntensity: openDiscrepancies > 0 ? 1.4 : 0.4,
          })
        );
        beacon.position.set(2.0, 2.8, -1.4);
        stationGroup.add(beacon);
        if (openDiscrepancies > 0) pulsingBeacons.push(beacon);
      } else if (dept.code === 'PHONG_CAT') {
        // Long cutting table + fabric rolls
        const table = new THREE.Mesh(
          new THREE.BoxGeometry(3.6, 0.7, 1.5),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, transparent: isDimmed, opacity: isDimmed ? 0.2 : 1 })
        );
        table.position.set(0, 0.72, -0.4);
        table.castShadow = true;
        stationGroup.add(table);

        // Fabric rolls
        [0x06b6d4, 0xf43f5e, 0xe2e8f0].forEach((c, i) => {
          const roll = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.24, 1.4, 12),
            new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })
          );
          roll.rotation.x = Math.PI / 2;
          roll.position.set(-1.9 + i * 0.55, 0.65, -1.4);
          stationGroup.add(roll);
        });
      } else if (dept.code === 'XUONG_MAY') {
        // 8 Distinct 3D Sewing Lines (7 Tổ may + 1 Tổ gia công)!
        const linesToShow = sewingLines.slice(0, 8);
        linesToShow.forEach((line, lIdx) => {
          const col = lIdx % 4;
          const row = Math.floor(lIdx / 4);
          const lx = -2.7 + col * 1.8;
          const lz = -1.6 + row * 3.1;

          const cut = line.cutOrders[0];
          const pct = cut && cut.actualCutQty > 0 ? (cut.sewnQty / cut.actualCutQty) * 100 : 100;
          const isSlowOrMissing = line.code === 'TO_3' || (cut && pct < 40);

          const bench = new THREE.Mesh(
            new THREE.BoxGeometry(1.35, 0.65, 2.1),
            new THREE.MeshStandardMaterial({
              color: line.isSubcontract ? 0x581c87 : 0x1e293b,
              roughness: 0.5,
              transparent: isDimmed,
              opacity: isDimmed ? 0.2 : 1,
            })
          );
          bench.position.set(lx, 0.7, lz);
          bench.castShadow = true;
          bench.userData = { dept };
          stationGroup.add(bench);
          clickableMeshes.push(bench);

          // Sewing machine head
          const machine = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.42, 0.35),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4 })
          );
          machine.position.set(lx, 1.22, lz);
          stationGroup.add(machine);

          // Line status beacon
          const lightOrb = new THREE.Mesh(
            new THREE.SphereGeometry(0.16, 10, 10),
            new THREE.MeshStandardMaterial({
              color: isSlowOrMissing ? 0xef4444 : line.isSubcontract ? 0xc084fc : 0x10b981,
              emissive: isSlowOrMissing ? 0xef4444 : line.isSubcontract ? 0xc084fc : 0x10b981,
              emissiveIntensity: 1.0,
            })
          );
          lightOrb.position.set(lx, 1.65, lz - 0.7);
          stationGroup.add(lightOrb);
          if (isSlowOrMissing) pulsingBeacons.push(lightOrb);
        });
      } else if (dept.code === 'KHO_BTP' || dept.code === 'KHO_TONG') {
        // Warehouse racks + stacked inventory crates proportional to DB stock!
        const rackColor = dept.code === 'KHO_TONG' ? 0x0284c7 : 0x0d9488;
        [-1.6, 1.6].forEach((rx) => {
          const rack = new THREE.Mesh(
            new THREE.BoxGeometry(1.4, 2.2, 3.2),
            new THREE.MeshStandardMaterial({
              color: rackColor,
              wireframe: true,
              transparent: true,
              opacity: isDimmed ? 0.15 : 0.75,
            })
          );
          rack.position.set(rx, 1.45, -0.3);
          stationGroup.add(rack);
        });

        const stockCount = Math.min(12, Math.max(1, Math.ceil(dept.inventorySummary.totalQty / 18)));
        for (let b = 0; b < stockCount; b++) {
          const crate = new THREE.Mesh(
            new THREE.BoxGeometry(0.62, 0.48, 0.62),
            new THREE.MeshStandardMaterial({
              color: dept.code === 'KHO_TONG' ? 0x10b981 : 0x22d3ee,
              roughness: 0.4,
              transparent: isDimmed,
              opacity: isDimmed ? 0.2 : 1,
            })
          );
          const side = b % 2 === 0 ? -1.6 : 1.6;
          const level = Math.floor(b / 4);
          const zSlot = ((b % 4) >= 2 ? 0.6 : -0.8);
          crate.position.set(side, 0.68 + level * 0.56, zSlot);
          crate.castShadow = true;
          stationGroup.add(crate);
        }
      } else if (dept.code === 'QC') {
        // Inspection table + Red Defective Bin (Kho lỗi)
        const table = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.7, 1.4),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
        );
        table.position.set(-0.5, 0.72, -0.4);
        stationGroup.add(table);

        if (dept.inventorySummary.defectiveQty > 0) {
          const defectBin = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 0.9, 1.1),
            new THREE.MeshStandardMaterial({
              color: 0xe11d48,
              emissive: 0x9f1239,
              emissiveIntensity: 0.45,
            })
          );
          defectBin.position.set(1.7, 0.85, -0.4);
          stationGroup.add(defectBin);
        }
      } else if (dept.code === 'CUA_HANG') {
        // Dual Boutique Display Archways (2 điểm bán) + Waiting Customer Dots
        [-1.6, 1.6].forEach((sx) => {
          const arch = new THREE.Mesh(
            new THREE.BoxGeometry(2.4, 2.2, 0.3),
            new THREE.MeshStandardMaterial({
              color: 0x0ea5e9,
              transparent: true,
              opacity: isDimmed ? 0.15 : 0.45,
            })
          );
          arch.position.set(sx, 1.45, -1.6);
          stationGroup.add(arch);
        });
        // Show waiting vs fulfilled customer figures
        backorders.slice(0, 5).forEach((bo, bIdx) => {
          const custColor =
            bo.status === 'FULFILLED' ? 0x10b981 : bo.status === 'READY_TO_SHIP' ? 0x38bdf8 : 0xf59e0b;
          const cust = createMiniCharacter(false, custColor);
          cust.position.set(-2.2 + bIdx * 1.1, 0.35, 1.4);
          stationGroup.add(cust);
          animatedCharacters.push({ mesh: cust, phase: bIdx * 1.1, baseY: 0.35 });
        });
      } else {
        // Office / Workshop Desk Pod
        const desk = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 0.65, 1.2),
          new THREE.MeshStandardMaterial({
            color: isErp ? 0x1e3a5f : 0x3f2e1d,
            roughness: 0.7,
            transparent: isDimmed,
            opacity: isDimmed ? 0.2 : 1,
          })
        );
        desk.position.set(0, 0.7, -0.5);
        desk.castShadow = true;
        stationGroup.add(desk);
      }

      // --- Spawn Animated 3D Mini-Characters (based on DB staffCount) ---
      const charCount = Math.min(Math.max(dept.staffCount, 1), isSewingFloor ? 6 : 4);
      for (let c = 0; c < charCount; c++) {
        const charColor = isFullErp ? 0x10b981 : isPartialErp ? 0x38bdf8 : 0xd97706;
        const char = createMiniCharacter(isErp, charColor);
        const spread = (c - (charCount - 1) / 2) * 1.05;
        char.position.set(spread, 0.35, isSewingFloor ? 2.9 : 1.15);
        char.rotation.y = Math.PI;
        if (isDimmed) {
          char.visible = false;
        }
        stationGroup.add(char);
        animatedCharacters.push({ mesh: char, phase: idx * 0.7 + c * 1.3, baseY: 0.35 });
      }

      // --- Crisp 2D-over-3D Floating Station Label ---
      const labelDiv = document.createElement('div');
      labelDiv.style.pointerEvents = 'auto';
      labelDiv.className = `cursor-pointer select-none px-2.5 py-1.5 rounded-xl border backdrop-blur-md shadow-xl transition ${
        isDimmed
          ? 'opacity-20 bg-slate-900/60 border-slate-700'
          : isFullErp
          ? 'bg-slate-950/90 border-emerald-500/70 hover:border-emerald-300'
          : isPartialErp
          ? 'bg-slate-950/90 border-sky-400/70 hover:border-sky-300'
          : 'bg-slate-950/80 border-amber-500/50 hover:border-amber-300'
      }`;

      const invBadges = isErp
        ? `<div class="flex items-center gap-1.5 mt-0.5 text-[10px] font-bold">
             <span class="text-cyan-300">BTP:${dept.inventorySummary.semiFinishedQty}</span>
             <span class="text-emerald-300">TP:${dept.inventorySummary.finishedQty}</span>
             ${dept.inventorySummary.defectiveQty > 0 ? `<span class="text-rose-400">Lỗi:${dept.inventorySummary.defectiveQty}</span>` : ''}
           </div>`
        : `<div class="text-[9px] text-amber-300/90">Giấy / Excel</div>`;

      const pendingBadge =
        dept.pendingIncomingCount > 0
          ? `<span class="ml-1 px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[9px] font-extrabold animate-pulse">${dept.pendingIncomingCount} chờ nhận</span>`
          : '';

      labelDiv.innerHTML = `
        <div class="flex items-center justify-between gap-1">
          <span class="text-[11px] font-extrabold text-white whitespace-nowrap">${dept.name}</span>
          ${pendingBadge}
        </div>
        ${invBadges}
      `;
      labelDiv.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelectDeptRef.current(dept);
      });

      const labelObj = new CSS2DObject(labelDiv);
      labelObj.position.set(0, isSewingFloor ? 3.2 : 2.9, 0);
      labelObj.visible = showLabelsRef.current;
      stationGroup.add(labelObj);
      labelObjects.push(labelObj);

      scene.add(stationGroup);
    });

    // 5. Build 3D Curved Flow Arcs for all DepartmentFlows
    const movingPackages: Array<{
      mesh: THREE.Mesh;
      curve: THREE.QuadraticBezierCurve3;
      speed: number;
      offset: number;
    }> = [];

    flows.forEach((f, idx) => {
      const p1 = deptPositions.get(f.fromDeptId);
      const p2 = deptPositions.get(f.toDeptId);
      if (!p1 || !p2) return;

      const start = p1.clone().add(new THREE.Vector3(0, 1.3, 0));
      const end = p2.clone().add(new THREE.Vector3(0, 1.3, 0));
      const mid = start.clone().lerp(end, 0.5);
      mid.y += f.flowType === 'FINISHED_GOODS_4_STEPS' ? 4.2 : f.flowType === 'SUBCONTRACT' ? 3.2 : 2.4;

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const points = curve.getPoints(28);
      const geom = new THREE.BufferGeometry().setFromPoints(points);

      const color =
        f.flowType === 'FINISHED_GOODS_4_STEPS'
          ? 0x38bdf8
          : f.flowType === 'SUBCONTRACT'
          ? 0xc084fc
          : f.flowType === 'OFFLINE_PAPER'
          ? 0x64748b
          : 0x10b981;

      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: f.flowType === 'OFFLINE_PAPER' ? 0.3 : 0.72,
      });
      const line = new THREE.Line(geom, mat);
      scene.add(line);

      // Subtle glowing flow dot on 4-step finished goods & main ERP flows
      if (f.flowType === 'FINISHED_GOODS_4_STEPS') {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.2 })
        );
        scene.add(dot);
        movingPackages.push({ mesh: dot, curve, speed: 0.25, offset: (idx * 0.23) % 1 });
      }
    });

    // 6. Active IN_TRANSIT Slips -> Glowing 3D Flying Cargo Crates!
    slips
      .filter((s) => s.status === 'IN_TRANSIT')
      .forEach((slip, sIdx) => {
        const p1 = deptPositions.get(slip.fromDeptId);
        const p2 = deptPositions.get(slip.toDeptId);
        if (!p1 || !p2) return;

        const start = p1.clone().add(new THREE.Vector3(0, 1.8, 0));
        const end = p2.clone().add(new THREE.Vector3(0, 1.8, 0));
        const mid = start.clone().lerp(end, 0.5);
        mid.y += 5.5;

        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

        // Glowing amber tube
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, 0.09, 6, false),
          new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 })
        );
        scene.add(tube);

        // Flying 3D cargo crate
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.65, 0.85),
          new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xd97706,
            emissiveIntensity: 0.9,
          })
        );
        crate.castShadow = true;
        scene.add(crate);
        movingPackages.push({ mesh: crate, curve, speed: 0.42, offset: (sIdx * 0.31) % 1 });
      });

    // 7. Dramatic 3D Discrepancy Red Orb flying to Điều hành sản xuất!
    const dhDept = departments.find((d) => d.code === 'DIEU_HANH_SX');
    if (activeAnimation && activeAnimation.type === 'DISCREPANCY' && dhDept) {
      const targetPos = deptPositions.get(dhDept.id);
      const qcDept = departments.find((d) => d.code === 'QC');
      const fromPos = (qcDept && deptPositions.get(qcDept.id)) || new THREE.Vector3(0, 0, 0);
      if (targetPos) {
        const start = fromPos.clone().add(new THREE.Vector3(0, 2.2, 0));
        const end = targetPos.clone().add(new THREE.Vector3(2.0, 3.0, -1.4));
        const mid = start.clone().lerp(end, 0.5);
        mid.y += 8;
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

        const redTube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 28, 0.14, 8, false),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        scene.add(redTube);

        const redOrb = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 16, 16),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0xff0000,
            emissiveIntensity: 1.8,
          })
        );
        scene.add(redOrb);
        movingPackages.push({ mesh: redOrb, curve, speed: 0.75, offset: 0 });
      }
    }

    // 8. Raycasting for Hover & Click on 3D Stations
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.dept) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredName((hits[0].object.userData.dept as Department).name);
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredName(null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      // Cancel preset lerp if user manually orbits
      cameraTargetGoal.current = null;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = Math.abs(e.clientX - pointerDownPos.x);
      const dy = Math.abs(e.clientY - pointerDownPos.y);
      if (dx > 5 || dy > 5) return; // was drag, not click
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.dept) {
        onSelectDeptRef.current(hits[0].object.userData.dept as Department);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // 9. Resize Handler
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      labelRenderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // 10. Animation Loop
    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Smooth camera preset transitions
      if (cameraTargetGoal.current) {
        camera.position.lerp(cameraTargetGoal.current.pos, 0.08);
        controls.target.lerp(cameraTargetGoal.current.target, 0.08);
        if (camera.position.distanceTo(cameraTargetGoal.current.pos) < 0.15) {
          cameraTargetGoal.current = null;
        }
      }

      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 0.8;
      controls.update();

      // Toggle label visibility dynamically
      for (const lbl of labelObjects) {
        lbl.visible = showLabelsRef.current;
      }

      // Bobbing mini-characters
      for (const ch of animatedCharacters) {
        ch.mesh.position.y = ch.baseY + Math.sin(t * 2.8 + ch.phase) * 0.08;
      }

      // Pulsing alarm beacons
      for (const b of pulsingBeacons) {
        const s = 1 + Math.sin(t * 6) * 0.25;
        b.scale.set(s, s, s);
      }

      // Flying 3D cargo crates & red warning orbs along Bezier arcs
      for (const pkg of movingPackages) {
        const u = (t * pkg.speed + pkg.offset) % 1;
        const pt = pkg.curve.getPoint(u);
        pkg.mesh.position.copy(pt);
        pkg.mesh.rotation.y = t * 2.2;
      }

      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      if (labelRenderer.domElement.parentNode === container) container.removeChild(labelRenderer.domElement);
    };
  }, [departments, flows, sewingLines, slips, backorders, reports, activeRole, activeAnimation]);

  const inTransitSlips = slips.filter((s) => s.status === 'IN_TRANSIT');
  const firstErpDept = departments.find((d) => d.code === 'XUONG_MAY') || departments[0];

  return (
    <div className="relative w-full h-[calc(100vh-132px)] rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden">
      {/* 3D Canvas Container */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-Left Camera Presets Toolbar */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-slate-900/90 backdrop-blur-md p-2 rounded-xl border border-slate-700/80 shadow-xl">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 px-1.5">
          <Camera className="w-3.5 h-3.5" />
          Góc nhìn 3D:
        </span>
        {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => (
          <button
            key={key}
            onClick={() => moveCameraTo(key)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
              activePreset === key
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {CAMERA_PRESETS[key].label}
          </button>
        ))}

        <div className="w-px h-5 bg-slate-700 mx-1" />

        <button
          onClick={() => setShowLabels((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
        >
          {showLabels ? <Eye className="w-3.5 h-3.5 text-sky-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
          Nhãn
        </button>

        <button
          onClick={() => setAutoRotate((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
            autoRotate ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
          Xoay 360°
        </button>
      </div>

      {/* Top-Right Quick Actions & In-Transit Slips */}
      <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-2 max-w-xs">
        {firstErpDept && (
          <button
            onClick={() => onOpenCreateSlip(firstErpDept.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg"
          >
            <Send className="w-3.5 h-3.5" />
            Tạo phiếu chuyển 3D
          </button>
        )}

        {inTransitSlips.length > 0 && (
          <div className="bg-amber-950/90 backdrop-blur-md border border-amber-500/50 rounded-xl p-2.5 space-y-1.5 shadow-xl w-full">
            <div className="text-[10px] font-extrabold uppercase text-amber-300 flex items-center gap-1">
              <Box className="w-3.5 h-3.5" />
              Kiện hàng đang bay trên 3D ({inTransitSlips.length})
            </div>
            {inTransitSlips.slice(0, 3).map((s) => (
              <button
                key={s.id}
                onClick={() => onOpenConfirmSlip(s)}
                className="w-full text-left px-2 py-1.5 rounded-lg bg-slate-900/90 hover:bg-amber-500 hover:text-slate-950 text-[11px] text-amber-200 font-semibold transition flex items-center justify-between gap-2"
              >
                <span className="truncate">
                  {s.slipCode}: {s.fromDept.name} → {s.toDept.name}
                </span>
                <span className="shrink-0 font-bold underline">Nhận</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Active 3-Beat / Discrepancy Banner inside 3D */}
      {activeAnimation && (
        <div
          className={`absolute top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-xl border-2 backdrop-blur-xl shadow-2xl text-xs font-bold flex items-center gap-2 ${
            activeAnimation.type === 'DISCREPANCY'
              ? 'bg-rose-950/95 border-rose-500 text-rose-100'
              : activeAnimation.type === 'RECEIVED'
              ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
              : 'bg-amber-950/95 border-amber-400 text-amber-100'
          }`}
        >
          {activeAnimation.type === 'DISCREPANCY' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          ) : (
            <Sparkles className="w-4 h-4 text-emerald-400" />
          )}
          <span>
            {activeAnimation.fromName} → {activeAnimation.toName} · {activeAnimation.detail}
          </span>
        </div>
      )}

      {/* Bottom Controls Hint + Hover Indicator */}
      <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="px-3 py-1.5 rounded-xl bg-slate-900/85 backdrop-blur-md border border-slate-800 text-[11px] text-slate-300 flex flex-wrap items-center gap-3">
          <span>🖱️ Kéo trái: Xoay 3D</span>
          <span>🔍 Cuộn chuột: Phóng to / Thu nhỏ</span>
          <span>👆 Bấm vào trạm 3D: Xem tồn kho & thao tác ERP</span>
        </div>
        {hoveredName && (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-600/90 text-white text-xs font-bold shadow-lg">
            Đang trỏ: {hoveredName} (Bấm để mở chi tiết)
          </div>
        )}
      </div>
    </div>
  );
};
