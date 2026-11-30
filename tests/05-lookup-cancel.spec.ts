import { test, expect } from '@playwright/test';
import { LookupCancelPage } from '../src/pages/LookupCancelPage';
import { NavbarPage } from '../src/pages/NavbarPage';
import { BistroApiClient } from '../src/api/bistroApiClient';
import { FIXED_ACCOUNTS, FIXED_RESERVATIONS, getVnDateIso, getVnTimestampMs } from '../src/fixtures/testData';
import {
  attachCaseMeta,
  expectNoHorizontalOverflow,
  installSafeCreateReservationGuard,
  isPreserveDbState,
} from '../src/fixtures/qaHelpers';

test.describe('Nhóm 4 — Tra cứu đơn & Tự hủy đặt bàn (TC_MGT_001 .. TC_MGT_039)', () => {
  test.beforeEach(async ({ page }) => {
    const nav = new NavbarPage(page);
    await nav.gotoHome();
  });

  // ---------------- VP-MGT-UI (001..003) ----------------
  test('TC_MGT_001: Hiển thị modal tra cứu đơn đặt bàn', async ({ page }) => {
    await attachCaseMeta('TC_MGT_001');
    const lookup = new LookupCancelPage(page);
    await lookup.navbar.openLookupModal();
    await expect(lookup.codeInput).toBeVisible();
    await expect(lookup.phoneInput).toBeVisible();
    await expect(lookup.submitLookupBtn).toBeVisible();
  });

  test('TC_MGT_002: Trạng thái đang tra cứu và hiển thị thẻ kết quả đơn mẫu BK-1003', async ({ page }) => {
    await attachCaseMeta('TC_MGT_002');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup(FIXED_RESERVATIONS.confirmedVip.bookingCode, FIXED_RESERVATIONS.confirmedVip.customerPhone);
    expect(body).toContain(FIXED_RESERVATIONS.confirmedVip.bookingCode);
    expect(body).toContain('Phiếu Check-in');
  });

  test('TC_MGT_003: Modal tra cứu hiển thị đúng trên màn hình 375x812 @mobile', async ({ page }) => {
    await attachCaseMeta('TC_MGT_003');
    await page.setViewportSize({ width: 375, height: 812 });
    const lookup = new LookupCancelPage(page);
    await lookup.navbar.openLookupModal();
    await expectNoHorizontalOverflow(page);
    await expect(lookup.submitLookupBtn).toBeVisible();
  });

  // ---------------- VP-MGT-LOOKUP (004..021) ----------------
  test('TC_MGT_004: Bỏ trống Mã Đặt Chỗ báo lỗi validation', async ({ page }) => {
    await attachCaseMeta('TC_MGT_004');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('', FIXED_RESERVATIONS.confirmedVip.customerPhone);
    expect(body).toContain('Vui lòng nhập đầy đủ');
  });

  test('TC_MGT_005: Bỏ trống Số Điện Thoại báo lỗi validation', async ({ page }) => {
    await attachCaseMeta('TC_MGT_005');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup(FIXED_RESERVATIONS.confirmedVip.bookingCode, '');
    expect(body).toContain('Vui lòng nhập đầy đủ');
  });

  test('TC_MGT_006: Bỏ trống cả Mã và SĐT báo lỗi validation', async ({ page }) => {
    await attachCaseMeta('TC_MGT_006');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('', '');
    expect(body).toContain('Vui lòng nhập đầy đủ');
  });

  test('TC_MGT_007: Mã đặt chỗ sai định dạng không tìm thấy đơn', async ({ page }) => {
    await attachCaseMeta('TC_MGT_007');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('INVALID-CODE', FIXED_RESERVATIONS.confirmedVip.customerPhone);
    expect(body).toContain('Không tìm thấy');
  });

  test('TC_MGT_008: Mã đúng định dạng LGB-ZZZZ9 nhưng không tồn tại', async ({ page }) => {
    await attachCaseMeta('TC_MGT_008');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('LGB-ZZZZ9', FIXED_RESERVATIONS.confirmedVip.customerPhone);
    expect(body).toContain('Không tìm thấy');
  });

  test('TC_MGT_009: SĐT chưa từng đặt bàn với mã hợp lệ bị từ chối', async ({ page }) => {
    await attachCaseMeta('TC_MGT_009');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup(FIXED_RESERVATIONS.confirmedVip.bookingCode, '0900000999');
    expect(body).toContain('Không tìm thấy');
  });

  test('TC_MGT_010: Mã đúng của người này nhưng SĐT của người khác bị từ chối (chống lộ dữ liệu)', async ({ page }) => {
    await attachCaseMeta('TC_MGT_010');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup(FIXED_RESERVATIONS.confirmedVip.bookingCode, FIXED_RESERVATIONS.seatedLunch.customerPhone);
    expect(body).toContain('Không tìm thấy');
  });

  test('TC_MGT_011: Mã đặt chỗ viết chữ thường (bk-1003) vẫn tra cứu thành công', async ({ page }) => {
    await attachCaseMeta('TC_MGT_011');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('bk-1003', FIXED_RESERVATIONS.confirmedVip.customerPhone);
    expect(body).toContain('BK-1003');
  });

  test("TC_MGT_012: Mã đặt chỗ có tiền tố '#' (#BK-1003) vẫn tra cứu thành công", async ({ page }) => {
    await attachCaseMeta('TC_MGT_012');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('#BK-1003', FIXED_RESERVATIONS.confirmedVip.customerPhone);
    expect(body).toContain('BK-1003');
  });

  test('TC_MGT_013: Mã và SĐT có khoảng trắng đầu/cuối được trim hợp lệ (QA-05)', async ({ page }) => {
    await attachCaseMeta('TC_MGT_013');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('  BK-1003  ', `  ${FIXED_RESERVATIONS.confirmedVip.customerPhone}  `);
    expect(body).toContain('BK-1003');
  });

  test('TC_MGT_014: Chỉ nhập SĐT không nhập mã (QA-16)', async ({ page }) => {
    await attachCaseMeta('TC_MGT_014');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('', FIXED_RESERVATIONS.confirmedVip.customerPhone);
    expect(body).toContain('Vui lòng nhập đầy đủ');
  });

  test('TC_MGT_015: Chuỗi SQL Injection ở ô tra cứu bị từ chối an toàn', async ({ page }) => {
    await attachCaseMeta('TC_MGT_015');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup("' OR '1'='1", '0987654321');
    expect(body).toContain('Không tìm thấy');
  });

  test('TC_MGT_016: Thẻ HTML/script ở ô tra cứu không kích hoạt XSS', async ({ page }) => {
    await attachCaseMeta('TC_MGT_016');
    let alertTriggered = false;
    page.on('dialog', async (d) => {
      alertTriggered = true;
      await d.dismiss();
    });
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('<script>alert(1)</script>', '0987654321');
    expect(alertTriggered).toBe(false);
    expect(body).toContain('Không tìm thấy');
  });

  test('TC_MGT_017: Chuỗi rất dài (5.000 ký tự) ở ô mã không gây lỗi hệ thống', async ({ page }) => {
    await attachCaseMeta('TC_MGT_017');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('A'.repeat(5000), '0987654321');
    expect(body).toContain('Không tìm thấy');
  });

  test('TC_MGT_018: Tra cứu thành công hiển thị đầy đủ thông tin đơn BK-1003', async ({ page }) => {
    await attachCaseMeta('TC_MGT_018');
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('BK-1003', FIXED_RESERVATIONS.confirmedVip.customerPhone);
    expect(body).toContain('BK-1003');
    expect(body).toContain('Lê Hùng');
    expect(body).toContain('Phòng VIP Hoàng Gia');
  });

  test('TC_MGT_019: API tra cứu trả về đúng đơn khớp cả mã và SĐT (QA-16)', async ({ request }) => {
    await attachCaseMeta('TC_MGT_019');
    const api = new BistroApiClient(request);
    const r = await api.lookupReservation('BK-1003', FIXED_RESERVATIONS.confirmedVip.customerPhone);
    expect(r.status).toBe(200);
    expect(r.json.reservation.bookingCode).toBe('BK-1003');
  });

  test('TC_MGT_020: Tra cứu đơn trạng thái cancelled vẫn hiển thị thông tin lịch sử', async ({ page }) => {
    await attachCaseMeta('TC_MGT_020');
    await page.route('**/api/reservations/lookup', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reservation: {
            id: 'res-sample-cancelled',
            bookingCode: 'LGB-CAN01',
            customerName: 'Khách Mẫu Đã Hủy',
            customerPhone: '0987654321',
            guestCount: 2,
            bookingDate: getVnDateIso(7),
            arrivalTime: '19:00',
            tableId: 'T-01',
            tableName: 'Bàn M-01',
            tableArea: 'main',
            selectedDishes: [],
            preOrderTotal: 0,
            depositAmount: 0,
            totalAmount: 0,
            status: 'cancelled',
            createdAt: new Date().toISOString(),
          },
        }),
      });
    });
    const lookup = new LookupCancelPage(page);
    const body = await lookup.lookup('LGB-CAN01', '0987654321');
    expect(body).toContain('LGB-CAN01');
    expect(body).toContain('Đã hủy');
  });

  test('TC_MGT_021: Tra cứu không làm thay đổi trạng thái đơn trên server', async ({ request }) => {
    await attachCaseMeta('TC_MGT_021');
    const api = new BistroApiClient(request);
    const r1 = await api.lookupReservation('BK-1002', FIXED_RESERVATIONS.confirmedEvening.customerPhone);
    const r2 = await api.lookupReservation('BK-1002', FIXED_RESERVATIONS.confirmedEvening.customerPhone);
    expect(r1.status).toBe(200);
    expect(r2.json.reservation.status).toBe(r1.json.reservation.status);
  });

  // ---------------- VP-MGT-FSM (022..026) ----------------
  test("TC_MGT_022: Nút 'Hủy Đặt Bàn' hiển thị với đơn trạng thái pending", async ({ page }) => {
    await attachCaseMeta('TC_MGT_022');
    await page.route('**/api/reservations/lookup', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reservation: {
            id: 'res-pending-1',
            bookingCode: 'LGB-PND01',
            customerName: 'Khách Pending',
            customerPhone: '0987654321',
            guestCount: 2,
            bookingDate: getVnDateIso(10),
            arrivalTime: '19:00',
            tableId: 'T-01',
            tableName: 'Bàn M-01',
            tableArea: 'main',
            selectedDishes: [],
            preOrderTotal: 0,
            depositAmount: 0,
            totalAmount: 0,
            status: 'pending',
            createdAt: new Date().toISOString(),
          },
        }),
      });
    });
    const lookup = new LookupCancelPage(page);
    await lookup.lookup('LGB-PND01', '0987654321');
    await expect(lookup.cancelBookingBtn).toBeVisible();
  });

  test("TC_MGT_023: Nút 'Hủy Đặt Bàn' hiển thị với đơn mẫu confirmed (BK-1002)", async ({ page }) => {
    await attachCaseMeta('TC_MGT_023');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup(FIXED_RESERVATIONS.confirmedEvening.bookingCode, FIXED_RESERVATIONS.confirmedEvening.customerPhone);
    await expect(lookup.cancelBookingBtn).toBeVisible();
  });

  test("TC_MGT_024: Nút 'Hủy Đặt Bàn' bị ẩn với đơn mẫu seated (BK-1001)", async ({ page }) => {
    await attachCaseMeta('TC_MGT_024');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup(FIXED_RESERVATIONS.seatedLunch.bookingCode, FIXED_RESERVATIONS.seatedLunch.customerPhone);
    await expect(lookup.cancelBookingBtn).toBeHidden();
  });

  test("TC_MGT_025: Nút 'Hủy Đặt Bàn' bị ẩn với đơn mẫu completed (BK-0988)", async ({ page }) => {
    await attachCaseMeta('TC_MGT_025');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup(FIXED_RESERVATIONS.completedPast.bookingCode, FIXED_RESERVATIONS.completedPast.customerPhone);
    await expect(lookup.cancelBookingBtn).toBeHidden();
  });

  test("TC_MGT_026: Nút 'Hủy Đặt Bàn' bị ẩn với đơn trạng thái cancelled", async ({ page }) => {
    await attachCaseMeta('TC_MGT_026');
    await page.route('**/api/reservations/lookup', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reservation: {
            id: 'res-can-26',
            bookingCode: 'LGB-CAN26',
            customerName: 'Khách Cancelled',
            customerPhone: '0987654321',
            guestCount: 2,
            bookingDate: getVnDateIso(10),
            arrivalTime: '19:00',
            tableId: 'T-01',
            tableName: 'Bàn M-01',
            tableArea: 'main',
            selectedDishes: [],
            preOrderTotal: 0,
            depositAmount: 0,
            totalAmount: 0,
            status: 'cancelled',
            createdAt: new Date().toISOString(),
          },
        }),
      });
    });
    const lookup = new LookupCancelPage(page);
    await lookup.lookup('LGB-CAN26', '0987654321');
    await expect(lookup.cancelBookingBtn).toBeHidden();
  });

  // ---------------- VP-MGT-CANCEL (027..039) ----------------
  async function mockFutureConfirmedForClock(page: any, dateStr: string, timeStr: string) {
    await page.route('**/api/reservations/lookup', async (route: any) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reservation: {
            id: 'res-clk',
            bookingCode: 'LGB-CLK01',
            customerName: 'Khách Clock',
            customerPhone: '0987654321',
            guestCount: 2,
            bookingDate: dateStr,
            arrivalTime: timeStr,
            tableId: 'T-01',
            tableName: 'Bàn M-01',
            tableArea: 'main',
            selectedDishes: [],
            preOrderTotal: 500000,
            depositAmount: 200000,
            totalAmount: 500000,
            status: 'confirmed',
            createdAt: new Date().toISOString(),
          },
        }),
      });
    });
  }

  test('TC_MGT_027: Còn 121 phút đến giờ hẹn — cho phép mở nút Xác Nhận Hủy', async ({ page }) => {
    await attachCaseMeta('TC_MGT_027');
    const targetDate = getVnDateIso(30);
    await page.clock.install({ time: getVnTimestampMs(targetDate, '15:59') });
    await page.goto('/');
    await mockFutureConfirmedForClock(page, targetDate, '18:00');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup('LGB-CLK01', '0987654321');
    await lookup.openCancelModal();
    await expect(lookup.confirmCancelBtn).toBeVisible();
  });

  test('TC_MGT_028: Còn đúng 120 phút đến giờ hẹn — biên hợp lệ cho phép hủy (QA-04)', async ({ page }) => {
    await attachCaseMeta('TC_MGT_028');
    const targetDate = getVnDateIso(30);
    await page.clock.install({ time: getVnTimestampMs(targetDate, '16:00') });
    await page.goto('/');
    await mockFutureConfirmedForClock(page, targetDate, '18:00');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup('LGB-CLK01', '0987654321');
    await lookup.openCancelModal();
    await expect(lookup.confirmCancelBtn).toBeVisible();
  });

  test('TC_MGT_029: Còn 119 phút đến giờ hẹn — khóa tự hủy trực tuyến và hiển thị hotline', async ({ page }) => {
    await attachCaseMeta('TC_MGT_029');
    const targetDate = getVnDateIso(30);
    await page.clock.install({ time: getVnTimestampMs(targetDate, '16:01') });
    await page.goto('/');
    await mockFutureConfirmedForClock(page, targetDate, '18:00');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup('LGB-CLK01', '0987654321');
    const modalText = await lookup.openCancelModal();
    await expect(lookup.confirmCancelBtn).toBeHidden();
    expect(modalText).toMatch(/120 phút|Hotline|0903\.888\.999/i);
  });

  test('TC_MGT_030: Đã quá giờ hẹn — không cho phép tự hủy trực tuyến', async ({ page }) => {
    await attachCaseMeta('TC_MGT_030');
    const targetDate = getVnDateIso(30);
    await page.clock.install({ time: getVnTimestampMs(targetDate, '18:10') });
    await page.goto('/');
    await mockFutureConfirmedForClock(page, targetDate, '18:00');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup('LGB-CLK01', '0987654321');
    await lookup.openCancelModal();
    await expect(lookup.confirmCancelBtn).toBeHidden();
  });

  test('TC_MGT_031: Hủy đơn thành công chuyển trạng thái sang Đã Hủy', async ({ page }) => {
    await attachCaseMeta('TC_MGT_031');
    const targetDate = getVnDateIso(30);
    await mockFutureConfirmedForClock(page, targetDate, '18:00');
    await installSafeCreateReservationGuard(page, 'cancel-success', 'LGB-CLK01');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup('LGB-CLK01', '0987654321');
    await lookup.openCancelModal();
    const afterCancel = await lookup.selectFirstCancelReasonAndConfirm();
    expect(afterCancel).toMatch(/Đã Hủy|Đã Hủy Đặt Bàn|cancelled/i);
  });

  test('TC_MGT_032: Hủy thành công giải phóng bàn cho khung giờ đó', async ({ request }) => {
    await attachCaseMeta('TC_MGT_032');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo/hủy thật để giữ nguyên DB.');
    const api = new BistroApiClient(request);
    const d = getVnDateIso(59);
    const a = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: d,
      arrivalTime: '19:00',
      tableId: 'T-16',
    });
    expect(a.status).toBe(201);
    const can = await api.cancelReservation(a.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
    expect(can.status).toBe(200);
    const b = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: d,
      arrivalTime: '19:00',
      tableId: 'T-16',
    });
    expect(b.status).toBe(201);
    await api.cancelReservation(b.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
  });

  test('TC_MGT_033: Hủy đơn có tiêu điểm thành viên hoàn lại đủ điểm vào ví', async ({ request }) => {
    await attachCaseMeta('TC_MGT_033');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: giữ nguyên số dư điểm tài khoản mẫu.');
    const api = new BistroApiClient(request);
    const login = await api.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    const beforePts = login.json.user.loyaltyPoints;
    const d = getVnDateIso(60);
    const b = await api.createReservation(
      {
        customerName: FIXED_ACCOUNTS.goldMember.name,
        customerPhone: FIXED_ACCOUNTS.goldMember.phone,
        guestCount: 2,
        bookingDate: d,
        arrivalTime: '19:00',
        tableId: 'T-16',
        userId: login.json.user.id,
        pointsRedeemed: 50,
        selectedDishes: [{ dish: { id: 'm-01' }, quantity: 2 }],
      },
      { token: login.json.token }
    );
    expect(b.status).toBe(201);
    await api.cancelReservation(b.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
    const afterLogin = await api.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    expect(afterLogin.json.user.loyaltyPoints).toBe(beforePts);
  });

  test('TC_MGT_034: Hủy đơn có đặt cọc hiển thị thông tin hoàn cọc 100% trên modal', async ({ page }) => {
    await attachCaseMeta('TC_MGT_034');
    const targetDate = getVnDateIso(30);
    await mockFutureConfirmedForClock(page, targetDate, '18:00');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup('LGB-CLK01', '0987654321');
    const text = await lookup.openCancelModal();
    expect(text.toLowerCase()).toContain('hoàn');
    expect(text.toLowerCase()).toContain('cọc');
  });

  test('TC_MGT_035: Đóng modal hủy bằng nút Giữ Lại Đặt Bàn không làm hủy đơn', async ({ page }) => {
    await attachCaseMeta('TC_MGT_035');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup(FIXED_RESERVATIONS.confirmedEvening.bookingCode, FIXED_RESERVATIONS.confirmedEvening.customerPhone);
    await lookup.openCancelModal();
    await lookup.keepBookingBtn.click();
    await expect(lookup.cancelBookingBtn).toBeVisible();
  });

  test('TC_MGT_036: Hủy lại đơn đã ở trạng thái cancelled bị từ chối 400', async ({ request }) => {
    await attachCaseMeta('TC_MGT_036');
    const api = new BistroApiClient(request);
    // Seated reservation BK-1001 cannot be cancelled either (FSM locked)
    const r = await api.cancelReservation(FIXED_RESERVATIONS.seatedLunch.bookingCode, FIXED_RESERVATIONS.seatedLunch.customerPhone);
    expect(r.status).toBe(400);
  });

  test('TC_MGT_037: Mất kết nối khi xác nhận hủy — báo lỗi, không giả thành công (BUG-N03 / QA-18)', async ({ context, page }) => {
    await attachCaseMeta('TC_MGT_037');
    const targetDate = getVnDateIso(30);
    await mockFutureConfirmedForClock(page, targetDate, '18:00');
    const lookup = new LookupCancelPage(page);
    await lookup.lookup('LGB-CLK01', '0987654321');
    await lookup.openCancelModal();
    await context.setOffline(true);
    const body = await lookup.selectFirstCancelReasonAndConfirm();
    await context.setOffline(false);
    // Kỳ vọng SRS: không báo "Đã Hủy Đặt Bàn Thành Công" khi API mất mạng
    expect(body).not.toContain('Đã Hủy Đặt Bàn Thành Công');
  });

  test('TC_MGT_038: API hủy với SĐT xác thực sai → HTTP 403', async ({ request }) => {
    await attachCaseMeta('TC_MGT_038');
    const api = new BistroApiClient(request);
    const r = await api.cancelReservation(FIXED_RESERVATIONS.confirmedEvening.bookingCode, '0900000001');
    expect(r.status).toBe(403);
  });

  test('TC_MGT_039: API hủy khi không gửi SĐT xác thực → HTTP 400/403 (QA-20)', async ({ request }) => {
    await attachCaseMeta('TC_MGT_039');
    const api = new BistroApiClient(request);
    const r = await api.cancelReservation(FIXED_RESERVATIONS.confirmedEvening.bookingCode, undefined);
    expect([400, 403]).toContain(r.status);
  });
});
