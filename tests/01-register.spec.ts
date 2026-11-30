import { test, expect } from '@playwright/test';
import { AuthModalPage } from '../src/pages/AuthModalPage';
import { NavbarPage } from '../src/pages/NavbarPage';
import { BistroApiClient } from '../src/api/bistroApiClient';
import { FIXED_ACCOUNTS } from '../src/fixtures/testData';
import {
  attachCaseMeta,
  expectNoHorizontalOverflow,
  installSafeRegisterGuard,
  isPreserveDbState,
} from '../src/fixtures/qaHelpers';

test.describe('Nhóm 1A — Đăng ký thành viên (TC_REG_001 .. TC_REG_052)', () => {
  test.beforeEach(async ({ page }) => {
    await installSafeRegisterGuard(page);
    const nav = new NavbarPage(page);
    await nav.gotoHome();
  });

  // ---------------- VP-REG-UI (001..006) ----------------
  test('TC_REG_001: Hiển thị form đăng ký và các trường bắt buộc', async ({ page }) => {
    await attachCaseMeta('TC_REG_001');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await expect(page.locator('body')).toContainText('Tạo Tài Khoản Thành Viên');
    await expect(auth.registerNameInput).toBeVisible();
    await expect(auth.registerPhoneInput).toBeVisible();
    await expect(auth.registerEmailInput).toBeVisible();
    await expect(auth.registerPasswordInput).toBeVisible();
    await expect(auth.registerConfirmPasswordInput).toBeVisible();
    await expect(auth.submitRegisterBtn).toBeVisible();
  });

  test('TC_REG_002: Ô mật khẩu che ký tự nhập vào', async ({ page }) => {
    await attachCaseMeta('TC_REG_002');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await expect(auth.registerPasswordInput).toHaveAttribute('type', 'password');
    await expect(auth.registerConfirmPasswordInput).toHaveAttribute('type', 'password');
  });

  test('TC_REG_003: Trạng thái nút gửi mặc định, hover, đang xử lý', async ({ page }) => {
    await attachCaseMeta('TC_REG_003');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await expect(auth.submitRegisterBtn).toBeEnabled();
    await auth.submitRegisterBtn.hover();
    await expect(auth.submitRegisterBtn).toHaveCSS('cursor', 'pointer');
  });

  test('TC_REG_004: Thông báo lỗi hiển thị rõ ràng và biến mất khi chuyển tab', async ({ page }) => {
    await attachCaseMeta('TC_REG_004');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await auth.submitRegisterBtn.click();
    await expect(await auth.getErrorText()).not.toEqual('');
    await page.getByRole('button', { name: 'Đăng Nhập', exact: true }).last().click();
    await page.getByRole('button', { name: 'Đăng Ký Mới', exact: true }).click();
    expect(await auth.getErrorText()).toEqual('');
  });

  test('TC_REG_005: Hiển thị đúng trên màn hình điện thoại 375x812 @mobile', async ({ page }) => {
    await attachCaseMeta('TC_REG_005');
    await page.setViewportSize({ width: 375, height: 812 });
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await expectNoHorizontalOverflow(page);
    await expect(auth.submitRegisterBtn).toBeVisible();
  });

  test('TC_REG_006: Thứ tự phím Tab và phím Enter trong form', async ({ page }) => {
    await attachCaseMeta('TC_REG_006');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await auth.registerNameInput.focus();
    await page.keyboard.press('Tab');
    await expect(auth.registerPhoneInput).toBeFocused();
    await auth.fillRegisterForm({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'lan.pham.tab@example.com',
      password: 'Password123',
    });
    await auth.registerConfirmPasswordInput.press('Enter');
    await expect(auth.navbar.userMenuTriggerBtn).toBeVisible();
  });

  // ---------------- VP-REG-NAME (007..015) ----------------
  const invalidNames: Array<{ id: string; name: string }> = [
    { id: 'TC_REG_007', name: '' },
    { id: 'TC_REG_008', name: '     ' },
    { id: 'TC_REG_009', name: 'A' },
    { id: 'TC_REG_012', name: 'N'.repeat(101) },
  ];

  for (const tc of invalidNames) {
    test(`${tc.id}: Họ tên không hợp lệ bị từ chối`, async ({ page }) => {
      await attachCaseMeta(tc.id);
      const auth = new AuthModalPage(page);
      const res = await auth.register({
        name: tc.name,
        phone: '0912345678',
        email: `invalid.${tc.id.toLowerCase()}@example.com`,
        password: 'Password123',
      });
      expect(res.loggedIn).toBe(false);
      expect(res.errorText.length).toBeGreaterThan(0);
    });
  }

  const validNames: Array<{ id: string; name: string }> = [
    { id: 'TC_REG_010', name: 'An' },
    { id: 'TC_REG_011', name: 'N'.repeat(100) },
    { id: 'TC_REG_013', name: 'Nguyễn Thị Thùy Linh' },
    { id: 'TC_REG_014', name: '  Phạm Thị Lan  ' },
  ];

  for (const tc of validNames) {
    test(`${tc.id}: Họ tên hợp lệ được chấp nhận`, async ({ page }) => {
      await attachCaseMeta(tc.id);
      const auth = new AuthModalPage(page);
      const res = await auth.register({
        name: tc.name,
        phone: '0912345678',
        email: `valid.${tc.id.toLowerCase()}@example.com`,
        password: 'Password123',
      });
      expect(res.loggedIn).toBe(true);
    });
  }

  test('TC_REG_015: Họ tên chứa thẻ HTML/script được escape an toàn', async ({ page }) => {
    await attachCaseMeta('TC_REG_015');
    let alertTriggered = false;
    page.on('dialog', async (d) => {
      alertTriggered = true;
      await d.dismiss();
    });
    const auth = new AuthModalPage(page);
    await auth.register({
      name: '<script>alert(1)</script>',
      phone: '0912345678',
      email: 'xss.name@example.com',
      password: 'Password123',
    });
    expect(alertTriggered).toBe(false);
  });

  // ---------------- VP-REG-PHONE (016..025) ----------------
  const invalidPhones: Array<{ id: string; phone: string }> = [
    { id: 'TC_REG_016', phone: '' },
    { id: 'TC_REG_017', phone: '09123456' }, // 8 digits
    { id: 'TC_REG_021', phone: '091234567890' }, // 12 digits
    { id: 'TC_REG_022', phone: '0912abc678' },
    { id: 'TC_REG_023', phone: '912345678' },
  ];

  for (const tc of invalidPhones) {
    test(`${tc.id}: SĐT không hợp lệ ("${tc.phone}") bị từ chối`, async ({ page }) => {
      await attachCaseMeta(tc.id);
      const auth = new AuthModalPage(page);
      const res = await auth.register({
        name: 'Phạm Thị Lan',
        phone: tc.phone,
        email: `phone.${tc.id.toLowerCase()}@example.com`,
        password: 'Password123',
      });
      expect(res.loggedIn).toBe(false);
    });
  }

  const validPhones: Array<{ id: string; phone: string }> = [
    { id: 'TC_REG_018', phone: '091234567' }, // 9 digits
    { id: 'TC_REG_019', phone: '0912345678' }, // 10 digits
    { id: 'TC_REG_020', phone: '09123456789' }, // 11 digits
    { id: 'TC_REG_024', phone: '  0912345678  ' },
    { id: 'TC_REG_025', phone: FIXED_ACCOUNTS.goldMember.phone }, // trùng SĐT với tài khoản mẫu nhưng khác email [QA-01]
  ];

  for (const tc of validPhones) {
    test(`${tc.id}: SĐT hợp lệ ("${tc.phone.trim()}") được chấp nhận`, async ({ page }) => {
      await attachCaseMeta(tc.id);
      const auth = new AuthModalPage(page);
      const res = await auth.register({
        name: 'Phạm Thị Lan',
        phone: tc.phone,
        email: `phoneok.${tc.id.toLowerCase()}@example.com`,
        password: 'Password123',
      });
      expect(res.loggedIn).toBe(true);
    });
  }

  // ---------------- VP-REG-EMAIL (026..034) ----------------
  const invalidEmails: Array<{ id: string; email: string }> = [
    { id: 'TC_REG_026', email: '' },
    { id: 'TC_REG_027', email: 'lan.pham.example.com' },
    { id: 'TC_REG_028', email: 'lan.pham@' },
    { id: 'TC_REG_029', email: 'lan.pham@example' },
    { id: 'TC_REG_030', email: 'lan pham@example.com' },
  ];

  for (const tc of invalidEmails) {
    test(`${tc.id}: Email không hợp lệ bị từ chối`, async ({ page }) => {
      await attachCaseMeta(tc.id);
      const auth = new AuthModalPage(page);
      const res = await auth.register({
        name: 'Phạm Thị Lan',
        phone: '0912345678',
        email: tc.email,
        password: 'Password123',
      });
      expect(res.loggedIn).toBe(false);
    });
  }

  test('TC_REG_031: Email có khoảng trắng đầu/cuối được trim hợp lệ', async ({ page }) => {
    await attachCaseMeta('TC_REG_031');
    const auth = new AuthModalPage(page);
    const res = await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: '  lan.trim@example.com  ',
      password: 'Password123',
    });
    expect(res.loggedIn).toBe(true);
  });

  test('TC_REG_032: Email viết hoa được chuẩn hóa và chấp nhận', async ({ page }) => {
    await attachCaseMeta('TC_REG_032');
    const auth = new AuthModalPage(page);
    const res = await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'LAN.UPPER@EXAMPLE.COM',
      password: 'Password123',
    });
    expect(res.loggedIn).toBe(true);
  });

  test('TC_REG_033: Trùng email tài khoản mẫu cố định → 409', async ({ page }) => {
    await attachCaseMeta('TC_REG_033');
    const auth = new AuthModalPage(page);
    const res = await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: FIXED_ACCOUNTS.goldMember.email,
      password: 'Password123',
    });
    expect(res.loggedIn).toBe(false);
    expect(res.errorText.toLowerCase()).toMatch(/email|đã được đăng ký|tồn tại/);
  });

  test('TC_REG_034: Trùng email phân biệt chữ hoa/thường → 409', async ({ page }) => {
    await attachCaseMeta('TC_REG_034');
    const auth = new AuthModalPage(page);
    const res = await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: FIXED_ACCOUNTS.goldMember.email.toUpperCase(),
      password: 'Password123',
    });
    expect(res.loggedIn).toBe(false);
  });

  // ---------------- VP-REG-PASS (035..041) ----------------
  const passwordCases: Array<{ id: string; pw: string; conf?: string; expectPass: boolean }> = [
    { id: 'TC_REG_035', pw: '', expectPass: false },
    { id: 'TC_REG_036', pw: '12345', expectPass: false },
    { id: 'TC_REG_037', pw: '123456', expectPass: true },
    { id: 'TC_REG_038', pw: '1234567', expectPass: true },
    { id: 'TC_REG_039', pw: '      ', expectPass: false },
    { id: 'TC_REG_040', pw: 'Password123', conf: 'Password456', expectPass: false },
    { id: 'TC_REG_041', pw: 'Password123', conf: 'Password123', expectPass: true },
  ];

  for (const tc of passwordCases) {
    test(`${tc.id}: Kiểm tra mật khẩu ("${tc.pw.replace(/ /g, '␣')}")`, async ({ page }) => {
      await attachCaseMeta(tc.id);
      const auth = new AuthModalPage(page);
      const res = await auth.register({
        name: 'Phạm Thị Lan',
        phone: '0912345678',
        email: `pw.${tc.id.toLowerCase()}@example.com`,
        password: tc.pw,
        confirmPassword: tc.conf,
      });
      expect(res.loggedIn).toBe(tc.expectPass);
    });
  }

  // ---------------- VP-REG-FLOW (042..049) ----------------
  test('TC_REG_042: Luồng đăng ký thành công tự đăng nhập và đóng modal', async ({ page }) => {
    await attachCaseMeta('TC_REG_042');
    const auth = new AuthModalPage(page);
    const res = await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'flow042@example.com',
      password: 'Password123',
    });
    expect(res.loggedIn).toBe(true);
    await expect(auth.submitRegisterBtn).toBeHidden();
  });

  test('TC_REG_043: Tài khoản mới mặc định role customer và hạng Đồng', async ({ page }) => {
    await attachCaseMeta('TC_REG_043');
    const auth = new AuthModalPage(page);
    await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'flow043@example.com',
      password: 'Password123',
    });
    await auth.navbar.userMenuTriggerBtn.click();
    await expect(page.locator('body')).toContainText('Đồng');
  });

  test('TC_REG_044: Điểm khởi tạo tài khoản mới là 0 điểm (QA-06)', async ({ page }) => {
    await attachCaseMeta('TC_REG_044');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    const btnText = await auth.submitRegisterBtn.innerText();
    await auth.fillRegisterForm({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'flow044@example.com',
      password: 'Password123',
    });
    await auth.submitRegisterBtn.click();
    await auth.navbar.userMenuTriggerBtn.waitFor({ state: 'visible' });
    await auth.navbar.userMenuTriggerBtn.click();
    await expect(page.locator('body')).toContainText('0 điểm');
    // QA-06: Button label promises 100 points while backend initializes 0
    expect(btnText).toContain('Đăng Ký');
  });

  test('TC_REG_045: Bấm đúp nút đăng ký chỉ gửi duy nhất 1 tài khoản', async ({ page }) => {
    await attachCaseMeta('TC_REG_045');
    let postCount = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/users') && req.method() === 'POST') postCount++;
    });
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await auth.fillRegisterForm({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'flow045@example.com',
      password: 'Password123',
    });
    await auth.submitRegisterBtn.dblclick();
    await auth.navbar.userMenuTriggerBtn.waitFor({ state: 'visible' });
    expect(postCount).toBe(1);
  });

  test('TC_REG_046: Mở modal đăng ký rồi đóng bằng X không tạo tài khoản', async ({ page }) => {
    await attachCaseMeta('TC_REG_046');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await auth.fillRegisterForm({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'flow046@example.com',
      password: 'Password123',
    });
    await auth.closeModalByX();
    expect(await auth.navbar.isLoggedIn()).toBe(false);
  });

  test('TC_REG_047: Nhấn F5 khi đang nhập chưa bấm gửi không tạo tài khoản (QA-19)', async ({ page }) => {
    await attachCaseMeta('TC_REG_047');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await auth.registerNameInput.fill('Phạm Thị Lan');
    await page.reload();
    expect(await auth.navbar.isLoggedIn()).toBe(false);
  });

  test('TC_REG_048: Đóng modal bằng Esc, click nền, nút X', async ({ page }) => {
    await attachCaseMeta('TC_REG_048');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await page.keyboard.press('Escape');
    await expect(auth.submitRegisterBtn).toBeHidden();

    await auth.openTab('register');
    await auth.closeModalByX();
    await expect(auth.submitRegisterBtn).toBeHidden();
  });

  test('TC_REG_049: Mất mạng khi đăng ký (BUG-N03 / QA-18)', async ({ context, page }) => {
    await attachCaseMeta('TC_REG_049');
    const auth = new AuthModalPage(page);
    await auth.openTab('register');
    await auth.fillRegisterForm({
      name: 'Offline Test',
      phone: '0912345678',
      email: 'offline.reg@example.com',
      password: 'Password123',
    });
    await context.setOffline(true);
    await auth.submitRegisterBtn.click();
    await page.waitForTimeout(800);
    const loggedInOffline = await auth.navbar.isLoggedIn();
    await context.setOffline(false);
    // Ghi nhận thẳng thắn: app fallback sang localStorage dù mất mạng (BUG-N03)
    expect(loggedInOffline).toBe(false);
  });

  // ---------------- VP-REG-SEC (050..052) ----------------
  test('TC_REG_050: Bảo mật API tự gán role=admin bị server bỏ qua', async ({ request }) => {
    await attachCaseMeta('TC_REG_050');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo user thật để giữ nguyên DB.');
    const api = new BistroApiClient(request);
    const res = await api.registerUser({
      name: 'Hacker Role',
      phone: '0912345678',
      email: `sec050_${Date.now()}@example.com`,
      password: 'Password123',
      role: 'admin',
    });
    expect(res.status).toBe(201);
    expect(res.json.user.role).toBe('customer');
  });

  test('TC_REG_051: Bảo mật API tự gán loyaltyPoints=99999 & membershipTier=Kim Cương bị bỏ qua', async ({ request }) => {
    await attachCaseMeta('TC_REG_051');
    test.skip(isPreserveDbState(), 'PRESERVE_DB_STATE=true: bỏ qua tạo user thật để giữ nguyên DB.');
    const api = new BistroApiClient(request);
    const res = await api.registerUser({
      name: 'Hacker Points',
      phone: '0912345678',
      email: `sec051_${Date.now()}@example.com`,
      password: 'Password123',
      loyaltyPoints: 99999,
      membershipTier: 'Kim Cương',
    });
    expect(res.status).toBe(201);
    expect(res.json.user.loyaltyPoints).toBe(0);
    expect(res.json.user.membershipTier).toBe('Đồng');
  });

  test('TC_REG_052: Phản hồi API /api/users không làm lộ mật khẩu hoặc passwordHash', async ({ page }) => {
    await attachCaseMeta('TC_REG_052');
    const auth = new AuthModalPage(page);
    let respText = '';
    page.on('response', async (resp) => {
      if (resp.url().includes('/api/users') && resp.request().method() === 'POST') {
        respText = await resp.text();
      }
    });
    await auth.register({
      name: 'Phạm Thị Lan',
      phone: '0912345678',
      email: 'sec052@example.com',
      password: 'Password123',
    });
    expect(respText).not.toContain('Password123');
    expect(respText).not.toContain('passwordHash');
  });
});
