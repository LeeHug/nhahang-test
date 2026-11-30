import { test, expect } from '@playwright/test';
import * as allure from 'allure-js-commons';
import { AuthModalPage } from '../src/pages/AuthModalPage';
import { BookingWizardPage } from '../src/pages/BookingWizardPage';
import { LookupCancelPage } from '../src/pages/LookupCancelPage';
import { NavbarPage } from '../src/pages/NavbarPage';
import { BistroApiClient } from '../src/api/bistroApiClient';
import {
  FIXED_ACCOUNTS,
  FIXED_MENU,
  FIXED_RESERVATIONS,
  getVnDateIso,
} from '../src/fixtures/testData';
import {
  installSafeCreateReservationGuard,
  installSafeRegisterGuard,
  isPreserveDbState,
} from '../src/fixtures/qaHelpers';

/**
 * Bộ Demo Chọn Lọc (7 kịch bản cốt lõi — chạy gọn trong ~45 giây)
 * Thiết kế riêng cho buổi bảo vệ khóa luận / demo trực tiếp trước hội đồng.
 */
test.describe('Demo Chọn Lọc Khóa Luận — 7 Kịch Bản Cốt Lõi @demo-core', () => {
  test('Demo 1 — Đăng ký biên mật khẩu: 5 ký tự bị từ chối, 6 ký tự thành công (BVA)', async ({ page }) => {
    await allure.epic('Demo Chọn Lọc Khóa Luận (7 Kịch bản)');
    await allure.tag('demo-core');
    await installSafeRegisterGuard(page);
    await new NavbarPage(page).gotoHome();
    const auth = new AuthModalPage(page);

    const failBoundary = await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'demo.core1@example.com',
      password: '12345',
    });
    expect(failBoundary.loggedIn).toBe(false);

    await auth.registerPasswordInput.fill('123456');
    await auth.registerConfirmPasswordInput.fill('123456');
    await auth.submitRegisterBtn.click();
    await expect(auth.navbar.userMenuTriggerBtn).toBeVisible();
  });

  test('Demo 2 — Đăng nhập sai/đúng & Kiểm chứng hành vi mất mạng (BUG-N03)', async ({ context, page }) => {
    await allure.epic('Demo Chọn Lọc Khóa Luận (7 Kịch bản)');
    await allure.tag('demo-core');
    await new NavbarPage(page).gotoHome();
    const auth = new AuthModalPage(page);

    const wrongPass = await auth.login(FIXED_ACCOUNTS.goldMember.email, 'sai-mat-khau');
    expect(wrongPass.loggedIn).toBe(false);

    await auth.loginPasswordInput.fill(FIXED_ACCOUNTS.goldMember.password);
    await auth.submitLoginBtn.click();
    await expect(auth.navbar.userMenuTriggerBtn).toBeVisible();

    await auth.navbar.logout();
    await auth.openTab('login');
    await auth.loginIdentifierInput.fill(FIXED_ACCOUNTS.goldMember.email);
    await auth.loginPasswordInput.fill(FIXED_ACCOUNTS.goldMember.password);
    await context.setOffline(true);
    await auth.submitLoginBtn.click();
    await page.waitForTimeout(600);
    const loggedInOffline = await auth.navbar.isLoggedIn();
    await context.setOffline(false);
    test.fail(true, 'BUG-N03: AuthModal hiện fallback về localStorage khi mất mạng nên đăng nhập vẫn thành công.');
    test.info().annotations.push({
      type: 'BUG-N03',
      description: `Offline login returned loggedInOffline=${loggedInOffline} (kỳ vọng SRS = false; UI fallback loginUser() cục bộ).`,
    });
    expect(loggedInOffline).toBe(false);
  });

  test('Demo 3 — Đặt bàn 3 bước hoàn chỉnh: Chọn bàn Bước 1 → Chọn món Bước 2 → Sinh mã LGB-XXXXX Bước 3', async ({ page }) => {
    await allure.epic('Demo Chọn Lọc Khóa Luận (7 Kịch bản)');
    await allure.tag('demo-core');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-DEMO3');
    await new NavbarPage(page).gotoHome();
    const bkg = new BookingWizardPage(page);

    await bkg.setDate(getVnDateIso(14));
    await bkg.pickTimeSlot('19:00');
    await bkg.pickTable('Sảnh Chính Sang Trọng', 'Bàn M-05');
    await bkg.goToStep2();

    await bkg.addDish(FIXED_MENU.m01.name, 1);
    await expect(page.locator('body')).toContainText('185.000');
    await bkg.goToStep3();

    await bkg.fillContact({
      name: FIXED_ACCOUNTS.goldMember.name,
      phone: FIXED_ACCOUNTS.goldMember.phone,
      email: FIXED_ACCOUNTS.goldMember.email,
    });
    const res = await bkg.submitBooking(4500);
    expect(res.bookingCode).toMatch(/^LGB-[A-Z0-9]+$/);
    expect(res.bodyText).toMatch(/Chờ.*Xác Nhận/i);
  });

  test('Demo 4 — Chống trùng lịch 120 phút: Đặt bàn M-04 dưới biên 120p → HTTP 409 TABLE_SLOT_CONFLICT', async ({ request }) => {
    await allure.epic('Demo Chọn Lọc Khóa Luận (7 Kịch bản)');
    await allure.tag('demo-core');
    const api = new BistroApiClient(request);
    const vnHour = Number(
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hour12: false }).format(new Date())
    );
    const slotWithin120 = vnHour < 17 ? '17:01' : vnHour < 21 ? '20:30' : '19:00';
    const bookingDate = vnHour >= 21 ? getVnDateIso(0) : getVnDateIso(0);

    const conflict = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      customerEmail: FIXED_ACCOUNTS.goldMember.email,
      guestCount: 2,
      bookingDate,
      arrivalTime: slotWithin120,
      tableId: FIXED_RESERVATIONS.confirmedEvening.tableId,
    });
    expect(vnHour >= 21 ? [400, 409] : [409]).toContain(conflict.status);
  });

  test('Demo 5 — Tra cứu đơn bằng Mã + SĐT & Tự hủy hợp lệ trước giờ hẹn (> 120 phút)', async ({ page }) => {
    await allure.epic('Demo Chọn Lọc Khóa Luận (7 Kịch bản)');
    await allure.tag('demo-core');
    await installSafeCreateReservationGuard(
      page,
      'cancel-success',
      FIXED_RESERVATIONS.confirmedEvening.bookingCode
    );
    await new NavbarPage(page).gotoHome();
    const lookup = new LookupCancelPage(page);
    await lookup.lookup(
      FIXED_RESERVATIONS.confirmedEvening.bookingCode,
      FIXED_RESERVATIONS.confirmedEvening.customerPhone
    );
    await lookup.openCancelModal();
    const afterText = await lookup.selectFirstCancelReasonAndConfirm();
    expect(afterText).toMatch(/Đã Hủy|Đã Hủy Đặt Bàn|cancelled/i);
  });

  test('Demo 6 — Kiểm thử Bảo mật API: Chặn leo thang quyền (role=admin), sửa giá món 1đ & ép status', async ({ request }) => {
    await allure.epic('Demo Chọn Lọc Khóa Luận (7 Kịch bản)');
    await allure.tag('demo-core');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: giữ nguyên trạng DB (bỏ qua tạo user/đơn thật khi test bảo mật ghi DB).');

    const api = new BistroApiClient(request);
    const reg = await api.registerUser({
      name: 'Demo Sec User',
      phone: '0912345678',
      email: `sec_core_${Date.now()}@example.com`,
      password: 'Password123',
      role: 'admin',
      loyaltyPoints: 99999,
    });
    expect(reg.status).toBe(201);
    expect(reg.json.user.role).toBe('customer');
    expect(reg.json.user.loyaltyPoints).toBe(0);

    const bkg = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: getVnDateIso(65),
      arrivalTime: '19:00',
      tableId: 'T-16',
      selectedDishes: [{ dish: { id: 'm-01', price: 1 }, quantity: 1 }],
      status: 'completed',
    });
    expect(bkg.status).toBe(201);
    expect(bkg.json.preOrderTotal).toBe(185000);
    expect(bkg.json.status).toBe('pending');
    await api.cancelReservation(bkg.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
  });

  test('Demo 7 — Đối chiếu điểm lệch Q&A (QA-10): Thời hạn JWT thực tế (24h) vs SRS (7 ngày)', async ({ request }) => {
    await allure.epic('Demo Chọn Lọc Khóa Luận (7 Kịch bản)');
    await allure.tag('demo-core');
    await allure.tag('QA-10');
    const api = new BistroApiClient(request);
    const login = await api.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    expect(login.status).toBe(200);
    const payload = BistroApiClient.decodeJwt(login.json.token);
    expect(payload).not.toBeNull();
    const ttl = Number(payload!.exp) - Number(payload!.iat);
    expect([86400, 604800]).toContain(ttl);
    test.info().annotations.push({
      type: 'QA-10',
      description: `JWT TTL thực tế = ${ttl}s (${ttl / 3600} giờ); SRS v3.0 nêu 7 ngày (604800s).`,
    });
  });
});
