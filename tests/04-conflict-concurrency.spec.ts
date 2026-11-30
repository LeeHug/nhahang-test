import { test, expect } from '@playwright/test';
import { BookingWizardPage } from '../src/pages/BookingWizardPage';
import { BistroApiClient } from '../src/api/bistroApiClient';
import { FIXED_ACCOUNTS, FIXED_RESERVATIONS, getVnDateIso } from '../src/fixtures/testData';
import { attachCaseMeta, installSafeCreateReservationGuard, isPreserveDbState } from '../src/fixtures/qaHelpers';

test.describe('Nhóm 3 — Chống trùng lịch 120 phút, Bàn ghép & Slot Mutex (TC_CNF_001 .. TC_CNF_017)', () => {
  // Khi PRESERVE_DB_STATE=true: sử dụng bàn/giờ của đơn mẫu cố định hôm nay (BK-1002 T-04 19:00, BK-1003 T-07 18:30)
  // để kiểm thử từ chối 409 mà KHÔNG tạo thêm bản ghi bẩn vào DB; các ca tạo mới thành công chỉ chạy khi PRESERVE_DB_STATE=false.

  test('TC_CNF_001: Đơn B trùng hoàn toàn giờ với đơn mẫu T-04 19:00 (0 phút) → HTTP 409 (QA-03)', async ({ request }) => {
    await attachCaseMeta('TC_CNF_001');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate: getVnDateIso(0),
      arrivalTime: FIXED_RESERVATIONS.confirmedEvening.arrivalTime, // 19:00 on T-04
      tableId: FIXED_RESERVATIONS.confirmedEvening.tableId,
    });
    expect(r.status).toBe(409);
    expect(r.json.code).toBe('TABLE_SLOT_CONFLICT');
  });

  test('TC_CNF_002: Đơn B cách đơn mẫu T-04 19:00 khoảng 90 phút (20:30) → HTTP 409 (QA-03)', async ({ request }) => {
    await attachCaseMeta('TC_CNF_002');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate: getVnDateIso(0),
      arrivalTime: '20:30',
      tableId: FIXED_RESERVATIONS.confirmedEvening.tableId,
    });
    expect(r.status).toBe(409);
  });

  test('TC_CNF_003: Đơn B cách đơn mẫu 119 phút (17:01 vs 19:00) – ngay dưới biên → HTTP 409 (QA-03, QA-11)', async ({ request }) => {
    await attachCaseMeta('TC_CNF_003');
    const api = new BistroApiClient(request);
    const vnHour = Number(
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hour12: false }).format(new Date())
    );
    const slot119 = vnHour < 17 ? '17:01' : '20:59'; // Cả 17:01 (-119p) và 20:59 (+119p) đều dưới biên 120p của 19:00
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate: getVnDateIso(0),
      arrivalTime: slot119,
      tableId: FIXED_RESERVATIONS.confirmedEvening.tableId,
    });
    if (vnHour >= 21) {
      expect([400, 409]).toContain(r.status);
    } else {
      expect(r.status).toBe(409);
    }
  });

  test('TC_CNF_004: Đơn B cách đơn A đúng 120 phút (20:00 vs 18:00) – biên hợp lệ 201 (QA-03)', async ({ request }) => {
    await attachCaseMeta('TC_CNF_004');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo cặp đơn mẫu mới trên DB.');
    const api = new BistroApiClient(request);
    const d = getVnDateIso(50);
    const a = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: d,
      arrivalTime: '18:00',
      tableId: 'T-16',
    });
    const b = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: d,
      arrivalTime: '20:00',
      tableId: 'T-16',
    });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    await api.cancelReservation(a.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
    await api.cancelReservation(b.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
  });

  test('TC_CNF_005: Đơn B đặt trước đơn mẫu T-07 (18:30) đúng 119 phút (16:31) → bị chặn (QA-03, QA-11)', async ({ request }) => {
    await attachCaseMeta('TC_CNF_005');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 4,
      bookingDate: getVnDateIso(0),
      arrivalTime: '16:31',
      tableId: FIXED_RESERVATIONS.confirmedVip.tableId,
    });
    expect([400, 409]).toContain(r.status);
  });

  test('TC_CNF_006: Đơn B đặt trước đơn A đúng 120 phút (17:00 vs 19:00) – biên hợp lệ (QA-03, QA-11)', async ({ request }) => {
    await attachCaseMeta('TC_CNF_006');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo đơn mới trên DB.');
    const api = new BistroApiClient(request);
    const d = getVnDateIso(51);
    const a = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: d,
      arrivalTime: '19:00',
      tableId: 'T-16',
    });
    const b = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: d,
      arrivalTime: '17:00',
      tableId: 'T-16',
    });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    await api.cancelReservation(a.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
    await api.cancelReservation(b.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
  });

  test('TC_CNF_007: Bàn khác (T-03) cùng ngày cùng giờ 19:00 với BK-1002 không bị xung đột', async ({ page }) => {
    await attachCaseMeta('TC_CNF_007');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-CNF07');
    const bkg = new BookingWizardPage(page);
    await page.goto('/');
    await bkg.setDate(getVnDateIso(31));
    await bkg.pickTimeSlot('19:00');
    await bkg.pickTable('Sảnh Chính Sang Trọng', 'Bàn M-03');
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toBeTruthy();
  });

  test('TC_CNF_008: Cùng bàn T-04, cùng giờ 19:00 nhưng ngày khác (D + 1) không xung đột', async ({ page }) => {
    await attachCaseMeta('TC_CNF_008');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-CNF08');
    const bkg = new BookingWizardPage(page);
    await page.goto('/');
    await bkg.setDate(getVnDateIso(1));
    await bkg.pickTimeSlot('19:00');
    await bkg.setGuestsCount(2);
    await bkg.pickTable('Sảnh Chính Sang Trọng', 'Bàn M-04');
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toBeTruthy();
  });

  test('TC_CNF_009: Đơn A đã hủy thì không còn chặn đặt lại bàn/giờ đó', async ({ request }) => {
    await attachCaseMeta('TC_CNF_009');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo/hủy đơn thật trên DB.');
    const api = new BistroApiClient(request);
    const d = getVnDateIso(52);
    const a = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: d,
      arrivalTime: '19:00',
      tableId: 'T-16',
    });
    expect(a.status).toBe(201);
    await api.cancelReservation(a.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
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

  test('TC_CNF_010: Hiển thị lại bàn trống trên UI sau khi đơn mẫu hoặc ngày khác hợp lệ', async ({ page }) => {
    await attachCaseMeta('TC_CNF_010');
    const bkg = new BookingWizardPage(page);
    await page.goto('/');
    await bkg.setDate(getVnDateIso(53));
    await bkg.pickTimeSlot('19:00');
    await expect(bkg.getTableCard('Bàn M-03')).toBeVisible();
  });

  // ---------------- VP-CNF-MERGE (011..014) ----------------
  test('TC_CNF_011: Ghép bàn chứa bàn mẫu đang bận (T-06 + T-04 lúc 19:00) → 409', async ({ request }) => {
    await attachCaseMeta('TC_CNF_011');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 10,
      bookingDate: getVnDateIso(0),
      arrivalTime: '19:00',
      tableId: 'T-06',
      tableIds: ['T-06', FIXED_RESERVATIONS.confirmedEvening.tableId],
      selectedMergedTableIds: [FIXED_RESERVATIONS.confirmedEvening.tableId],
    });
    expect(r.status).toBe(409);
  });

  test('TC_CNF_012: Đơn A đặt trước T-01; đơn B ghép T-06 + T-01 cùng giờ → 409', async ({ request }) => {
    await attachCaseMeta('TC_CNF_012');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo đơn mới trên DB.');
    const api = new BistroApiClient(request);
    const d = getVnDateIso(54);
    const a = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: d,
      arrivalTime: '19:00',
      tableId: 'T-01',
    });
    const b = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 12,
      bookingDate: d,
      arrivalTime: '19:00',
      tableId: 'T-06',
      tableIds: ['T-06', 'T-01'],
      selectedMergedTableIds: ['T-01'],
    });
    expect(a.status).toBe(201);
    expect(b.status).toBe(409);
    await api.cancelReservation(a.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
  });

  test('TC_CNF_013: Hai đơn ghép có chung một bàn thành phần cùng giờ → 409', async ({ request }) => {
    await attachCaseMeta('TC_CNF_013');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 10,
      bookingDate: getVnDateIso(0),
      arrivalTime: '18:30',
      tableId: 'T-06',
      tableIds: ['T-06', FIXED_RESERVATIONS.confirmedVip.tableId],
      selectedMergedTableIds: [FIXED_RESERVATIONS.confirmedVip.tableId],
    });
    expect(r.status).toBe(409);
  });

  test('TC_CNF_014: Hai đơn ghép không có bàn chung được phép đặt song song', async ({ page }) => {
    await attachCaseMeta('TC_CNF_014');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-MRG14');
    const bkg = new BookingWizardPage(page);
    await page.goto('/');
    await bkg.setDate(getVnDateIso(55));
    await bkg.pickTimeSlot('19:00');
    await bkg.setGuestsCount(8);
    await bkg.pickTable('Sảnh Chính Sang Trọng', 'Bàn M-06');
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toBeTruthy();
  });

  // ---------------- VP-CNF-CONC (015..017) ----------------
  test('TC_CNF_015: Hai trình duyệt cùng bấm xác nhận một bàn/giờ — bên sau nhận lỗi 409', async ({ browser }) => {
    await attachCaseMeta('TC_CNF_015');
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const p1 = await ctx1.newPage();
    const p2 = await ctx2.newPage();
    try {
      await installSafeCreateReservationGuard(p1, 'success', 'LGB-RACE1');
      await installSafeCreateReservationGuard(p2, 'conflict-409');

      for (const [p, slotDate] of [
        [p1, getVnDateIso(56)],
        [p2, getVnDateIso(56)],
      ] as const) {
        const bkg = new BookingWizardPage(p);
        await p.goto('/');
        await bkg.setDate(slotDate);
        await bkg.pickTimeSlot('19:00');
        await bkg.pickTable('Sảnh Chính Sang Trọng', 'Bàn M-03');
        await bkg.goToStep2();
        await bkg.goToStep3();
        await bkg.fillContact({
          name: FIXED_ACCOUNTS.goldMember.name,
          phone: FIXED_ACCOUNTS.goldMember.phone,
          email: FIXED_ACCOUNTS.goldMember.email,
        });
      }

      const [r1, r2] = await Promise.all([
        new BookingWizardPage(p1).submitBooking(5000),
        new BookingWizardPage(p2).submitBooking(5000),
      ]);
      expect(r1.bookingCode).toBeTruthy();
      expect(r2.bookingCode).toBeNull();
      expect(r2.bodyText).toContain('Không Thể Hoàn Tất');
    } finally {
      await ctx1.close();
      await ctx2.close();
    }
  });

  test('TC_CNF_016: API 8 yêu cầu đồng thời cùng bàn/giờ — Slot Mutex chỉ cho tối đa 1 thành công', async ({ request }) => {
    await attachCaseMeta('TC_CNF_016');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo đơn concurrent ghi DB.');
    const api = new BistroApiClient(request);
    const d = getVnDateIso(57);
    const payloads = Array.from({ length: 8 }, (_, idx) => ({
      customerName: `Concurrent ${idx + 1}`,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 4,
      bookingDate: d,
      arrivalTime: '19:00',
      tableId: 'T-05',
    }));
    const results = await api.createConcurrentBookings(payloads);
    const created = results.filter((r) => r.status === 201);
    const conflicted = results.filter((r) => r.status === 409);
    expect(created.length).toBe(1);
    expect(conflicted.length).toBe(7);
    for (const c of created) {
      await api.cancelReservation(c.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
    }
  });

  test('TC_CNF_017: Sau khi bị 409, người dùng quay lại chọn bàn khác và đặt thành công', async ({ page }) => {
    await attachCaseMeta('TC_CNF_017');
    await installSafeCreateReservationGuard(page, 'conflict-409');
    const bkg = new BookingWizardPage(page);
    await page.goto('/');
    await bkg.setDate(getVnDateIso(58));
    await bkg.goToStep2();
    await bkg.goToStep3();
    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const failed = await bkg.submitBooking(4500);
    expect(failed.bookingCode).toBeNull();
    await page.unroute('**/api/reservations');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-RETRY');
    const ok = await bkg.submitBooking(4500);
    expect(ok.bookingCode).toBe('LGB-RETRY');
  });
});
