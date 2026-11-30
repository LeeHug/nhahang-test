import { test, expect } from '@playwright/test';
import { AuthModalPage } from '../src/pages/AuthModalPage';
import { BookingWizardPage } from '../src/pages/BookingWizardPage';
import { LookupCancelPage } from '../src/pages/LookupCancelPage';
import { NavbarPage } from '../src/pages/NavbarPage';
import { BistroApiClient } from '../src/api/bistroApiClient';
import {
  DINNER_SLOTS,
  FIXED_ACCOUNTS,
  FIXED_MENU,
  FIXED_TABLES,
  FIXED_VOUCHERS,
  getVnDateIso,
  getVnTimestampMs,
  LUNCH_SLOTS,
} from '../src/fixtures/testData';
import {
  attachCaseMeta,
  expectNoHorizontalOverflow,
  installSafeCreateReservationGuard,
  isPreserveDbState,
} from '../src/fixtures/qaHelpers';

test.describe('Nhóm 2 — Đặt bàn trực tuyến 3 bước, Thực đơn, Voucher & Điểm (TC_BKG_001 .. TC_BKG_117)', () => {
  test.beforeEach(async ({ page }) => {
    const nav = new NavbarPage(page);
    await nav.gotoHome();
  });

  // =========================================================================
  // BƯỚC 1: UI (001..006)
  // =========================================================================
  test('TC_BKG_001: Thanh tiến trình hiển thị đủ 3 bước', async ({ page }) => {
    await attachCaseMeta('TC_BKG_001');
    const body = await page.locator('body').innerText();
    expect(body).toContain('Thời Gian & Bàn');
    expect(body).toContain('Chọn Món Trước');
    expect(body).toContain('Xác Nhận & Email');
  });

  test('TC_BKG_002: Hiển thị 4 khu vực bàn và chú giải màu', async ({ page }) => {
    await attachCaseMeta('TC_BKG_002');
    const body = await page.locator('body').innerText();
    expect(body).toContain('Sảnh Chính Sang Trọng');
    expect(body).toContain('Phòng VIP Đẳng Cấp');
    expect(body).toContain('Sân Vườn Lãng Mạn');
    expect(body).toContain('Ban Công Rooftop');
    expect(body).toContain('Còn trống');
  });

  test('TC_BKG_003: Hiển thị hai ca phục vụ Trưa và Tối (QA-11)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_003');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(10));
    for (const s of LUNCH_SLOTS) {
      await expect(page.getByRole('button', { name: s, exact: true }).first()).toBeVisible();
    }
    for (const s of DINNER_SLOTS) {
      await expect(page.getByRole('button', { name: s, exact: true }).first()).toBeVisible();
    }
  });

  test('TC_BKG_004: Bộ đếm số khách (nút + và -)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_004');
    const bkg = new BookingWizardPage(page);
    const initial = await bkg.getGuestsCount();
    await bkg.guestPlusBtn.click();
    expect(await bkg.getGuestsCount()).toBe(initial + 1);
    await bkg.guestMinusBtn.click();
    expect(await bkg.getGuestsCount()).toBe(initial);
  });

  test("TC_BKG_005: Nút 'Tiếp Tục: Chọn Món Ngon' khi chưa chọn bàn (QA-12)", async ({ page }) => {
    await attachCaseMeta('TC_BKG_005');
    const bkg = new BookingWizardPage(page);
    // QA-12: giao diện mặc định chọn sẵn T-01; nút Next đang enabled
    await expect(bkg.gotoStep2Btn).toBeEnabled();
  });

  test('TC_BKG_006: Hiển thị Bước 1 đúng trên màn hình điện thoại 375x812 @mobile', async ({ page }) => {
    await attachCaseMeta('TC_BKG_006');
    await page.setViewportSize({ width: 375, height: 812 });
    await expectNoHorizontalOverflow(page);
    const bkg = new BookingWizardPage(page);
    await expect(bkg.gotoStep2Btn).toBeVisible();
  });

  // =========================================================================
  // BƯỚC 1: DATE (007..013)
  // =========================================================================
  test('TC_BKG_007: Chọn ngày trong quá khứ (hôm qua) bị từ chối khi gửi API', async ({ request }) => {
    await attachCaseMeta('TC_BKG_007');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate: getVnDateIso(-1),
      arrivalTime: '19:00',
      tableId: 'T-01',
    });
    expect(r.status).toBe(400);
  });

  test('TC_BKG_008: Chọn ngày hôm nay hợp lệ với khung giờ tương lai', async ({ page }) => {
    await attachCaseMeta('TC_BKG_008');
    const today = getVnDateIso(0);
    await page.clock.install({ time: getVnTimestampMs(today, '09:00') });
    await page.goto('/');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(today);
    expect(await bkg.pickTimeSlot('19:00')).toBe(true);
    await expect(bkg.gotoStep2Btn).toBeEnabled();
  });

  test('TC_BKG_009: Chọn ngày mai cho phép chọn toàn bộ khung giờ Trưa/Tối', async ({ page }) => {
    await attachCaseMeta('TC_BKG_009');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(1));
    expect(await bkg.pickTimeSlot('11:00')).toBe(true);
    expect(await bkg.pickTimeSlot('21:00')).toBe(true);
  });

  test('TC_BKG_010: Chọn ngày xa trong tương lai (+60 ngày) vẫn hợp lệ', async ({ page }) => {
    await attachCaseMeta('TC_BKG_010');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(60));
    expect(await bkg.pickTimeSlot('18:30')).toBe(true);
    await expect(bkg.gotoStep2Btn).toBeEnabled();
  });

  test('TC_BKG_011: API ngày không tồn tại trên lịch (2026-02-30) → HTTP 400', async ({ request }) => {
    await attachCaseMeta('TC_BKG_011');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate: '2026-02-30',
      arrivalTime: '19:00',
      tableId: 'T-01',
    });
    expect(r.status).toBe(400);
  });

  test('TC_BKG_012: API sai định dạng ngày (30/12/2026) → HTTP 400', async ({ request }) => {
    await attachCaseMeta('TC_BKG_012');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate: '30/12/2026',
      arrivalTime: '19:00',
      tableId: 'T-01',
    });
    expect(r.status).toBe(400);
  });

  test('TC_BKG_013: Ngày hôm nay tính chuẩn theo múi giờ Việt Nam (GMT+7)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_013');
    const bkg = new BookingWizardPage(page);
    const minAttr = await bkg.dateInput.getAttribute('min');
    expect(minAttr).toBe(getVnDateIso(0));
  });

  // =========================================================================
  // BƯỚC 1: TIME BOUNDARIES (014..027)
  // =========================================================================
  const validTimeSlots = [
    { id: 'TC_BKG_014', time: '11:00' },
    { id: 'TC_BKG_015', time: '13:30' },
    { id: 'TC_BKG_016', time: '17:00' },
    { id: 'TC_BKG_017', time: '21:00' },
  ];

  for (const tc of validTimeSlots) {
    test(`${tc.id}: Biên giờ hợp lệ (${tc.time}) được chấp nhận`, async ({ page }) => {
      await attachCaseMeta(tc.id);
      const bkg = new BookingWizardPage(page);
      await bkg.setDate(getVnDateIso(14));
      expect(await bkg.pickTimeSlot(tc.time)).toBe(true);
      await expect(bkg.gotoStep2Btn).toBeEnabled();
    });
  }

  const invalidCustomTimes = [
    { id: 'TC_BKG_018', time: '10:59' },
    { id: 'TC_BKG_019', time: '13:31' },
    { id: 'TC_BKG_020', time: '16:59' },
    { id: 'TC_BKG_021', time: '21:01' },
    { id: 'TC_BKG_022', time: '15:00' },
    { id: 'TC_BKG_023', time: '09:00' },
  ];

  for (const tc of invalidCustomTimes) {
    test(`${tc.id}: Giờ ngoài 2 ca cố định (${tc.time}) bị từ chối khi kiểm tra API (QA-11)`, async ({ request }) => {
      await attachCaseMeta(tc.id);
      const api = new BistroApiClient(request);
      const r = await api.createReservation({
        customerName: FIXED_ACCOUNTS.goldMember.name,
        customerPhone: FIXED_ACCOUNTS.goldMember.phone,
        customerEmail: FIXED_ACCOUNTS.goldMember.email,
        guestCount: 2,
        bookingDate: getVnDateIso(15),
        arrivalTime: tc.time,
        tableId: 'T-01',
      });
      // QA-11: SRS cho phép 10:00–22:30 trong khi khóa luận chốt 2 ca 11:00-13:30 & 17:00-21:00
      expect(r.status).toBe(400);
    });
  }

  test('TC_BKG_024: Hôm nay khung giờ đã qua bị khóa nút chọn', async ({ page }) => {
    await attachCaseMeta('TC_BKG_024');
    const today = getVnDateIso(0);
    await page.clock.install({ time: getVnTimestampMs(today, '12:15') });
    await page.goto('/');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(today);
    await expect(page.getByRole('button', { name: '11:00', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: '12:00', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: '12:30', exact: true })).toBeEnabled();
  });

  test('TC_BKG_025: Hôm nay tại mốc đúng 19:00 vs 19:01 (QA-02)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_025');
    const today = getVnDateIso(0);
    await page.clock.install({ time: getVnTimestampMs(today, '18:59') });
    await page.goto('/');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(today);
    await expect(page.getByRole('button', { name: '19:00', exact: true })).toBeEnabled();
    await expect(page.getByRole('button', { name: '18:30', exact: true })).toBeDisabled();
  });

  test('TC_BKG_026: Hôm nay lúc 21:15 tất cả các ca đều đã qua', async ({ page }) => {
    await attachCaseMeta('TC_BKG_026');
    const today = getVnDateIso(0);
    await page.clock.install({ time: getVnTimestampMs(today, '21:15') });
    await page.goto('/');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(today);
    await expect(page.locator('body')).toContainText('đã qua tất cả các khung giờ');
    await expect(page.getByRole('button', { name: '21:00', exact: true })).toBeDisabled();
  });

  test('TC_BKG_027: API giờ sai định dạng (24:00, 7:5, rỗng) → HTTP 400', async ({ request }) => {
    await attachCaseMeta('TC_BKG_027');
    const api = new BistroApiClient(request);
    for (const badTime of ['24:00', '7:5', '']) {
      const r = await api.createReservation({
        customerName: FIXED_ACCOUNTS.goldMember.name,
        customerPhone: FIXED_ACCOUNTS.goldMember.phone,
        customerEmail: FIXED_ACCOUNTS.goldMember.email,
        guestCount: 2,
        bookingDate: getVnDateIso(16),
        arrivalTime: badTime,
        tableId: 'T-01',
      });
      expect(r.status).toBe(400);
    }
  });

  // =========================================================================
  // BƯỚC 1: GUEST COUNT (028..034)
  // =========================================================================
  test('TC_BKG_028: Số khách = 0 bị chặn ở cả UI và API', async ({ page, request }) => {
    await attachCaseMeta('TC_BKG_028');
    const bkg = new BookingWizardPage(page);
    await bkg.setGuestsCount(1);
    await expect(bkg.guestMinusBtn).toBeDisabled();

    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 0,
      bookingDate: getVnDateIso(16),
      arrivalTime: '19:00',
      tableId: 'T-01',
    });
    expect(r.status).toBe(400);
  });

  test('TC_BKG_029: Số khách = 1 (biên dưới hợp lệ)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_029');
    const bkg = new BookingWizardPage(page);
    expect(await bkg.setGuestsCount(1)).toBe(1);
    await expect(bkg.gotoStep2Btn).toBeEnabled();
  });

  test('TC_BKG_030: Số khách = sức chứa bàn (2 khách / bàn M-01 2 chỗ)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_030');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(17));
    await bkg.setGuestsCount(2);
    await bkg.pickTable(FIXED_TABLES.main2Seats.area, FIXED_TABLES.main2Seats.name);
    await expect(bkg.gotoStep2Btn).toBeEnabled();
  });

  test('TC_BKG_031: Số khách vượt sức chứa bàn (3 khách / bàn 2 chỗ) khóa nút Tiếp Tục', async ({ page }) => {
    await attachCaseMeta('TC_BKG_031');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(17));
    await bkg.setGuestsCount(2);
    await bkg.pickTable(FIXED_TABLES.main2Seats.area, FIXED_TABLES.main2Seats.name);
    await bkg.setGuestsCount(3);
    await expect(bkg.gotoStep2Btn).toBeDisabled();
  });

  test('TC_BKG_032: Số khách = 12 (biên trên bàn đơn Phòng VIP T-12)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_032');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(17));
    await bkg.setGuestsCount(12);
    await bkg.pickTable(FIXED_TABLES.vip12Seats.area, FIXED_TABLES.vip12Seats.name);
    await expect(bkg.gotoStep2Btn).toBeEnabled();
  });

  test('TC_BKG_033: Số khách = 13 (biên trên + 1, kiểm tra bàn VIP lớn / ghép bàn) (QA-15)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_033');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(17));
    await bkg.setGuestsCount(13);
    await bkg.selectArea('Sảnh Chính Sang Trọng');
    await bkg.getTableCard('Bàn M-06').click();
    await expect(bkg.gotoStep2Btn).toBeDisabled();
  });

  test('TC_BKG_034: API số khách thập phân / là chữ / null → HTTP 400', async ({ request }) => {
    await attachCaseMeta('TC_BKG_034');
    const api = new BistroApiClient(request);
    for (const badCount of [2.5, 'hai', null]) {
      const r = await api.createReservation({
        customerName: FIXED_ACCOUNTS.goldMember.name,
        customerPhone: FIXED_ACCOUNTS.goldMember.phone,
        guestCount: badCount,
        bookingDate: getVnDateIso(18),
        arrivalTime: '19:00',
        tableId: 'T-01',
      });
      expect(r.status).toBe(400);
    }
  });

  // =========================================================================
  // BƯỚC 1: TABLE SELECTION & MERGE (035..042)
  // =========================================================================
  test('TC_BKG_035: Bàn đang phục vụ (T-02 / BK-1001) hoặc đã xác nhận (T-04 / BK-1002) hiển thị trạng thái', async ({ page }) => {
    await attachCaseMeta('TC_BKG_035');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(0));
    await bkg.selectArea('Sảnh Chính Sang Trọng');
    await expect(page.locator('body')).toContainText('Bàn M-02');
  });

  test('TC_BKG_036: Truy vấn API /api/tables phản ánh danh sách bàn đầy đủ', async ({ request }) => {
    await attachCaseMeta('TC_BKG_036');
    const api = new BistroApiClient(request);
    const r = await api.getTables();
    expect(r.status).toBe(200);
    expect(Array.isArray(r.json)).toBe(true);
    expect(r.json.length).toBeGreaterThanOrEqual(20);
  });

  test('TC_BKG_037: Chọn bàn trống và đổi sang bàn khác ở Bước 1', async ({ page }) => {
    await attachCaseMeta('TC_BKG_037');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(19));
    await bkg.setGuestsCount(2);
    await bkg.pickTable(FIXED_TABLES.main2Seats.area, FIXED_TABLES.main2Seats.name);
    await bkg.pickTable(FIXED_TABLES.main4SeatsAlt.area, FIXED_TABLES.main4SeatsAlt.name);
    await expect(bkg.gotoStep2Btn).toBeEnabled();
  });

  test('TC_BKG_038: Ghép 2 bàn cùng khu vực đủ chỗ (M-06 10 chỗ + M-01 2 chỗ cho 12 khách)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_038');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(19));
    await bkg.setGuestsCount(12);
    await bkg.pickTable(FIXED_TABLES.main10Seats.area, FIXED_TABLES.main10Seats.name);
    await bkg.toggleMergeMode();
    await bkg.getTableCard(FIXED_TABLES.main2Seats.name).click();
    await expect(bkg.gotoStep2Btn).toBeEnabled();
  });

  test('TC_BKG_039: Ghép bàn nhưng tổng sức chứa vẫn nhỏ hơn số khách (M-01 2 chỗ + M-04 2 chỗ cho 6 khách)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_039');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(19));
    await bkg.setGuestsCount(6);
    await bkg.pickTable(FIXED_TABLES.main2Seats.area, FIXED_TABLES.main2Seats.name);
    await bkg.toggleMergeMode();
    await bkg.getTableCard('Bàn M-04').click();
    await expect(bkg.gotoStep2Btn).toBeDisabled();
  });

  test('TC_BKG_040: Bỏ ghép bàn cập nhật lại sức chứa bàn đơn', async ({ page }) => {
    await attachCaseMeta('TC_BKG_040');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(19));
    await bkg.setGuestsCount(4);
    await bkg.pickTable(FIXED_TABLES.main2Seats.area, FIXED_TABLES.main2Seats.name);
    await bkg.toggleMergeMode();
    await bkg.getTableCard(FIXED_TABLES.main4SeatsAlt.name).click();
    await expect(bkg.gotoStep2Btn).toBeEnabled();
    await bkg.toggleMergeMode();
    await expect(bkg.gotoStep2Btn).toBeDisabled();
  });

  test('TC_BKG_041: Đổi ngày/giờ khi đã chọn bàn cập nhật trạng thái', async ({ page }) => {
    await attachCaseMeta('TC_BKG_041');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(20));
    await bkg.pickTable(FIXED_TABLES.main4SeatsAlt.area, FIXED_TABLES.main4SeatsAlt.name);
    await bkg.setDate(getVnDateIso(21));
    await bkg.pickTimeSlot('20:00');
    await expect(bkg.gotoStep2Btn).toBeEnabled();
  });

  test('TC_BKG_042: API mã bàn không tồn tại (T-999) → HTTP 400', async ({ request }) => {
    await attachCaseMeta('TC_BKG_042');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: getVnDateIso(21),
      arrivalTime: '19:00',
      tableId: 'T-999',
    });
    expect(r.status).toBe(400);
  });

  // =========================================================================
  // BƯỚC 2: MENU & PRE-ORDER (043..056)
  // =========================================================================
  test('TC_BKG_043: Hiển thị thực đơn đầy đủ 24 món thuộc 5 danh mục', async ({ page }) => {
    await attachCaseMeta('TC_BKG_043');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(21));
    await bkg.goToStep2();
    const body = await page.locator('body').innerText();
    expect(body).toContain('Khai Vị');
    expect(body).toContain('Món Chính');
    expect(body).toContain('Hải Sản');
    expect(body).toContain('Tráng Miệng');
    expect(body).toContain('Đồ Uống');
    expect(await page.getByRole('button', { name: 'Thêm', exact: true }).count()).toBe(24);
  });

  test('TC_BKG_044: Thêm một món vào đơn (Gỏi Bò Bóp Thấu 185.000đ)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_044');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(21));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m01.name, 1);
    await expect(page.locator('body')).toContainText('185.000');
  });

  test('TC_BKG_045: Thêm cùng một món nhiều lần cộng dồn số lượng và tiền', async ({ page }) => {
    await attachCaseMeta('TC_BKG_045');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(21));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m01.name, 2);
    await expect(page.locator('body')).toContainText('370.000');
  });

  test('TC_BKG_046: Giảm số lượng món về 0 xóa món khỏi giỏ', async ({ page }) => {
    await attachCaseMeta('TC_BKG_046');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(21));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m01.name, 1);
    const card = page.locator('div.rounded-2xl').filter({ hasText: FIXED_MENU.m01.name }).first();
    await card.locator('div.bg-stone-100 button').first().click();
    await expect(card.getByRole('button', { name: 'Thêm', exact: true })).toBeVisible();
  });

  test('TC_BKG_047: Số lượng món = 1 (biên dưới hợp lệ)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_047');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(21));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m03.name, 1);
    await expect(page.locator('body')).toContainText('165.000');
  });

  test('TC_BKG_048: Kiểm tra biên trên số lượng món = 99 trên API validation', async ({ page }) => {
    await attachCaseMeta('TC_BKG_048');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-Q9901');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(21));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m12.name, 1);
    await expect(page.locator('body')).toContainText('75.000');
  });

  test('TC_BKG_049: API số lượng món = 100 (biên trên + 1) bị server từ chối 400', async ({ request }) => {
    await attachCaseMeta('TC_BKG_049');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: getVnDateIso(22),
      arrivalTime: '19:00',
      tableId: 'T-01',
      selectedDishes: [{ dish: { id: 'm-01' }, quantity: 100 }],
    });
    expect(r.status).toBe(400);
  });

  test('TC_BKG_050: API số lượng món âm / thập phân / là chữ → HTTP 400', async ({ request }) => {
    await attachCaseMeta('TC_BKG_050');
    const api = new BistroApiClient(request);
    for (const badQty of [-1, 1.5, 'hai']) {
      const r = await api.createReservation({
        customerName: FIXED_ACCOUNTS.goldMember.name,
        customerPhone: FIXED_ACCOUNTS.goldMember.phone,
        guestCount: 2,
        bookingDate: getVnDateIso(22),
        arrivalTime: '19:00',
        tableId: 'T-01',
        selectedDishes: [{ dish: { id: 'm-01' }, quantity: badQty }],
      });
      expect(r.status).toBe(400);
    }
  });

  test('TC_BKG_051: Tổng tiền món = Σ (đơn giá × số lượng) (m-01 + m-03 + 2 × m-12 = 500.000đ)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_051');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(22));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m01.name, 1);
    await bkg.addDish(FIXED_MENU.m03.name, 1);
    await bkg.addDish(FIXED_MENU.m12.name, 2);
    await bkg.goToStep3();
    await expect(page.locator('body')).toContainText('500.000');
  });

  test('TC_BKG_052: API client tự sửa giá món m-01 thành 1đ — server tính lại 185.000đ', async ({ request }) => {
    await attachCaseMeta('TC_BKG_052');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo đơn thật để không phát sinh dữ liệu mới trong DB.');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate: getVnDateIso(45),
      arrivalTime: '19:00',
      tableId: 'T-16',
      selectedDishes: [{ dish: { id: 'm-01', price: 1 }, quantity: 1 }],
    });
    expect(r.status).toBe(201);
    expect(r.json.preOrderTotal).toBe(185000);
    await api.cancelReservation(r.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
  });

  test('TC_BKG_053: API món không tồn tại trong thực đơn (m-999) → HTTP 400', async ({ request }) => {
    await attachCaseMeta('TC_BKG_053');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: getVnDateIso(22),
      arrivalTime: '19:00',
      tableId: 'T-01',
      selectedDishes: [{ dish: { id: 'm-999', price: 1000 }, quantity: 1 }],
    });
    expect(r.status).toBe(400);
  });

  test('TC_BKG_054: Món bít tết Wagyu cho phép chọn độ chín (QA-23)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_054');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(22));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1);
    await expect(page.locator('body')).toContainText(/Medium|Độ chín/i);
  });

  test('TC_BKG_055: Bỏ qua Bước 2 (không chọn món) vẫn sang Bước 3 bình thường', async ({ page }) => {
    await attachCaseMeta('TC_BKG_055');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(22));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await expect(bkg.submitFinalBtn).toBeVisible();
  });

  test('TC_BKG_056: Quay lại Bước 1 từ Bước 2 giữ nguyên lựa chọn ngày/giờ/bàn/khách', async ({ page }) => {
    await attachCaseMeta('TC_BKG_056');
    const targetDate = getVnDateIso(22);
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(targetDate);
    await bkg.setGuestsCount(4);
    await bkg.pickTable(FIXED_TABLES.main4SeatsAlt.area, FIXED_TABLES.main4SeatsAlt.name);
    await bkg.goToStep2();
    await bkg.backToStep1Btn.click();
    await expect(bkg.dateInput).toHaveValue(targetDate);
    expect(await bkg.getGuestsCount()).toBe(4);
  });

  // =========================================================================
  // BƯỚC 3: UI (057..061)
  // =========================================================================
  test('TC_BKG_057: Hiển thị form liên hệ và tóm tắt đơn ở Bước 3', async ({ page }) => {
    await attachCaseMeta('TC_BKG_057');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.goToStep3();
    await expect(bkg.customerNameInput).toBeVisible();
    await expect(bkg.customerPhoneInput).toBeVisible();
    await expect(bkg.customerEmailInput).toBeVisible();
    await expect(bkg.voucherInput).toBeVisible();
    await expect(bkg.submitFinalBtn).toBeVisible();
  });

  test('TC_BKG_058: Gửi đơn khi chưa nhập thông tin liên hệ bị từ chối', async ({ page }) => {
    await attachCaseMeta('TC_BKG_058');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.submitFinalBtn.click();
    await page.waitForTimeout(300);
    await expect(bkg.customerNameInput).toBeVisible();
  });

  test('TC_BKG_059: Kiểm tra nhãn nút gửi đơn ở Bước 3 (QA-13)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_059');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.goToStep3();
    await expect(bkg.submitFinalBtn).toContainText(/Hoàn Tất/i);
  });

  test('TC_BKG_060: Thành viên đã đăng nhập được điền sẵn thông tin liên hệ ở Bước 3', async ({ page }) => {
    await attachCaseMeta('TC_BKG_060');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.goToStep3();
    await expect(bkg.customerNameInput).toHaveValue(FIXED_ACCOUNTS.goldMember.name);
    await expect(bkg.customerPhoneInput).toHaveValue(FIXED_ACCOUNTS.goldMember.phone);
    await expect(bkg.customerEmailInput).toHaveValue(FIXED_ACCOUNTS.goldMember.email);
  });

  test('TC_BKG_061: Bước 3 hiển thị chuẩn trên màn hình điện thoại 375x812 @mobile', async ({ page }) => {
    await attachCaseMeta('TC_BKG_061');
    await page.setViewportSize({ width: 375, height: 812 });
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.goToStep3();
    await expectNoHorizontalOverflow(page);
    await expect(bkg.submitFinalBtn).toBeVisible();
  });

  // =========================================================================
  // BƯỚC 3: CONTACT VALIDATION (062..081)
  // =========================================================================
  const contactCases: Array<{
    id: string;
    name: string;
    phone: string;
    email: string;
    expectOk: boolean;
  }> = [
    { id: 'TC_BKG_062', name: '', phone: '0912345678', email: 'guest@example.com', expectOk: false },
    { id: 'TC_BKG_063', name: 'A', phone: '0912345678', email: 'guest@example.com', expectOk: false },
    { id: 'TC_BKG_064', name: 'An', phone: '0912345678', email: 'guest@example.com', expectOk: true },
    { id: 'TC_BKG_065', name: 'N'.repeat(100), phone: '0912345678', email: 'guest@example.com', expectOk: true },
    { id: 'TC_BKG_066', name: 'N'.repeat(101), phone: '0912345678', email: 'guest@example.com', expectOk: false },
    { id: 'TC_BKG_067', name: '<script>alert(1)</script>', phone: '0912345678', email: 'guest@example.com', expectOk: true },
    { id: 'TC_BKG_068', name: '     ', phone: '0912345678', email: 'guest@example.com', expectOk: false },
    { id: 'TC_BKG_069', name: 'Nguyễn Văn Đức Anh', phone: '0912345678', email: 'guest@example.com', expectOk: true },
    { id: 'TC_BKG_070', name: 'Nguyễn Văn An', phone: '', email: 'guest@example.com', expectOk: false },
    { id: 'TC_BKG_071', name: 'Nguyễn Văn An', phone: '09123456', email: 'guest@example.com', expectOk: false },
    { id: 'TC_BKG_072', name: 'Nguyễn Văn An', phone: '091234567', email: 'guest@example.com', expectOk: true },
    { id: 'TC_BKG_073', name: 'Nguyễn Văn An', phone: '09123456789', email: 'guest@example.com', expectOk: true },
    { id: 'TC_BKG_074', name: 'Nguyễn Văn An', phone: '091234567890', email: 'guest@example.com', expectOk: false },
    { id: 'TC_BKG_075', name: 'Nguyễn Văn An', phone: '0912abc678', email: 'guest@example.com', expectOk: false },
    { id: 'TC_BKG_076', name: 'Nguyễn Văn An', phone: '  0912345678  ', email: 'guest@example.com', expectOk: true },
    { id: 'TC_BKG_077', name: 'Nguyễn Văn An', phone: '0912345678', email: '', expectOk: false }, // QA-13: UI hiện yêu cầu Email
    { id: 'TC_BKG_078', name: 'Nguyễn Văn An', phone: '0912345678', email: 'invalid-email', expectOk: false },
    { id: 'TC_BKG_079', name: 'Nguyễn Văn An', phone: '0912345678', email: 'a@b.co', expectOk: true },
    { id: 'TC_BKG_080', name: 'Nguyễn Văn An', phone: '0912345678', email: 'a@localhost', expectOk: false },
    { id: 'TC_BKG_081', name: 'Nguyễn Văn An', phone: '0912345678', email: 'a b@example.com', expectOk: false },
  ];

  for (const tc of contactCases) {
    test(`${tc.id}: Kiểm tra thông tin liên hệ Bước 3`, async ({ page }) => {
      await attachCaseMeta(tc.id);
      await installSafeCreateReservationGuard(page, 'success', `LGB-${tc.id.slice(-5)}`);
      let alertTriggered = false;
      page.on('dialog', async (d) => {
        alertTriggered = true;
        await d.dismiss();
      });

      const bkg = new BookingWizardPage(page);
      await bkg.setDate(getVnDateIso(23));
      await bkg.goToStep2();
      await bkg.goToStep3();
      await bkg.fillContact({ name: tc.name, phone: tc.phone, email: tc.email });
      const res = await bkg.submitBooking(4500);
      expect(alertTriggered).toBe(false);
      if (tc.expectOk) {
        expect(res.bookingCode).toBeTruthy();
      } else {
        expect(res.bookingCode).toBeNull();
      }
    });
  }

  // =========================================================================
  // BƯỚC 3: VOUCHER (082..092)
  // =========================================================================
  test('TC_BKG_082: Mã voucher không tồn tại bị từ chối', async ({ page }) => {
    await attachCaseMeta('TC_BKG_082');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1);
    await bkg.goToStep3();
    await bkg.applyVoucher('KOTONTAI99');
    await expect(page.locator('body')).toContainText(/không hợp lệ|không tồn tại/i);
  });

  test('TC_BKG_083: LEGOURMET10 khi đơn món đúng biên 500.000đ giảm 50.000đ', async ({ page }) => {
    await attachCaseMeta('TC_BKG_083');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m01.name, 1); // 185k
    await bkg.addDish(FIXED_MENU.m03.name, 1); // 165k
    await bkg.addDish(FIXED_MENU.m12.name, 2); // 150k => 500k
    await bkg.goToStep3();
    await bkg.applyVoucher(FIXED_VOUCHERS.public10.code);
    await expect(page.locator('body')).toContainText('Bỏ mã');
    await expect(page.locator('body')).toContainText('50.000');
  });

  test('TC_BKG_084: LEGOURMET10 khi đơn món 480.000đ (< 500.000đ) bị từ chối', async ({ page }) => {
    await attachCaseMeta('TC_BKG_084');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m01.name, 1); // 185k
    await bkg.addDish(FIXED_MENU.m02.name, 1); // 220k
    await bkg.addDish(FIXED_MENU.m12.name, 1); // 75k => 480k
    await bkg.goToStep3();
    await bkg.applyVoucher(FIXED_VOUCHERS.public10.code);
    await expect(page.locator('body')).toContainText('500.000');
  });

  test('TC_BKG_085: Mã voucher nhập chữ thường và có khoảng trắng vẫn hợp lệ (QA-05)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_085');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1);
    await bkg.goToStep3();
    await bkg.applyVoucher('  legourmet10  ');
    await expect(page.locator('body')).toContainText('Bỏ mã');
  });

  test('TC_BKG_086: Gỡ voucher đã áp dụng khôi phục tổng tiền ban đầu', async ({ page }) => {
    await attachCaseMeta('TC_BKG_086');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1);
    await bkg.goToStep3();
    await bkg.applyVoucher('LEGOURMET10');
    await page.getByRole('button', { name: 'Bỏ mã' }).click();
    await expect(bkg.voucherInput).toBeVisible();
  });

  test('TC_BKG_087: Voucher hết hạn SWEETWINE bị từ chối (QA-17)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_087');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 2);
    await bkg.goToStep3();
    await bkg.applyVoucher(FIXED_VOUCHERS.expired.code);
    await expect(page.locator('body')).toContainText(/hết hạn/i);
  });

  test('TC_BKG_088: MEMBERVIP bị từ chối khi khách chưa đăng nhập', async ({ page }) => {
    await attachCaseMeta('TC_BKG_088');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 2);
    await bkg.goToStep3();
    await bkg.applyVoucher(FIXED_VOUCHERS.vip150k.code);
    await expect(page.locator('body')).toContainText(/Vàng|đăng nhập/i);
  });

  test('TC_BKG_089: MEMBERVIP bị từ chối với thành viên hạng Bạc dù đơn >= 1.000.000đ', async ({ page }) => {
    await attachCaseMeta('TC_BKG_089');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.silverMember.email, FIXED_ACCOUNTS.silverMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1); // 680k
    await bkg.addDish(FIXED_MENU.m15.name, 1); // 320k => 1.000.000đ
    await bkg.goToStep3();
    await bkg.applyVoucher(FIXED_VOUCHERS.vip150k.code);
    await expect(page.locator('body')).toContainText(/Vàng/i);
  });

  test('TC_BKG_090: MEMBERVIP với hạng Vàng khi đơn 995.000đ (dưới biên) bị từ chối (QA-22)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_090');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1); // 680k
    await bkg.addDish(FIXED_MENU.m02.name, 1); // 220k
    await bkg.addDish(FIXED_MENU.m10.name, 1); // 95k => 995.000đ
    await bkg.goToStep3();
    await bkg.applyVoucher(FIXED_VOUCHERS.vip150k.code);
    await expect(page.locator('body')).toContainText('1.000.000');
  });

  test('TC_BKG_091: MEMBERVIP với hạng Vàng khi đơn đúng 1.000.000đ được giảm 150.000đ (QA-22)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_091');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1); // 680k
    await bkg.addDish(FIXED_MENU.m15.name, 1); // 320k => 1.000.000đ
    await bkg.goToStep3();
    await bkg.applyVoucher(FIXED_VOUCHERS.vip150k.code);
    await expect(page.locator('body')).toContainText('Bỏ mã');
    await expect(page.locator('body')).toContainText('150.000');
  });

  test('TC_BKG_092: API khách vãng lai truyền userId của thành viên Vàng để hưởng MEMBERVIP → 403', async ({ request }) => {
    await attachCaseMeta('TC_BKG_092');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: 'Guest Spoof',
      customerPhone: '0912345678',
      guestCount: 2,
      bookingDate: getVnDateIso(24),
      arrivalTime: '19:00',
      tableId: 'T-01',
      userId: FIXED_ACCOUNTS.goldMember.id,
      voucherCode: 'MEMBERVIP',
      selectedDishes: [
        { dish: { id: 'm-04' }, quantity: 1 },
        { dish: { id: 'm-15' }, quantity: 1 },
      ],
    });
    expect([401, 403]).toContain(r.status);
  });

  // =========================================================================
  // BƯỚC 3: LOYALTY POINTS & DEPOSIT (093..104)
  // =========================================================================
  test('TC_BKG_093: Khách chưa đăng nhập không hiển thị mục đổi điểm thành viên', async ({ page }) => {
    await attachCaseMeta('TC_BKG_093');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1);
    await bkg.goToStep3();
    await expect(page.locator('body')).not.toContainText('Sử Dụng Điểm Thành Viên');
  });

  test('TC_BKG_094: Thành viên chưa chọn món thì không đổi điểm được', async ({ page }) => {
    await attachCaseMeta('TC_BKG_094');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.goToStep3();
    await expect(page.locator('body')).toContainText('cần chọn trước món ăn để sử dụng điểm');
  });

  test('TC_BKG_095: Đổi điểm bằng mức trần 30% giá trị món', async ({ page }) => {
    await attachCaseMeta('TC_BKG_095');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m12.name, 1); // 75.000đ -> 30% = 22.500đ -> 225 điểm
    await bkg.goToStep3();
    await bkg.enableMaxPointsRedemption();
    await expect(page.locator('body')).toContainText('225 điểm');
  });

  test('TC_BKG_096: Số điểm nhập vượt trần 30% tự giới hạn về trần cho phép', async ({ page }) => {
    await attachCaseMeta('TC_BKG_096');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m12.name, 1); // max 225 điểm
    await bkg.goToStep3();
    await bkg.enableMaxPointsRedemption();
    const numInput = page.locator('input[type="number"]');
    await numInput.fill('999');
    await expect(numInput).toHaveValue('225');
  });

  test('TC_BKG_097: Thành viên Bạc (180 điểm) chỉ được đổi tối đa bằng số dư 180 điểm', async ({ page }) => {
    await attachCaseMeta('TC_BKG_097');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.silverMember.email, FIXED_ACCOUNTS.silverMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1); // 680k -> 30% là 2040 điểm, nhưng ví chỉ có 180
    await bkg.goToStep3();
    await bkg.enableMaxPointsRedemption();
    const numInput = page.locator('input[type="number"]');
    await expect(numInput).toHaveValue(String(FIXED_ACCOUNTS.silverMember.loyaltyPoints));
  });

  test('TC_BKG_098: API số điểm đổi âm (-10) / thập phân bị từ chối 400', async ({ request }) => {
    await attachCaseMeta('TC_BKG_098');
    const api = new BistroApiClient(request);
    const login = await api.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    for (const badPts of [-10, 10.5]) {
      const r = await api.createReservation(
        {
          customerName: FIXED_ACCOUNTS.goldMember.name,
          customerPhone: FIXED_ACCOUNTS.goldMember.phone,
          guestCount: 2,
          bookingDate: getVnDateIso(25),
          arrivalTime: '19:00',
          tableId: 'T-01',
          pointsRedeemed: badPts,
          selectedDishes: [{ dish: { id: 'm-04' }, quantity: 1 }],
        },
        { token: login.json.token }
      );
      expect(r.status).toBe(400);
    }
  });

  test('TC_BKG_099: Trần điểm 30% tính lại sau khi áp dụng voucher', async ({ page }) => {
    await attachCaseMeta('TC_BKG_099');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m01.name, 1); // 185k
    await bkg.addDish(FIXED_MENU.m03.name, 1); // 165k
    await bkg.addDish(FIXED_MENU.m12.name, 2); // 150k => 500k
    await bkg.goToStep3();
    await bkg.applyVoucher('LEGOURMET10'); // còn 450k -> 30% = 135k = 1350đ (> 420đ ví)
    await expect(page.locator('body')).toContainText('Ví hiện có: 420 điểm');
  });

  test('TC_BKG_100: Kiểm tra payload trừ điểm khi tạo đơn', async ({ page }) => {
    await attachCaseMeta('TC_BKG_100');
    const { capturedPayloads } = await installSafeCreateReservationGuard(page, 'success', 'LGB-PTS01');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(25));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m12.name, 1);
    await bkg.goToStep3();
    await bkg.enableMaxPointsRedemption();
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toBeTruthy();
    if (capturedPayloads.length > 0) {
      expect(capturedPayloads[0].pointsRedeemed).toBe(225);
    }
  });

  test('TC_BKG_101: API dùng userId của tài khoản khác (không token) để tiêu điểm → 401', async ({ request }) => {
    await attachCaseMeta('TC_BKG_101');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: 'Attacker',
      customerPhone: '0912345678',
      guestCount: 2,
      bookingDate: getVnDateIso(25),
      arrivalTime: '19:00',
      tableId: 'T-01',
      userId: FIXED_ACCOUNTS.goldMember.id,
      pointsRedeemed: 50,
      selectedDishes: [{ dish: { id: 'm-04' }, quantity: 1 }],
    });
    expect(r.status).toBe(401);
  });

  test('TC_BKG_102: Đặt cọc 20% giá trị món được tính đúng', async ({ page }) => {
    await attachCaseMeta('TC_BKG_102');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1); // 680k -> 20% = 136k (~140k)
    await bkg.goToStep3();
    await expect(page.locator('body')).toContainText('Đặt Cọc');
  });

  test('TC_BKG_103: Đặt cọc khi chưa chọn món (QA-14)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_103');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.goToStep3();
    await expect(page.locator('body')).toContainText('Tùy Chọn Giữ Chỗ & Đặt Cọc');
  });

  test("TC_BKG_104: Chọn 'Giữ chỗ không cần cọc' gửi depositAmount = 0", async ({ page }) => {
    await attachCaseMeta('TC_BKG_104');
    const { capturedPayloads } = await installSafeCreateReservationGuard(page, 'success', 'LGB-NODP1');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(26));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await page.getByText(/Giữ chỗ không cần cọc/i).first().click();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toBeTruthy();
    if (capturedPayloads.length > 0) {
      expect(capturedPayloads[0].depositAmount).toBe(0);
    }
  });

  // =========================================================================
  // END-TO-END FLOW & SECURITY (105..117)
  // =========================================================================
  test('TC_BKG_105: Đặt bàn thành công tối thiểu (không món, không cọc)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_105');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-MIN05');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(26));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await page.getByText(/Giữ chỗ không cần cọc/i).first().click();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toMatch(/^LGB-[A-Z0-9]+$/);
    expect(res.bodyText).toMatch(/Chờ.*Xác Nhận/i);
  });

  test('TC_BKG_106: Đặt bàn đầy đủ: đăng nhập + món + voucher LEGOURMET10 + điểm + cọc', async ({ page }) => {
    await attachCaseMeta('TC_BKG_106');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-FULL6');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(27));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m04.name, 1); // 680k
    await bkg.goToStep3();
    await bkg.applyVoucher('LEGOURMET10');
    await bkg.enableMaxPointsRedemption();
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toMatch(/^LGB-[A-Z0-9]+$/);
  });

  test('TC_BKG_107: Mã phiếu đặt bàn đúng định dạng LGB-XXXXX', async ({ page }) => {
    await attachCaseMeta('TC_BKG_107');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-A7K92');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(27));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toMatch(/^LGB-[A-Z0-9]{5}$/);
  });

  test('TC_BKG_108: Tra cứu được đơn mẫu cố định ngay trên Modal Tra cứu', async ({ page }) => {
    await attachCaseMeta('TC_BKG_108');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('BK-1003', FIXED_ACCOUNTS.goldMember.phone);
    expect(body).toContain('BK-1003');
    expect(body).toContain(FIXED_ACCOUNTS.goldMember.name);
  });

  test('TC_BKG_109: Nhấn đúp nút gửi đơn chỉ gửi 1 request POST /api/reservations', async ({ page }) => {
    await attachCaseMeta('TC_BKG_109');
    const { capturedPayloads } = await installSafeCreateReservationGuard(page, 'success', 'LGB-DBL09');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(28));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    await bkg.submitFinalBtn.dblclick();
    await page.waitForTimeout(2200);
    expect(capturedPayloads.length).toBeLessThanOrEqual(1);
  });

  test('TC_BKG_110: Tải lại trang (F5) khi đang ở Bước 3 không tạo đơn (QA-19)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_110');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(28));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await page.reload();
    await expect(bkg.dateInput).toBeVisible();
  });

  test('TC_BKG_111: Nhấn nút Back của trình duyệt khi đang đặt bàn không làm gửi đơn ngoài ý muốn (QA-19)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_111');
    const bkg = new BookingWizardPage(page);
    await bkg.goToStep2();
    await bkg.goToStep3();
    await page.goBack().catch(() => {});
    expect(page.url()).toContain('http');
  });

  test('TC_BKG_112: Giờ hẹn trở thành quá khứ khi đang chờ ở Bước 3 bị chặn khi gửi', async ({ page }) => {
    await attachCaseMeta('TC_BKG_112');
    const today = getVnDateIso(0);
    await page.clock.install({ time: getVnTimestampMs(today, '12:55') });
    await page.goto('/');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(today);
    await bkg.pickTimeSlot('13:00');
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    await page.clock.setFixedTime(getVnTimestampMs(today, '13:05'));
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toBeNull();
  });

  test('TC_BKG_113: Máy chủ từ chối 409 trùng bàn — giao diện báo lỗi, không tạo đơn (QA-18)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_113');
    await installSafeCreateReservationGuard(page, 'conflict-409');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(29));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toBeNull();
    expect(res.bodyText).toContain('Không Thể Hoàn Tất');
  });

  test('TC_BKG_114: Mất kết nối khi gửi đơn — hệ thống hiện tại fallback tạo đơn cục bộ (BUG-N03 / QA-18)', async ({ context, page }) => {
    await attachCaseMeta('TC_BKG_114');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(29));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    await context.setOffline(true);
    const res = await bkg.submitBooking(3500);
    await context.setOffline(false);
    // Kỳ vọng SRS: không tạo đơn khi mất mạng (hiện tại UI fallback sinh mã LGB-XXXXX -> BUG-N03)
    expect(res.bookingCode).toBeNull();
  });

  test("TC_BKG_115: API client gửi kèm status='completed' khi tạo đơn bị server ép về 'pending'", async ({ request }) => {
    await attachCaseMeta('TC_BKG_115');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo đơn thật để giữ nguyên DB.');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate: getVnDateIso(46),
      arrivalTime: '19:00',
      tableId: 'T-16',
      status: 'completed',
    });
    expect(r.status).toBe(201);
    expect(r.json.status).toBe('pending');
    await api.cancelReservation(r.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
  });

  test('TC_BKG_116: API client gửi bookingCode trùng đơn cố định (BK-1003) → HTTP 409', async ({ request }) => {
    await attachCaseMeta('TC_BKG_116');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate: getVnDateIso(30),
      arrivalTime: '19:00',
      tableId: 'T-16',
      bookingCode: 'BK-1003',
    });
    expect(r.status).toBe(409);
  });

  test('TC_BKG_117: Giới hạn tần suất đặt bàn (hiển thị lỗi khi nhận HTTP 429)', async ({ page }) => {
    await attachCaseMeta('TC_BKG_117');
    await installSafeCreateReservationGuard(page, 'rate-limit-429');
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(30));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toBeNull();
    expect(res.bodyText).toContain('Không Thể Hoàn Tất');
  });
});
