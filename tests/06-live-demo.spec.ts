import { test, expect } from '@playwright/test';
import * as allure from 'allure-js-commons';
import { AuthModalPage } from '../src/pages/AuthModalPage';
import { BookingWizardPage } from '../src/pages/BookingWizardPage';
import { LookupCancelPage } from '../src/pages/LookupCancelPage';
import { NavbarPage } from '../src/pages/NavbarPage';
import { BistroApiClient } from '../src/api/bistroApiClient';
import {
  DEMO_SCENES,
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

test.describe('Live Demo Thuyết trình Khóa luận — 14 Cảnh (Chuyển đổi từ demo_live.py) @demo', () => {
  test(DEMO_SCENES[0].title, async ({ page }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    await installSafeRegisterGuard(page);
    await new NavbarPage(page).gotoHome();
    const auth = new AuthModalPage(page);
    const r = await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'demo.scene1@example.com',
      password: '12345',
    });
    expect(r.loggedIn).toBe(false);
  });

  test(DEMO_SCENES[1].title, async ({ page }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    await installSafeRegisterGuard(page);
    await new NavbarPage(page).gotoHome();
    const auth = new AuthModalPage(page);
    const r = await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'demo.scene2@example.com',
      password: '123456',
    });
    expect(r.loggedIn).toBe(true);
  });

  test(DEMO_SCENES[2].title, async ({ page }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    await new NavbarPage(page).gotoHome();
    const auth = new AuthModalPage(page);
    const failRes = await auth.login(FIXED_ACCOUNTS.goldMember.email, 'sai-mat-khau');
    expect(failRes.loggedIn).toBe(false);
    await auth.loginPasswordInput.fill(FIXED_ACCOUNTS.goldMember.password);
    await auth.submitLoginBtn.click();
    await expect(auth.navbar.userMenuTriggerBtn).toBeVisible();
  });

  test(DEMO_SCENES[3].title, async ({ page }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    await new NavbarPage(page).gotoHome();
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(12));
    await bkg.pickTimeSlot('19:00');
    await bkg.pickTable('Sảnh Chính Sang Trọng', 'Bàn M-05');
    await expect(bkg.gotoStep2Btn).toBeEnabled();
    await bkg.goToStep2();
  });

  test(DEMO_SCENES[4].title, async ({ page }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    await new NavbarPage(page).gotoHome();
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(12));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m01.name, 1);
    await expect(page.locator('body')).toContainText('185.000');
    await bkg.goToStep3();
  });

  test(DEMO_SCENES[5].title, async ({ page }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    await installSafeCreateReservationGuard(page, 'success', 'LGB-DM006');
    await new NavbarPage(page).gotoHome();
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(12));
    await bkg.goToStep2();
    await bkg.addDish(FIXED_MENU.m01.name, 1);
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

  test(DEMO_SCENES[6].title, async ({ page }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    await installSafeCreateReservationGuard(page, 'conflict-409');
    await new NavbarPage(page).gotoHome();
    const bkg = new BookingWizardPage(page);
    await bkg.setDate(getVnDateIso(13));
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

  test(DEMO_SCENES[7].title, async ({ page }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    await installSafeCreateReservationGuard(page, 'cancel-success', FIXED_RESERVATIONS.confirmedEvening.bookingCode);
    await new NavbarPage(page).gotoHome();
    const lookup = new LookupCancelPage(page);
    await lookup.lookup(FIXED_RESERVATIONS.confirmedEvening.bookingCode, FIXED_RESERVATIONS.confirmedEvening.customerPhone);
    await lookup.openCancelModal();
    const after = await lookup.selectFirstCancelReasonAndConfirm();
    expect(after).toMatch(/Đã Hủy|Đã Hủy Đặt Bàn|cancelled/i);
  });

  test(DEMO_SCENES[8].title, async ({ context, page }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    await new NavbarPage(page).gotoHome();
    const auth = new AuthModalPage(page);
    await auth.openTab('login');
    await auth.loginIdentifierInput.fill(FIXED_ACCOUNTS.goldMember.email);
    await auth.loginPasswordInput.fill(FIXED_ACCOUNTS.goldMember.password);
    await context.setOffline(true);
    await auth.submitLoginBtn.click();
    await page.waitForTimeout(800);
    const loggedInOffline = await auth.navbar.isLoggedIn();
    await context.setOffline(false);
    // Ghi nhận hành vi BUG-N03 khi mất mạng (known bug demo)
    test.fail(true, 'BUG-N03: AuthModal fallback localStorage khi mất mạng.');
    expect(loggedInOffline).toBe(false);
  });

  test(DEMO_SCENES[9].title, async ({ request }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    const api = new BistroApiClient(request);
    const vnHour = Number(
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hour12: false }).format(new Date())
    );
    const slot119 = vnHour < 17 ? '17:01' : '20:59';
    // Dùng đơn mẫu cố định BK-1002 (T-04 lúc 19:00 hôm nay) để chứng minh biên 119p trả 409 mà không bẩn DB
    const conflict = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: getVnDateIso(0),
      arrivalTime: slot119,
      tableId: FIXED_RESERVATIONS.confirmedEvening.tableId,
    });
    expect(vnHour >= 21 ? [400, 409] : [409]).toContain(conflict.status);
  });

  test(DEMO_SCENES[10].title, async ({ request }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo user thật trên DB.');
    const api = new BistroApiClient(request);
    const r = await api.registerUser({
      name: 'Demo Sec Role',
      phone: '0912345678',
      email: `demosec_${Date.now()}@example.com`,
      password: 'Password123',
      role: 'admin',
      loyaltyPoints: 99999,
    });
    expect(r.status).toBe(201);
    expect(r.json.user.role).toBe('customer');
    expect(r.json.user.loyaltyPoints).toBe(0);
  });

  test(DEMO_SCENES[11].title, async ({ request }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo đơn thật trên DB.');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: getVnDateIso(62),
      arrivalTime: '19:00',
      tableId: 'T-16',
      selectedDishes: [{ dish: { id: 'm-01', price: 1 }, quantity: 1 }],
    });
    expect(r.status).toBe(201);
    expect(r.json.preOrderTotal).toBe(185000);
    await api.cancelReservation(r.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
  });

  test(DEMO_SCENES[12].title, async ({ request }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo đơn thật trên DB.');
    const api = new BistroApiClient(request);
    const r = await api.createReservation({
      customerName: FIXED_ACCOUNTS.goldMember.name,
      customerPhone: FIXED_ACCOUNTS.goldMember.phone,
      guestCount: 2,
      bookingDate: getVnDateIso(63),
      arrivalTime: '19:00',
      tableId: 'T-16',
      status: 'completed',
    });
    expect(r.status).toBe(201);
    expect(r.json.status).toBe('pending');
    await api.cancelReservation(r.json.bookingCode, FIXED_ACCOUNTS.goldMember.phone);
  });

  test(DEMO_SCENES[13].title, async ({ request }) => {
    await allure.epic('Live Demo Thuyết trình Khóa luận');
    const api = new BistroApiClient(request);
    const login = await api.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    expect(login.status).toBe(200);
    const payload = BistroApiClient.decodeJwt(login.json.token);
    expect(payload).not.toBeNull();
    const ttl = Number(payload!.exp) - Number(payload!.iat);
    // QA-10: SRS 7 ngày (604800s) vs Hệ thống thực tế 24h (86400s)
    expect(ttl).toBe(604800);
  });
});
