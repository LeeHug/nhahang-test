export const FIXED_ACCOUNTS = {
  goldMember: {
    id: 'user-1',
    name: 'Lê Hùng',
    email: 'leehung.work03@gmail.com',
    phone: '0987654321',
    password: '123456',
    membershipTier: 'Vàng',
    loyaltyPoints: 420,
  },
  silverMember: {
    id: 'user-2',
    name: 'Nguyễn Thu Hà',
    email: 'thuha.nguyen@gmail.com',
    phone: '0912888999',
    password: '123456',
    membershipTier: 'Bạc',
    loyaltyPoints: 180,
  },
  admin: {
    id: 'user-admin',
    name: 'Trần Minh Đức',
    email: 'admin@legourmet.vn',
    phone: '0903888999',
    password: '123456',
    role: 'admin',
  },
  staff: {
    id: 'user-staff-1',
    name: 'Nguyễn Văn An',
    email: 'staff@legourmet.vn',
    phone: '0901234567',
    password: '123456',
    role: 'staff',
  },
} as const;

export const FIXED_RESERVATIONS = {
  seatedLunch: {
    bookingCode: 'BK-1001',
    customerName: 'Nguyễn Văn Minh',
    customerPhone: '0903123456',
    status: 'seated',
    tableId: 'T-02',
    arrivalTime: '12:00',
  },
  confirmedEvening: {
    bookingCode: 'BK-1002',
    customerName: 'Trần Thị Thu Trang',
    customerPhone: '0918987654',
    status: 'confirmed',
    tableId: 'T-04',
    arrivalTime: '19:00',
  },
  confirmedVip: {
    bookingCode: 'BK-1003',
    customerName: 'Lê Hùng',
    customerPhone: '0987654321',
    status: 'confirmed',
    tableId: 'T-07',
    arrivalTime: '18:30',
  },
  seatedVip: {
    bookingCode: 'BK-1004',
    customerName: 'Đoàn Quang Khải',
    customerPhone: '0933221100',
    status: 'seated',
    tableId: 'T-08',
    arrivalTime: '11:30',
  },
  completedPast: {
    bookingCode: 'BK-0988',
    customerName: 'Phạm Hải Đăng',
    customerPhone: '0977889900',
    status: 'completed',
    tableId: 'T-05',
    arrivalTime: '19:00',
  },
} as const;

export const FIXED_TABLES = {
  main2Seats: { id: 'T-01', name: 'Bàn M-01', area: 'Sảnh Chính Sang Trọng', capacity: 2 },
  main4Seats: { id: 'T-02', name: 'Bàn M-02', area: 'Sảnh Chính Sang Trọng', capacity: 4 },
  main4SeatsAlt: { id: 'T-03', name: 'Bàn M-03', area: 'Sảnh Chính Sang Trọng', capacity: 4 },
  main6Seats: { id: 'T-05', name: 'Bàn M-05', area: 'Sảnh Chính Sang Trọng', capacity: 6 },
  main10Seats: { id: 'T-06', name: 'Bàn M-06', area: 'Sảnh Chính Sang Trọng', capacity: 10 },
  vip12Seats: { id: 'T-12', name: 'Phòng VIP', area: 'Phòng VIP Đẳng Cấp', capacity: 12 },
  vip14Seats: { id: 'T-15', name: 'Bàn V-03', area: 'Phòng VIP Đẳng Cấp', capacity: 14 },
  rooftop: { id: 'T-13', name: 'Rooftop R-01', area: 'Ban Công Rooftop', capacity: 2 },
} as const;

export const FIXED_MENU = {
  m01: { id: 'm-01', name: 'Gỏi Bò Bóp Thấu Hạt Điều', price: 185000, category: 'Khai Vị' },
  m02: { id: 'm-02', name: 'Súp Hải Sản Nấm Bào Ngư', price: 220000, category: 'Khai Vị' },
  m03: { id: 'm-03', name: 'Salad Rong Nho Trứng Cua Nhật', price: 165000, category: 'Khai Vị' },
  m04: { id: 'm-04', name: 'Bò Wagyu Nướng Đá Muối Himalaya', price: 680000, category: 'Món Chính', hasDoneness: true },
  m10: { id: 'm-10', name: 'Panna Cotta Trái Cây Rừng & Hạt Chia', price: 95000, category: 'Tráng Miệng' },
  m12: { id: 'm-12', name: 'Trà Lài Sen Vàng Macchiato', price: 75000, category: 'Đồ Uống & Rượu' },
  m15: { id: 'm-15', name: 'Tartare Cá Hồi Na Uy & Trứng Cá Tầm Caviar', price: 320000, category: 'Khai Vị' },
  m17: { id: 'm-17', name: 'Thăn Ngoại Bò Black Angus Mỹ Xốt Tiêu Phú Quốc', price: 520000, category: 'Món Chính', hasDoneness: true },
} as const;

export const FIXED_VOUCHERS = {
  public10: { code: 'LEGOURMET10', minOrder: 500000, discountPercent: 10 },
  vip150k: { code: 'MEMBERVIP', minOrder: 1000000, discountAmount: 150000, tierRequired: 'Vàng' },
  expired: { code: 'SWEETWINE', minOrder: 800000, expiryDate: '30/06/2026' },
} as const;

export const LUNCH_SLOTS = ['11:00', '11:30', '12:00', '12:30', '13:00', '13:30'] as const;
export const DINNER_SLOTS = ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'] as const;

export function getVnDateIso(offsetDays = 0): string {
  const shifted = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(shifted);
}

export function getVnTimestampMs(dateIso: string, hhmm: string): number {
  return new Date(`${dateIso}T${hhmm}:00+07:00`).getTime();
}

export const DEMO_SCENES = [
  { id: 'scene-1', order: 1, type: 'ui', title: 'Cảnh 1 – Đăng ký: mật khẩu 5 ký tự (biên dưới - 1) → hệ thống từ chối', tcRefs: ['TC_REG_036'] },
  { id: 'scene-2', order: 2, type: 'ui', title: 'Cảnh 2 – Đăng ký: mật khẩu 6 ký tự (biên dưới) → thành công, tự đăng nhập', tcRefs: ['TC_REG_037'] },
  { id: 'scene-3', order: 3, type: 'ui', title: 'Cảnh 3 – Đăng xuất rồi đăng nhập SAI mật khẩu, sau đó đăng nhập ĐÚNG', tcRefs: ['TC_LOG_014', 'TC_LOG_008'] },
  { id: 'scene-4', order: 4, type: 'ui', title: 'Cảnh 4 – Đặt bàn 3 bước: Bước 1 (ngày, giờ 19:00, bàn M-05)', tcRefs: ['TC_BKG_105'] },
  { id: 'scene-5', order: 5, type: 'ui', title: 'Cảnh 5 – Bước 2: chọn món đặt trước (Gỏi Bò Bóp Thấu)', tcRefs: ['TC_BKG_044'] },
  { id: 'scene-6', order: 6, type: 'ui', title: 'Cảnh 6 – Bước 3: gửi đơn → sinh mã LGB-XXXXX, trạng thái pending', tcRefs: ['TC_BKG_105'] },
  { id: 'scene-7', order: 7, type: 'ui', title: 'Cảnh 7 – Chống trùng lịch: người khác vừa đặt cùng bàn M-03 → 409', tcRefs: ['TC_CNF_015', 'TC_BKG_113'] },
  { id: 'scene-8', order: 8, type: 'ui', title: 'Cảnh 8 – Tra cứu đơn bằng Mã + SĐT, sau đó tự hủy đơn (> 120 phút)', tcRefs: ['TC_MGT_001', 'TC_MGT_031'] },
  { id: 'scene-9', order: 9, type: 'ui', title: 'Cảnh 9 – (BUG-N03) Mất mạng khi đăng nhập: UI fallback localStorage', tcRefs: ['TC_LOG_024'], isKnownBugDemo: true },
  { id: 'scene-10', order: 10, type: 'api', title: 'API 1 – Biên chống trùng lịch: 119 phút từ chối (409), 120 phút nhận (201)', tcRefs: ['TC_CNF_003', 'TC_CNF_004'] },
  { id: 'scene-11', order: 11, type: 'api', title: 'API 2 – Bảo mật: client tự gán role=admin, loyaltyPoints=99999 khi đăng ký', tcRefs: ['TC_REG_050', 'TC_REG_051'] },
  { id: 'scene-12', order: 12, type: 'api', title: 'API 3 – Bảo mật giá: client gửi price=1đ cho món m-01', tcRefs: ['TC_BKG_052'] },
  { id: 'scene-13', order: 13, type: 'api', title: 'API 4 – Bảo mật FSM: client gửi status="completed" khi tạo đơn', tcRefs: ['TC_BKG_115'] },
  { id: 'scene-14', order: 14, type: 'api', title: 'API 5 – Thời hạn JWT (điểm lệch Q&A QA-10: SRS 7 ngày vs Hệ thống 24 giờ)', tcRefs: ['TC_LOG_032'], isKnownBugDemo: true },
] as const;
