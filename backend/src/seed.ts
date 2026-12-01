import { prisma } from './db.js';

export const DEFAULT_DEPARTMENTS = [
  // A. Khối Sản xuất (1-8)
  {
    code: 'DIEU_HANH_SX',
    name: 'Điều hành sản xuất',
    subtitle: 'Kế hoạch SX, kế toán SX, quản lý xưởng',
    block: 'PRODUCTION',
    erpStatus: 'FULL_ERP',
    erpRole: 'Quản trị viên',
    description: 'Phòng điều khiển trung tâm: tạo mã hàng/SKU, lập lệnh SX & chia lệnh cắt, theo dõi tiến độ toàn xưởng, xử lý chênh lệch thất thoát và duyệt hủy hàng lỗi.',
    tasks: JSON.stringify([
      'Tạo mã hàng/SKU và khai báo định mức chi tiết',
      'Lập lệnh sản xuất & chia lệnh cắt theo cây vải',
      'Theo dõi tiến độ toàn xưởng & bảng Thất thoát',
      'Xác nhận phiếu bước 3→4 (Kế toán SX → Kho tổng)',
      'Duyệt hủy hàng lỗi tại Kho lỗi (chỉ Quản trị viên)'
    ]),
    posX: 80,
    posY: 70,
    staffCount: 4,
  },
  {
    code: 'PHONG_CAT',
    name: 'Phòng cắt',
    subtitle: 'Thợ cắt, phụ cắt, ép mùng mex, dập ly',
    block: 'PRODUCTION',
    erpStatus: 'FULL_ERP',
    erpRole: 'Trưởng cắt',
    description: 'Nhận chỉ tiêu cắt, trải vải, cắt theo sơ đồ; nhập "Thực cắt" theo từng cây vải và tạo phiếu giao bán thành phẩm.',
    tasks: JSON.stringify([
      'Nhận chỉ tiêu cắt từ Điều hành SX',
      'Trải vải, cắt, ép mùng mex, dập ly',
      'Nhập "Thực cắt" theo từng cây vải (tăng tồn BTP)',
      'Tạo phiếu chuyển bán thành phẩm sang QC / Kho BTP'
    ]),
    posX: 80,
    posY: 260,
    staffCount: 5,
  },
  {
    code: 'QC',
    name: 'Kiểm tra chất lượng (QC)',
    subtitle: 'Kiểm BTP, kiểm TP các vòng, kiểm hàng gia công',
    block: 'PRODUCTION',
    erpStatus: 'FULL_ERP',
    erpRole: 'Trưởng kiểm',
    description: 'Đứng chốt giữa các khâu, đếm và kiểm hàng nhận/chuyển; tách hàng lỗi sang Kho lỗi; có quyền Đổi size.',
    tasks: JSON.stringify([
      'Kiểm đếm BTP sau cắt & sau gia công',
      'Kiểm thành phẩm các vòng (Phiếu 1/4 → 2/4)',
      'Tách hàng lỗi sang Kho lỗi',
      'Thực hiện Đổi size khi cần thiết'
    ]),
    posX: 390,
    posY: 165,
    staffCount: 4,
  },
  {
    code: 'KHO_BTP',
    name: 'Kho bán thành phẩm & Kho quản lý xưởng',
    subtitle: 'Lưu giữ BTP, cấp đủ bộ, in tem QR, quản lý xưởng',
    block: 'PRODUCTION',
    erpStatus: 'FULL_ERP',
    erpRole: 'Trưởng kho',
    description: 'Lưu giữ bán thành phẩm, cấp đủ bộ cho từng tổ may kèm in tem QR từng chiếc; tiếp nhận thành phẩm bước 2/4 (Quản lý xưởng).',
    tasks: JSON.stringify([
      'Lưu giữ bán thành phẩm (Thân chính, Lót, Phối, Chi tiết GC)',
      'Cấp đủ bộ BTP cho 8 tổ may & in tem QR từng chiếc',
      'Xuất/nhận chi tiết với Gia công công đoạn',
      'Nhận thành phẩm từ QC (Phiếu 2/4) & giao Kế toán SX (Phiếu 3/4)'
    ]),
    posX: 390,
    posY: 365,
    staffCount: 3,
  },
  {
    code: 'XUONG_MAY',
    name: 'Xưởng may',
    subtitle: '7 tổ may + 1 tổ gia công (may, phụ, là, đính kết)',
    block: 'PRODUCTION',
    erpStatus: 'FULL_ERP',
    erpRole: 'Trưởng may',
    description: '8 dãy máy may tách biệt. Nhận đủ bộ bán thành phẩm, may và "Báo may xong" (chặn nếu thiếu mảnh), sau đó lập phiếu 1/4 giao QC.',
    tasks: JSON.stringify([
      'Nhận đủ bộ bán thành phẩm theo từng tổ may',
      'May hoàn thiện, là, đính kết trên 8 chuyền',
      'Vào "Báo may xong" (tự trừ BTP, cộng TP; chặn nếu thiếu mảnh)',
      'Tạo phiếu 1/4 giao thành phẩm sang Kiểm tra chất lượng'
    ]),
    posX: 710,
    posY: 260,
    staffCount: 8,
  },
  {
    code: 'GIA_CONG',
    name: 'Gia công công đoạn',
    subtitle: 'Tỉa ren, đính, thêu, dập ly (song song cắt & may)',
    block: 'PRODUCTION',
    erpStatus: 'FULL_ERP',
    erpRole: 'Trưởng kho',
    description: 'Chạy song song với phòng cắt và xưởng may: nhận chi tiết cần gia công, hoàn thiện và trả về Kho BTP bằng phiếu "Công đoạn gia công".',
    tasks: JSON.stringify([
      'Nhận chi tiết tỉa ren, đính, thêu, dập ly từ Kho BTP',
      'Gia công hoàn thiện từng chi tiết',
      'Trả chi tiết về Kho BTP bằng phiếu "Công đoạn gia công"'
    ]),
    posX: 710,
    posY: 455,
    staffCount: 4,
  },
  {
    code: 'KY_THUAT_SO_DO',
    name: 'Kỹ thuật & Sơ đồ cắt',
    subtitle: 'Bản vẽ kỹ thuật, giác sơ đồ cắt',
    block: 'PRODUCTION',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Bộ phận kỹ thuật sản xuất chưa đưa lên ERP: làm việc với bản vẽ, rập cứng và sơ đồ giác trên giấy/máy tính rời.',
    tasks: JSON.stringify([
      'Tiếp nhận hồ sơ mẫu từ R&D',
      'Giác sơ đồ cắt & định mức vải trên bản vẽ',
      'Chuyển sơ đồ giấy sang Phòng cắt'
    ]),
    posX: 80,
    posY: 455,
    staffCount: 2,
  },
  {
    code: 'KHO_VAI_PL',
    name: 'Kho vải & Kho phụ liệu',
    subtitle: 'Cuộn vải, khóa kéo, nút, chỉ, sổ giấy',
    block: 'PRODUCTION',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Lưu trữ cuộn vải và phụ liệu may mặc, theo dõi xuất nhập bằng sổ giấy & bảng tính Excel.',
    tasks: JSON.stringify([
      'Nhập cuộn vải & phụ liệu từ Cung ứng',
      'Cấp vải theo cây cho Phòng cắt (ghi sổ giấy)',
      'Cấp phụ liệu theo bảng tính cho Xưởng may'
    ]),
    posX: 390,
    posY: 545,
    staffCount: 3,
  },

  // B. Kho tổng và Cửa hàng (9-10)
  {
    code: 'KHO_TONG',
    name: 'Kho tổng',
    subtitle: 'Nhận TP, quản lý đơn nợ, xuất cửa hàng',
    block: 'WAREHOUSE_STORE',
    erpStatus: 'PARTIAL_ERP',
    erpRole: 'Trưởng kho',
    description: 'Nhận thành phẩm bước 4/4 từ Kế toán SX; theo dõi mục "Trả được ngay" cho đơn hàng nợ; xuất hàng gộp nhiều đơn nợ cho cửa hàng; đổi size khi cần.',
    tasks: JSON.stringify([
      'Nhận thành phẩm từ Kế toán SX (Phiếu 4/4)',
      'Xem danh sách đơn hàng nợ & mục "Trả được ngay"',
      'Xuất hàng cho cửa hàng (gộp nhiều đơn nợ trong 1 phiếu)',
      'Đổi size hàng tồn kho khi có yêu cầu'
    ]),
    posX: 1080,
    posY: 140,
    staffCount: 4,
  },
  {
    code: 'CUA_HANG',
    name: 'Cửa hàng (2 điểm bán)',
    subtitle: 'Flagship Q1 & Showroom HN - Nhận hàng & trả đơn nợ',
    block: 'WAREHOUSE_STORE',
    erpStatus: 'PARTIAL_ERP',
    erpRole: 'Điểm nhận',
    description: 'Nhận thành phẩm từ Kho tổng, bán trực tiếp cho khách và tự động chuyển trạng thái đơn nợ từ "Đang chờ" sang "Đã trả" khi xác nhận nhận hàng.',
    tasks: JSON.stringify([
      'Xác nhận phiếu nhận thành phẩm từ Kho tổng',
      'Tự động cập nhật đơn nợ từ "Đang chờ" → "Đã trả"',
      'Bán hàng trực tiếp & ghi nhận đơn đặt trước (nợ hàng)'
    ]),
    posX: 1080,
    posY: 365,
    staffCount: 5,
  },

  // C. Khối chưa dùng ERP (11-19)
  {
    code: 'RD',
    name: 'R&D',
    subtitle: 'Thiết kế, rập, may mẫu, đính hoàn thiện',
    block: 'NO_ERP_BLOCK',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Thiết kế viên vẽ mẫu, kỹ thuật rập làm rập, tổ may mẫu may thử, tổ đính hoàn thiện. Đầu ra: hồ sơ mẫu gửi sang Điều hành SX.',
    tasks: JSON.stringify([
      'Thiết kế viên vẽ mẫu bộ sưu tập',
      'Kỹ thuật rập làm rập & tổ may mẫu may thử',
      'Gửi hồ sơ mẫu duyệt sang Điều hành SX'
    ]),
    posX: 80,
    posY: 730,
    staffCount: 4,
  },
  {
    code: 'CUNG_UNG_XNK',
    name: 'Cung ứng & Xuất nhập khẩu',
    subtitle: 'Mua NPL nội địa/quốc tế, hải quan, cảng',
    block: 'NO_ERP_BLOCK',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Mua hàng nội địa/quốc tế đặt nguyên phụ liệu; nhân viên tờ khai làm thủ tục hải quan; nhân viên hiện trường nhận hàng tại cảng.',
    tasks: JSON.stringify([
      'Đặt mua vải & NPL nội địa / quốc tế',
      'Khai báo hải quan & nhận hàng tại cảng',
      'Giao hàng về Kho vải & Kho phụ liệu'
    ]),
    posX: 350,
    posY: 730,
    staffCount: 3,
  },
  {
    code: 'KD_NOI_DIA',
    name: 'Kinh doanh nội địa',
    subtitle: 'Bán hàng, CSKH, trưng bày cửa hàng',
    block: 'NO_ERP_BLOCK',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Điều phối hoạt động bán hàng nội địa, chăm sóc khách hàng và tiêu chuẩn trưng bày tại 2 cửa hàng.',
    tasks: JSON.stringify([
      'Quản lý doanh số & trưng bày tại cửa hàng',
      'Chăm sóc khách hàng VIP & theo dõi đơn đặt trước'
    ]),
    posX: 620,
    posY: 730,
    staffCount: 3,
  },
  {
    code: 'KD_QT_ONLINE',
    name: 'Kinh doanh quốc tế trực tuyến',
    subtitle: 'TMĐT website, giao vận quốc tế, CSKH',
    block: 'NO_ERP_BLOCK',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Nhận đơn hàng từ website thương mại điện tử quốc tế, điều phối vận chuyển xuyên biên giới và CSKH.',
    tasks: JSON.stringify([
      'Tiếp nhận đơn đặt hàng website quốc tế',
      'Điều phối giao vận quốc tế & CSKH'
    ]),
    posX: 890,
    posY: 730,
    staffCount: 3,
  },
  {
    code: 'KD_SI_QT',
    name: 'Kinh doanh sỉ quốc tế',
    subtitle: 'Đối tác nước ngoài, điều phối đơn sỉ',
    block: 'NO_ERP_BLOCK',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Làm việc với boutique & nhà phân phối nước ngoài, chốt hợp đồng và điều phối đơn sỉ.',
    tasks: JSON.stringify([
      'Làm việc với đối tác bán sỉ nước ngoài',
      'Điều phối đơn hàng sỉ theo mùa'
    ]),
    posX: 1160,
    posY: 730,
    staffCount: 2,
  },
  {
    code: 'MARKETING',
    name: 'Marketing',
    subtitle: 'Thương hiệu, PR người nổi tiếng, Media',
    block: 'NO_ERP_BLOCK',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Xây dựng thương hiệu, PR làm việc với nghệ sĩ/người nổi tiếng, đội Media chụp ảnh & quay phim sản phẩm.',
    tasks: JSON.stringify([
      'Chiến dịch thương hiệu & PR người nổi tiếng',
      'Media chụp ảnh lookbook & quay phim sản phẩm'
    ]),
    posX: 80,
    posY: 910,
    staffCount: 4,
  },
  {
    code: 'KE_TOAN',
    name: 'Kế toán',
    subtitle: 'Doanh thu, thanh toán, kho, tổng hợp',
    block: 'NO_ERP_BLOCK',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Kế toán doanh thu đối soát tiền về, kế toán thanh toán kiểm chứng từ & chi tiền, kế toán kho theo dõi tồn, kế toán tổng hợp lập báo cáo.',
    tasks: JSON.stringify([
      'Kế toán doanh thu đối soát dòng tiền',
      'Kế toán thanh toán kiểm chứng từ & chi tiền',
      'Kế toán kho & kế toán tổng hợp lập BCTC'
    ]),
    posX: 400,
    posY: 910,
    staffCount: 4,
  },
  {
    code: 'NHAN_SU_HC',
    name: 'Nhân sự & Hành chính',
    subtitle: 'Tuyển dụng, chấm công lương, hành chính, kỹ thuật tòa nhà',
    block: 'NO_ERP_BLOCK',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Tuyển dụng nhân sự khối xưởng và văn phòng, chấm công & tính lương, hành chính và bảo trì kỹ thuật tòa nhà.',
    tasks: JSON.stringify([
      'Tuyển dụng, chấm công & tính lương toàn công ty',
      'Quản trị hành chính & kỹ thuật tòa nhà'
    ]),
    posX: 720,
    posY: 910,
    staffCount: 3,
  },
  {
    code: 'BAN_GIAM_DOC',
    name: 'Ban giám đốc',
    subtitle: 'Xem tổng quan, duyệt SL sản xuất & khoản chi',
    block: 'NO_ERP_BLOCK',
    erpStatus: 'NO_ERP',
    erpRole: null,
    description: 'Theo dõi màn hình tổng quan tình hình sản xuất - kinh doanh; phê duyệt kế hoạch số lượng sản xuất và các khoản chi lớn.',
    tasks: JSON.stringify([
      'Xem báo cáo tổng quan tiến độ & doanh thu',
      'Duyệt số lượng sản xuất theo mã hàng',
      'Phê duyệt các khoản chi ngân sách'
    ]),
    posX: 1040,
    posY: 910,
    staffCount: 2,
  },
];

export async function seedDatabase() {
  // Clear all tables in safe dependency order
  await prisma.activityLog.deleteMany();
  await prisma.discrepancyLog.deleteMany();
  await prisma.transferSlip.deleteMany();
  await prisma.backorder.deleteMany();
  await prisma.sewingLinePart.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.cutOrder.deleteMany();
  await prisma.productionOrder.deleteMany();
  await prisma.sku.deleteMany();
  await prisma.product.deleteMany();
  await prisma.sewingLine.deleteMany();
  await prisma.departmentFlow.deleteMany();
  await prisma.department.deleteMany();

  // 1. Seed 19 Departments
  const deptMap = new Map<string, number>();
  for (const d of DEFAULT_DEPARTMENTS) {
    const created = await prisma.department.create({ data: d });
    deptMap.set(created.code, created.id);
  }

  // 2. Seed Department Flows (Main, Subcontract, 4-Step Finished Goods, Offline Paper)
  const flows = [
    // Main production ERP flows
    { from: 'DIEU_HANH_SX', to: 'PHONG_CAT', flowType: 'MAIN_PRODUCTION', label: 'Lệnh cắt & chỉ tiêu' },
    { from: 'PHONG_CAT', to: 'QC', flowType: 'MAIN_PRODUCTION', label: 'Giao BTP kiểm đếm' },
    { from: 'QC', to: 'KHO_BTP', flowType: 'MAIN_PRODUCTION', label: 'Nhập Kho BTP đạt' },
    { from: 'KHO_BTP', to: 'XUONG_MAY', flowType: 'MAIN_PRODUCTION', label: 'Cấp đủ bộ BTP + Tem QR' },

    // Subcontract parallel loop
    { from: 'KHO_BTP', to: 'GIA_CONG', flowType: 'SUBCONTRACT', label: 'Xuất chi tiết gia công' },
    { from: 'GIA_CONG', to: 'KHO_BTP', flowType: 'SUBCONTRACT', label: 'Phiếu Công đoạn gia công' },

    // 4-step Finished Goods flow (bắt buộc rõ ràng)
    { from: 'XUONG_MAY', to: 'QC', flowType: 'FINISHED_GOODS_4_STEPS', label: 'Phiếu 1/4: Tổ may → Kiểm TP' },
    { from: 'QC', to: 'KHO_BTP', flowType: 'FINISHED_GOODS_4_STEPS', label: 'Phiếu 2/4: Kiểm TP → Quản lý xưởng' },
    { from: 'KHO_BTP', to: 'DIEU_HANH_SX', flowType: 'FINISHED_GOODS_4_STEPS', label: 'Phiếu 3/4: Quản lý xưởng → Kế toán SX' },
    { from: 'DIEU_HANH_SX', to: 'KHO_TONG', flowType: 'FINISHED_GOODS_4_STEPS', label: 'Phiếu 4/4: Kế toán SX → Kho tổng' },

    // Warehouse to Store
    { from: 'KHO_TONG', to: 'CUA_HANG', flowType: 'MAIN_PRODUCTION', label: 'Xuất cửa hàng (gộp đơn nợ)' },

    // Offline paper flows (NO_ERP)
    { from: 'RD', to: 'DIEU_HANH_SX', flowType: 'OFFLINE_PAPER', label: 'Hồ sơ mẫu (giấy)' },
    { from: 'RD', to: 'KY_THUAT_SO_DO', flowType: 'OFFLINE_PAPER', label: 'Rập & thông số' },
    { from: 'KY_THUAT_SO_DO', to: 'PHONG_CAT', flowType: 'OFFLINE_PAPER', label: 'Sơ đồ cắt giấy' },
    { from: 'CUNG_UNG_XNK', to: 'KHO_VAI_PL', flowType: 'OFFLINE_PAPER', label: 'Nhập vải & NPL' },
    { from: 'KHO_VAI_PL', to: 'PHONG_CAT', flowType: 'OFFLINE_PAPER', label: 'Cấp cây vải (sổ giấy)' },
    { from: 'BAN_GIAM_DOC', to: 'DIEU_HANH_SX', flowType: 'OFFLINE_PAPER', label: 'Duyệt SL sản xuất' },
    { from: 'KD_NOI_DIA', to: 'CUA_HANG', flowType: 'OFFLINE_PAPER', label: 'Trưng bày & CSKH' },
    { from: 'DIEU_HANH_SX', to: 'KE_TOAN', flowType: 'OFFLINE_PAPER', label: 'Đối soát chi phí' },
  ];

  for (const f of flows) {
    const fromDeptId = deptMap.get(f.from)!;
    const toDeptId = deptMap.get(f.to)!;
    await prisma.departmentFlow.create({
      data: { fromDeptId, toDeptId, flowType: f.flowType, label: f.label },
    });
  }

  // 3. Seed 8 Sewing Lines (7 Tổ may + 1 Tổ gia công)
  const sewingLinesData = [
    { code: 'TO_1', name: 'Tổ may 1', isSubcontract: false, capacity: 120, status: 'ACTIVE' },
    { code: 'TO_2', name: 'Tổ may 2', isSubcontract: false, capacity: 120, status: 'ACTIVE' },
    { code: 'TO_3', name: 'Tổ may 3', isSubcontract: false, capacity: 100, status: 'DELAYED' },
    { code: 'TO_4', name: 'Tổ may 4', isSubcontract: false, capacity: 110, status: 'ACTIVE' },
    { code: 'TO_5', name: 'Tổ may 5', isSubcontract: false, capacity: 100, status: 'ACTIVE' },
    { code: 'TO_6', name: 'Tổ may 6', isSubcontract: false, capacity: 90, status: 'DELAYED' },
    { code: 'TO_7', name: 'Tổ may 7', isSubcontract: false, capacity: 110, status: 'ACTIVE' },
    { code: 'TO_GC', name: 'Tổ gia công ngoài', isSubcontract: true, capacity: 150, status: 'ACTIVE' },
  ];
  const lineMap = new Map<string, number>();
  for (const l of sewingLinesData) {
    const created = await prisma.sewingLine.create({ data: l });
    lineMap.set(created.code, created.id);
  }

  // 4. Seed Products & SKUs
  const p1 = await prisma.product.create({
    data: {
      productCode: 'MS-DR01',
      name: 'Đầm Lụa Tơ Tằm Đính Kết',
      category: 'Đầm dự tiệc',
      requiredParts: JSON.stringify(['Thân chính', 'Lót', 'Phối', 'Chi tiết gia công']),
    },
  });
  const p2 = await prisma.product.create({
    data: {
      productCode: 'MS-BL02',
      name: 'Áo Blazer Tweed Dập Ly',
      category: 'Áo khoác',
      requiredParts: JSON.stringify(['Thân chính', 'Lót', 'Phối', 'Chi tiết gia công']),
    },
  });
  const p3 = await prisma.product.create({
    data: {
      productCode: 'MS-SK03',
      name: 'Chân Váy Ren Tỉa Thủ Công',
      category: 'Chân váy',
      requiredParts: JSON.stringify(['Thân chính', 'Lót', 'Phối', 'Chi tiết gia công']),
    },
  });

  const skuDefs = [
    { productId: p1.id, color: 'Kem Ngọc', size: 'S', qrCode: 'QR-MSDR01-KEM-S' },
    { productId: p1.id, color: 'Kem Ngọc', size: 'M', qrCode: 'QR-MSDR01-KEM-M' },
    { productId: p1.id, color: 'Kem Ngọc', size: 'L', qrCode: 'QR-MSDR01-KEM-L' },
    { productId: p1.id, color: 'Đỏ Ruby', size: 'M', qrCode: 'QR-MSDR01-DO-M' },
    { productId: p2.id, color: 'Đen Tuyền', size: 'S', qrCode: 'QR-MSBL02-DEN-S' },
    { productId: p2.id, color: 'Đen Tuyền', size: 'M', qrCode: 'QR-MSBL02-DEN-M' },
    { productId: p2.id, color: 'Đen Tuyền', size: 'L', qrCode: 'QR-MSBL02-DEN-L' },
    { productId: p3.id, color: 'Trắng Ngà', size: 'S', qrCode: 'QR-MSSK03-TRANG-S' },
    { productId: p3.id, color: 'Trắng Ngà', size: 'M', qrCode: 'QR-MSSK03-TRANG-M' },
  ];
  const skuMap = new Map<string, number>();
  for (const s of skuDefs) {
    const created = await prisma.sku.create({ data: s });
    skuMap.set(created.qrCode, created.id);
  }

  // 5. Seed Production Orders & Cut Orders (includes cut shortage & slow sewing lines for Report #1)
  const po1 = await prisma.productionOrder.create({
    data: { orderCode: 'LSX-2026-001', productId: p1.id, targetQty: 300, status: 'IN_PROGRESS' },
  });
  const po2 = await prisma.productionOrder.create({
    data: { orderCode: 'LSX-2026-002', productId: p2.id, targetQty: 200, status: 'IN_PROGRESS' },
  });
  const po3 = await prisma.productionOrder.create({
    data: { orderCode: 'LSX-2026-003', productId: p3.id, targetQty: 150, status: 'IN_PROGRESS' },
  });

  await prisma.cutOrder.createMany({
    data: [
      { cutCode: 'LC-001A', productionOrderId: po1.id, skuId: skuMap.get('QR-MSDR01-KEM-S')!, sewingLineId: lineMap.get('TO_1')!, fabricRollCode: 'VAI-LUA-01', targetCutQty: 100, actualCutQty: 100, sewnQty: 75, status: 'SEWING' },
      { cutCode: 'LC-001B', productionOrderId: po1.id, skuId: skuMap.get('QR-MSDR01-KEM-M')!, sewingLineId: lineMap.get('TO_2')!, fabricRollCode: 'VAI-LUA-02', targetCutQty: 120, actualCutQty: 112, sewnQty: 90, status: 'SEWING' }, // Cắt thiếu 8
      { cutCode: 'LC-001C', productionOrderId: po1.id, skuId: skuMap.get('QR-MSDR01-KEM-L')!, sewingLineId: lineMap.get('TO_3')!, fabricRollCode: 'VAI-LUA-03', targetCutQty: 80, actualCutQty: 80, sewnQty: 22, status: 'SEWING' }, // Tổ 3 may chậm
      { cutCode: 'LC-002A', productionOrderId: po2.id, skuId: skuMap.get('QR-MSBL02-DEN-M')!, sewingLineId: lineMap.get('TO_4')!, fabricRollCode: 'VAI-TWEED-01', targetCutQty: 100, actualCutQty: 85, sewnQty: 60, status: 'SEWING' }, // Cắt thiếu 15
      { cutCode: 'LC-002B', productionOrderId: po2.id, skuId: skuMap.get('QR-MSBL02-DEN-L')!, sewingLineId: lineMap.get('TO_6')!, fabricRollCode: 'VAI-TWEED-02', targetCutQty: 100, actualCutQty: 100, sewnQty: 18, status: 'SEWING' }, // Tổ 6 may chậm
      { cutCode: 'LC-003A', productionOrderId: po3.id, skuId: skuMap.get('QR-MSSK03-TRANG-S')!, sewingLineId: lineMap.get('TO_GC')!, fabricRollCode: 'VAI-REN-01', targetCutQty: 150, actualCutQty: 140, sewnQty: 100, status: 'SEWING' },
    ],
  });

  // 6. Seed Inventories across stations
  const invSeed = [
    // Phòng cắt: BTP sau khi cắt
    { dept: 'PHONG_CAT', qr: 'QR-MSDR01-KEM-S', itemType: 'SEMI_FINISHED', partName: 'FULL_SET', quantity: 60 },
    { dept: 'PHONG_CAT', qr: 'QR-MSBL02-DEN-M', itemType: 'SEMI_FINISHED', partName: 'FULL_SET', quantity: 45 },
    // QC: BTP + TP chờ kiểm + Kho lỗi (DEFECTIVE)
    { dept: 'QC', qr: 'QR-MSDR01-KEM-M', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 50 },
    { dept: 'QC', qr: 'QR-MSBL02-DEN-M', itemType: 'DEFECTIVE', partName: 'FULL_SET', quantity: 7 },
    { dept: 'QC', qr: 'QR-MSDR01-KEM-S', itemType: 'DEFECTIVE', partName: 'FULL_SET', quantity: 4 },
    // Kho BTP & Quản lý xưởng
    { dept: 'KHO_BTP', qr: 'QR-MSDR01-KEM-S', itemType: 'SEMI_FINISHED', partName: 'FULL_SET', quantity: 80 },
    { dept: 'KHO_BTP', qr: 'QR-MSDR01-KEM-M', itemType: 'SEMI_FINISHED', partName: 'FULL_SET', quantity: 70 },
    { dept: 'KHO_BTP', qr: 'QR-MSBL02-DEN-M', itemType: 'SEMI_FINISHED', partName: 'FULL_SET', quantity: 55 },
    { dept: 'KHO_BTP', qr: 'QR-MSDR01-KEM-S', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 40 },
    // Gia công công đoạn
    { dept: 'GIA_CONG', qr: 'QR-MSSK03-TRANG-S', itemType: 'SEMI_FINISHED', partName: 'Chi tiết gia công', quantity: 35 },
    { dept: 'GIA_CONG', qr: 'QR-MSDR01-KEM-M', itemType: 'SEMI_FINISHED', partName: 'Chi tiết gia công', quantity: 25 },
    // Xưởng may (BTP đang may & TP vừa may xong)
    { dept: 'XUONG_MAY', qr: 'QR-MSDR01-KEM-S', itemType: 'SEMI_FINISHED', partName: 'FULL_SET', quantity: 40 },
    { dept: 'XUONG_MAY', qr: 'QR-MSDR01-KEM-S', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 55 },
    { dept: 'XUONG_MAY', qr: 'QR-MSBL02-DEN-M', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 30 },
    // Điều hành SX (Kế toán SX giữ bước 3->4)
    { dept: 'DIEU_HANH_SX', qr: 'QR-MSDR01-KEM-M', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 35 },
    // Kho tổng (có sẵn hàng để trả một số đơn nợ ngay!)
    { dept: 'KHO_TONG', qr: 'QR-MSDR01-KEM-S', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 32 },
    { dept: 'KHO_TONG', qr: 'QR-MSDR01-KEM-M', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 24 },
    { dept: 'KHO_TONG', qr: 'QR-MSBL02-DEN-M', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 18 },
    { dept: 'KHO_TONG', qr: 'QR-MSSK03-TRANG-S', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 5 },
    // Cửa hàng
    { dept: 'CUA_HANG', qr: 'QR-MSDR01-KEM-S', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 14 },
    { dept: 'CUA_HANG', qr: 'QR-MSBL02-DEN-M', itemType: 'FINISHED', partName: 'FULL_SET', quantity: 10 },
  ];

  for (const inv of invSeed) {
    await prisma.inventory.create({
      data: {
        deptId: deptMap.get(inv.dept)!,
        skuId: skuMap.get(inv.qr)!,
        itemType: inv.itemType,
        partName: inv.partName,
        quantity: inv.quantity,
      },
    });
  }

  // 7. Seed SewingLineParts (Tổ 1 có đủ 4 mảnh; Tổ 3 THIẾU "Chi tiết gia công" để demo ràng buộc chặn Báo may xong!)
  const partsTo1 = ['Thân chính', 'Lót', 'Phối', 'Chi tiết gia công'];
  for (const partName of partsTo1) {
    await prisma.sewingLinePart.create({
      data: {
        sewingLineId: lineMap.get('TO_1')!,
        skuId: skuMap.get('QR-MSDR01-KEM-S')!,
        partName,
        quantity: 40,
      },
    });
  }
  const partsTo2 = ['Thân chính', 'Lót', 'Phối', 'Chi tiết gia công'];
  for (const partName of partsTo2) {
    await prisma.sewingLinePart.create({
      data: {
        sewingLineId: lineMap.get('TO_2')!,
        skuId: skuMap.get('QR-MSDR01-KEM-M')!,
        partName,
        quantity: 30,
      },
    });
  }
  // Tổ 3 intentionally missing 'Chi tiết gia công' (quantity 0)
  for (const partName of ['Thân chính', 'Lót', 'Phối']) {
    await prisma.sewingLinePart.create({
      data: {
        sewingLineId: lineMap.get('TO_3')!,
        skuId: skuMap.get('QR-MSDR01-KEM-L')!,
        partName,
        quantity: 25,
      },
    });
  }

  // 8. Seed Backorders (Đơn hàng nợ tại 2 cửa hàng)
  const storeId = deptMap.get('CUA_HANG')!;
  await prisma.backorder.createMany({
    data: [
      {
        orderCode: 'DN-2026-101',
        customerName: 'Nguyễn Minh Anh',
        storeDeptId: storeId,
        storeBranch: 'Cửa hàng 1 - Flagship Q1',
        skuId: skuMap.get('QR-MSDR01-KEM-S')!,
        quantity: 6,
        status: 'READY_TO_SHIP', // Kho tổng có 32
      },
      {
        orderCode: 'DN-2026-102',
        customerName: 'Trần Thảo Vy',
        storeDeptId: storeId,
        storeBranch: 'Cửa hàng 2 - Showroom HN',
        skuId: skuMap.get('QR-MSDR01-KEM-M')!,
        quantity: 8,
        status: 'READY_TO_SHIP', // Kho tổng có 24
      },
      {
        orderCode: 'DN-2026-103',
        customerName: 'Lê Hoàng Gia Hân',
        storeDeptId: storeId,
        storeBranch: 'Cửa hàng 1 - Flagship Q1',
        skuId: skuMap.get('QR-MSBL02-DEN-M')!,
        quantity: 5,
        status: 'READY_TO_SHIP', // Kho tổng có 18
      },
      {
        orderCode: 'DN-2026-104',
        customerName: 'Phạm Khánh Linh',
        storeDeptId: storeId,
        storeBranch: 'Cửa hàng 2 - Showroom HN',
        skuId: skuMap.get('QR-MSSK03-TRANG-S')!,
        quantity: 12,
        status: 'WAITING', // Kho tổng chỉ có 5 -> đang chờ
      },
      {
        orderCode: 'DN-2026-105',
        customerName: 'Đỗ Thu Hà',
        storeDeptId: storeId,
        storeBranch: 'Cửa hàng 1 - Flagship Q1',
        skuId: skuMap.get('QR-MSDR01-KEM-L')!,
        quantity: 4,
        status: 'WAITING', // Kho tổng có 0 -> đang chờ
      },
    ],
  });

  // 9. Seed sample Transfer Slips (1 RECEIVED, 1 IN_TRANSIT, 1 STORE_EXPORT RECEIVED)
  const slip1 = await prisma.transferSlip.create({
    data: {
      slipCode: 'PC-2026-0001',
      fromDeptId: deptMap.get('PHONG_CAT')!,
      toDeptId: deptMap.get('QC')!,
      slipType: 'STANDARD',
      items: JSON.stringify([
        {
          skuId: skuMap.get('QR-MSDR01-KEM-S')!,
          qrCode: 'QR-MSDR01-KEM-S',
          productCode: 'MS-DR01',
          productName: 'Đầm Lụa Tơ Tằm Đính Kết',
          color: 'Kem Ngọc',
          size: 'S',
          itemType: 'SEMI_FINISHED',
          partName: 'FULL_SET',
          sentQty: 40,
          actualQty: 40,
        },
      ]),
      note: 'Giao lô cắt đợt 1 sang QC kiểm đếm',
      status: 'RECEIVED',
      confirmedAt: new Date(Date.now() - 3600 * 1000 * 5),
    },
  });

  await prisma.transferSlip.create({
    data: {
      slipCode: 'PC-2026-0002',
      fromDeptId: deptMap.get('XUONG_MAY')!,
      toDeptId: deptMap.get('QC')!,
      slipType: 'FINISHED_GOODS_4_STEPS',
      stepNumber: 1,
      items: JSON.stringify([
        {
          skuId: skuMap.get('QR-MSDR01-KEM-S')!,
          qrCode: 'QR-MSDR01-KEM-S',
          productCode: 'MS-DR01',
          productName: 'Đầm Lụa Tơ Tằm Đính Kết',
          color: 'Kem Ngọc',
          size: 'S',
          itemType: 'FINISHED',
          partName: 'FULL_SET',
          sentQty: 20,
          actualQty: null,
        },
      ]),
      note: 'Phiếu 1/4: Tổ may 1 bàn giao thành phẩm chờ QC kiểm',
      status: 'IN_TRANSIT',
    },
  });

  await prisma.transferSlip.create({
    data: {
      slipCode: 'PXCH-2026-0001',
      fromDeptId: deptMap.get('KHO_TONG')!,
      toDeptId: deptMap.get('CUA_HANG')!,
      slipType: 'STORE_EXPORT',
      items: JSON.stringify([
        {
          skuId: skuMap.get('QR-MSDR01-KEM-S')!,
          qrCode: 'QR-MSDR01-KEM-S',
          productCode: 'MS-DR01',
          productName: 'Đầm Lụa Tơ Tằm Đính Kết',
          color: 'Kem Ngọc',
          size: 'S',
          itemType: 'FINISHED',
          partName: 'FULL_SET',
          sentQty: 14,
          actualQty: 14,
        },
      ]),
      note: 'Xuất bổ sung đầu tuần cho Flagship Q1',
      status: 'RECEIVED',
      confirmedAt: new Date(Date.now() - 3600 * 1000 * 2),
    },
  });

  // 10. Initial Activity Log
  await prisma.activityLog.createMany({
    data: [
      {
        action: 'SYSTEM_SEED',
        deptCode: 'DIEU_HANH_SX',
        actorRole: 'Quản trị viên',
        message: 'Khởi tạo dữ liệu mẫu 19 phòng ban, 8 tổ may, 3 mã hàng (9 SKU) và 5 đơn hàng nợ.',
        severity: 'INFO',
      },
      {
        action: 'TRANSFER_RECEIVED',
        deptCode: 'QC',
        actorRole: 'Trưởng kiểm',
        message: `Phiếu ${slip1.slipCode}: Đã xác nhận đủ 40 BTP MS-DR01 (Kem Ngọc / S) từ Phòng cắt.`,
        severity: 'SUCCESS',
      },
    ],
  });

  return { departments: DEFAULT_DEPARTMENTS.length, sewingLines: sewingLinesData.length, skus: skuDefs.length };
}

// Allow running directly via `tsx src/seed.ts`
const isMain = process.argv[1] && (process.argv[1].endsWith('seed.ts') || process.argv[1].endsWith('seed.js'));
if (isMain) {
  seedDatabase()
    .then((res) => {
      console.log('Seed completed:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
