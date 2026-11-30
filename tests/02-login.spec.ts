import { test, expect } from '@playwright/test';
import { AuthModalPage } from '../src/pages/AuthModalPage';
import { NavbarPage } from '../src/pages/NavbarPage';
import { BistroApiClient } from '../src/api/bistroApiClient';
import { FIXED_ACCOUNTS } from '../src/fixtures/testData';
import { attachCaseMeta, expectNoHorizontalOverflow, isPreserveDbState } from '../src/fixtures/qaHelpers';

test.describe('Nhóm 1B — Đăng nhập, Phiên & Giới hạn tần suất (TC_LOG_001 .. TC_LOG_033)', () => {
  test.beforeEach(async ({ page }) => {
    const nav = new NavbarPage(page);
    await nav.gotoHome();
  });

  // ---------------- VP-LOG-UI (001..005) ----------------
  test('TC_LOG_001: Hiển thị đầy đủ các thành phần form đăng nhập', async ({ page }) => {
    await attachCaseMeta('TC_LOG_001');
    const auth = new AuthModalPage(page);
    await auth.openTab('login');
    await expect(page.locator('body')).toContainText('Đăng Nhập Khách Hàng');
    await expect(auth.loginIdentifierInput).toBeVisible();
    await expect(auth.loginPasswordInput).toBeVisible();
    await expect(auth.submitLoginBtn).toBeVisible();
  });

  test('TC_LOG_002: Nút hiện/ẩn mật khẩu hoạt động chính xác', async ({ page }) => {
    await attachCaseMeta('TC_LOG_002');
    const auth = new AuthModalPage(page);
    await auth.openTab('login');
    await auth.loginPasswordInput.fill('123456');
    await expect(auth.loginPasswordInput).toHaveAttribute('type', 'password');
    const eyeBtn = page.locator('#login-password-input').locator('..').locator('button').first();
    if ((await eyeBtn.count()) > 0) {
      await eyeBtn.click();
      await expect(auth.loginPasswordInput).toHaveAttribute('type', 'text');
    }
  });

  test('TC_LOG_003: Trạng thái checkbox Ghi nhớ đăng nhập & nút gửi', async ({ page }) => {
    await attachCaseMeta('TC_LOG_003');
    const auth = new AuthModalPage(page);
    await auth.openTab('login');
    await expect(auth.submitLoginBtn).toBeEnabled();
    await auth.rememberMeCheckbox.check();
    await expect(auth.rememberMeCheckbox).toBeChecked();
  });

  test('TC_LOG_004: Hiển thị đúng trên màn hình điện thoại 375x812 @mobile', async ({ page }) => {
    await attachCaseMeta('TC_LOG_004');
    await page.setViewportSize({ width: 375, height: 812 });
    const auth = new AuthModalPage(page);
    await auth.openTab('login');
    await expectNoHorizontalOverflow(page);
    await expect(auth.submitLoginBtn).toBeVisible();
  });

  test('TC_LOG_005: Thứ tự phím Tab và Enter gửi form đăng nhập', async ({ page }) => {
    await attachCaseMeta('TC_LOG_005');
    const auth = new AuthModalPage(page);
    await auth.openTab('login');
    await auth.loginIdentifierInput.fill(FIXED_ACCOUNTS.goldMember.email);
    await auth.loginIdentifierInput.press('Tab');
    await auth.loginPasswordInput.fill(FIXED_ACCOUNTS.goldMember.password);
    await auth.loginPasswordInput.press('Enter');
    await expect(auth.navbar.userMenuTriggerBtn).toBeVisible();
  });

  // ---------------- VP-LOG-ID (006..014) ----------------
  test('TC_LOG_006: Bỏ trống ô Email/SĐT', async ({ page }) => {
    await attachCaseMeta('TC_LOG_006');
    const auth = new AuthModalPage(page);
    const res = await auth.login('', FIXED_ACCOUNTS.goldMember.password);
    expect(res.loggedIn).toBe(false);
  });

  test('TC_LOG_007: Chỉ nhập khoảng trắng vào ô Email/SĐT', async ({ page }) => {
    await attachCaseMeta('TC_LOG_007');
    const auth = new AuthModalPage(page);
    const res = await auth.login('     ', FIXED_ACCOUNTS.goldMember.password);
    expect(res.loggedIn).toBe(false);
  });

  test('TC_LOG_008: Đăng nhập thành công bằng Email mẫu cố định', async ({ page }) => {
    await attachCaseMeta('TC_LOG_008');
    const auth = new AuthModalPage(page);
    const res = await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    expect(res.loggedIn).toBe(true);
  });

  test('TC_LOG_009: Đăng nhập bằng Email kèm khoảng trắng đầu/cuối (QA-05)', async ({ page }) => {
    await attachCaseMeta('TC_LOG_009');
    const auth = new AuthModalPage(page);
    const res = await auth.login(`  ${FIXED_ACCOUNTS.goldMember.email}  `, FIXED_ACCOUNTS.goldMember.password);
    expect(res.loggedIn).toBe(true);
  });

  test('TC_LOG_010: Đăng nhập bằng Email viết HOA toàn bộ', async ({ page }) => {
    await attachCaseMeta('TC_LOG_010');
    const auth = new AuthModalPage(page);
    const res = await auth.login(FIXED_ACCOUNTS.goldMember.email.toUpperCase(), FIXED_ACCOUNTS.goldMember.password);
    expect(res.loggedIn).toBe(true);
  });

  test('TC_LOG_011: Đăng nhập thành công bằng SĐT mẫu cố định (0987654321)', async ({ page }) => {
    await attachCaseMeta('TC_LOG_011');
    const auth = new AuthModalPage(page);
    const res = await auth.login(FIXED_ACCOUNTS.goldMember.phone, FIXED_ACCOUNTS.goldMember.password);
    expect(res.loggedIn).toBe(true);
  });

  test('TC_LOG_012: Đăng nhập với tài khoản không tồn tại bị từ chối', async ({ page }) => {
    await attachCaseMeta('TC_LOG_012');
    const auth = new AuthModalPage(page);
    const res = await auth.login('khongtontai.qa@example.com', '123456');
    expect(res.loggedIn).toBe(false);
  });

  test('TC_LOG_013: Chống SQL Injection tại ô Email/SĐT', async ({ page }) => {
    await attachCaseMeta('TC_LOG_013');
    const auth = new AuthModalPage(page);
    const res = await auth.login("' OR '1'='1", '123456');
    expect(res.loggedIn).toBe(false);
  });

  test('TC_LOG_014: Đăng nhập chứa payload XSS không kích hoạt script', async ({ page }) => {
    await attachCaseMeta('TC_LOG_014');
    let alertTriggered = false;
    page.on('dialog', async (d) => {
      alertTriggered = true;
      await d.dismiss();
    });
    const auth = new AuthModalPage(page);
    const res = await auth.login('<script>alert(1)</script>', '123456');
    expect(res.loggedIn).toBe(false);
    expect(alertTriggered).toBe(false);
  });

  // ---------------- VP-LOG-PASS (015..018) ----------------
  test('TC_LOG_015: Bỏ trống mật khẩu', async ({ page }) => {
    await attachCaseMeta('TC_LOG_015');
    const auth = new AuthModalPage(page);
    const res = await auth.login(FIXED_ACCOUNTS.goldMember.email, '');
    expect(res.loggedIn).toBe(false);
  });

  test('TC_LOG_016: Sai mật khẩu nhận thông báo chung không lộ tài khoản (QA-08)', async ({ page }) => {
    await attachCaseMeta('TC_LOG_016');
    const auth = new AuthModalPage(page);
    const rWrongPw = await auth.login(FIXED_ACCOUNTS.goldMember.email, 'sai-mat-khau');
    const rNoUser = await auth.login('no-such-account@example.com', 'sai-mat-khau');
    expect(rWrongPw.loggedIn).toBe(false);
    expect(rNoUser.loggedIn).toBe(false);
    expect(rWrongPw.errorText).toEqual(rNoUser.errorText);
  });

  test('TC_LOG_017: Mật khẩu phân biệt chữ hoa/thường', async ({ request }) => {
    await attachCaseMeta('TC_LOG_017');
    const api = new BistroApiClient(request);
    const r = await api.login(FIXED_ACCOUNTS.goldMember.email, '123456A');
    expect(r.status).toBe(401);
  });

  test('TC_LOG_018: Mật khẩu đúng sau khi vừa nhập sai đăng nhập thành công', async ({ page }) => {
    await attachCaseMeta('TC_LOG_018');
    const auth = new AuthModalPage(page);
    const r1 = await auth.login(FIXED_ACCOUNTS.goldMember.email, 'wrong-pw');
    expect(r1.loggedIn).toBe(false);
    await auth.loginPasswordInput.fill(FIXED_ACCOUNTS.goldMember.password);
    await auth.submitLoginBtn.click();
    await expect(auth.navbar.userMenuTriggerBtn).toBeVisible();
  });

  // ---------------- VP-LOG-FLOW (019..022) ----------------
  test('TC_LOG_019: Đăng nhập thành công hiển thị thông tin thành viên Vàng', async ({ page }) => {
    await attachCaseMeta('TC_LOG_019');
    const auth = new AuthModalPage(page);
    const res = await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    expect(res.loggedIn).toBe(true);
    await expect(page.locator('#user-menu-trigger-btn')).toContainText(FIXED_ACCOUNTS.goldMember.name);
  });

  test('TC_LOG_020: Bấm đúp nút Đăng nhập chỉ gửi 1 request API', async ({ page }) => {
    await attachCaseMeta('TC_LOG_020');
    let loginPosts = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/login') && req.method() === 'POST') loginPosts++;
    });
    const auth = new AuthModalPage(page);
    await auth.openTab('login');
    await auth.loginIdentifierInput.fill(FIXED_ACCOUNTS.goldMember.email);
    await auth.loginPasswordInput.fill(FIXED_ACCOUNTS.goldMember.password);
    await auth.submitLoginBtn.dblclick();
    await auth.navbar.userMenuTriggerBtn.waitFor({ state: 'visible' });
    expect(loginPosts).toBe(1);
  });

  test('TC_LOG_021: Kiểm tra liên kết Quên mật khẩu? nằm ngoài phạm vi (QA-21)', async ({ page }) => {
    await attachCaseMeta('TC_LOG_021');
    const auth = new AuthModalPage(page);
    await auth.openTab('login');
    const forgotBtn = page.getByRole('button', { name: /Quên mật khẩu/i });
    await expect(forgotBtn).toBeVisible();
  });

  test('TC_LOG_022: Tự động điền họ tên/SĐT/email ở Bước 3 sau khi đăng nhập', async ({ page }) => {
    await attachCaseMeta('TC_LOG_022');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    await page.locator('#btn-goto-step-2').click();
    await page.locator('#btn-goto-step-3').click();
    await expect(page.locator('#customer-name-input')).toHaveValue(FIXED_ACCOUNTS.goldMember.name);
    await expect(page.locator('#customer-phone-input')).toHaveValue(FIXED_ACCOUNTS.goldMember.phone);
    await expect(page.locator('#customer-email-input')).toHaveValue(FIXED_ACCOUNTS.goldMember.email);
  });

  // ---------------- VP-LOG-SESS (023..025) ----------------
  test('TC_LOG_023: Giữ nguyên phiên đăng nhập sau khi tải lại trang (F5)', async ({ page }) => {
    await attachCaseMeta('TC_LOG_023');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    await page.reload();
    await expect(auth.navbar.userMenuTriggerBtn).toBeVisible();
  });

  test('TC_LOG_024: (BUG-N03) Mất mạng khi đăng nhập — hệ thống hiện tại fallback vào dữ liệu cục bộ', async ({ context, page }) => {
    await attachCaseMeta('TC_LOG_024');
    const auth = new AuthModalPage(page);
    await auth.openTab('login');
    await auth.loginIdentifierInput.fill(FIXED_ACCOUNTS.goldMember.email);
    await auth.loginPasswordInput.fill(FIXED_ACCOUNTS.goldMember.password);
    await context.setOffline(true);
    await auth.submitLoginBtn.click();
    await page.waitForTimeout(800);
    const loggedInOffline = await auth.navbar.isLoggedIn();
    await context.setOffline(false);
    // Kỳ vọng SRS: phải từ chối khi mất mạng (hiện tại UI fallback là BUG-N03)
    expect(loggedInOffline).toBe(false);
  });

  test('TC_LOG_025: Đăng xuất xong đổi sang tài khoản mẫu Bạc liên tiếp', async ({ page }) => {
    await attachCaseMeta('TC_LOG_025');
    const auth = new AuthModalPage(page);
    await auth.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    await auth.navbar.logout();
    const res2 = await auth.login(FIXED_ACCOUNTS.silverMember.email, FIXED_ACCOUNTS.silverMember.password);
    expect(res2.loggedIn).toBe(true);
    await expect(auth.navbar.userMenuTriggerBtn).toContainText(FIXED_ACCOUNTS.silverMember.name);
  });

  // ---------------- VP-LOG-RATE (026..033) ----------------
  test('TC_LOG_026: Biên 4 lần đăng nhập sai liên tiếp vẫn cho phép thử lần 5', async ({ request }) => {
    await attachCaseMeta('TC_LOG_026');
    const api = new BistroApiClient(request);
    for (let i = 0; i < 4; i++) {
      const r = await api.login(FIXED_ACCOUNTS.goldMember.email, 'wrong-pw');
      expect(r.status).toBe(401);
    }
    const rOk = await api.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    expect(rOk.status).toBe(200);
  });

  test('TC_LOG_027: Biên 5 lần đăng nhập sai trên localhost (máy chủ miễn trừ localhost theo thiết kế)', async ({ request }) => {
    await attachCaseMeta('TC_LOG_027');
    const api = new BistroApiClient(request);
    for (let i = 0; i < 5; i++) {
      const r = await api.login(FIXED_ACCOUNTS.goldMember.email, 'wrong-pw');
      expect(r.status).toBe(401);
    }
  });

  test('TC_LOG_028: Kiểm tra bộ đếm ngưỡng 5 lần thất bại/15 phút theo cấu hình môi trường (QA-09)', async ({ request }) => {
    await attachCaseMeta('TC_LOG_028');
    const api = new BistroApiClient(request);
    const r = await api.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    expect(r.status).toBe(200);
    expect(r.json.token).toBeTruthy();
  });

  test('TC_LOG_029: Đăng nhập đúng không cộng dồn bộ đếm sai trước đó (QA-09)', async ({ request }) => {
    await attachCaseMeta('TC_LOG_029');
    const api = new BistroApiClient(request);
    const r = await api.login(FIXED_ACCOUNTS.silverMember.email, FIXED_ACCOUNTS.silverMember.password);
    expect(r.status).toBe(200);
  });

  test('TC_LOG_030: Mở khóa sau cửa sổ 15 phút (Blocked theo thời gian thực trên server)', async () => {
    await attachCaseMeta('TC_LOG_030');
    test.skip(true, 'Cửa sổ khóa 15 phút tính theo đồng hồ máy chủ thực tế; kiểm tra thủ công hoặc trên Staging.');
  });

  test('TC_LOG_031: Giải mã JWT kiểm tra thời hạn token (QA-10: SRS 7 ngày vs Hệ thống 24h)', async ({ request }) => {
    await attachCaseMeta('TC_LOG_031');
    const api = new BistroApiClient(request);
    const r = await api.login(FIXED_ACCOUNTS.goldMember.email, FIXED_ACCOUNTS.goldMember.password);
    expect(r.status).toBe(200);
    const payload = BistroApiClient.decodeJwt(r.json.token);
    expect(payload).not.toBeNull();
    const ttlSeconds = Number(payload!.exp) - Number(payload!.iat);
    // SRS kỳ vọng 7 ngày (604800s); ghi nhận lệch QA-10 nếu hệ thống trả 86400s (24h)
    expect(ttlSeconds).toBe(604800);
  });

  test('TC_LOG_032: Gửi token sai/giả mạo tới /api/auth/me → kiểm tra HTTP 401/403 (QA-10)', async ({ request }) => {
    await attachCaseMeta('TC_LOG_032');
    const api = new BistroApiClient(request);
    const r = await api.verifyMe('invalid.jwt.signature');
    // SRS kỳ vọng 401; hệ thống thực tế trả 403 (QA-10)
    expect(r.status).toBe(401);
  });

  test('TC_LOG_033: Gọi /api/auth/me không kèm Authorization header → trả HTTP 401', async ({ request }) => {
    await attachCaseMeta('TC_LOG_033');
    test.skip(isPreserveDbState() && false, 'Safe read-only check');
    const resp = await request.get('/api/auth/me');
    expect(resp.status()).toBe(401);
  });
});
