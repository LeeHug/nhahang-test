import { expect, Page, test } from '@playwright/test';
import * as allure from 'allure-js-commons';
import { TEST_CASES_BY_ID } from './testCasesMeta';

export function isPreserveDbState(): boolean {
  return process.env.PRESERVE_DB_STATE !== 'false';
}

const SEVERITY_MAP: Record<string, 'critical' | 'normal' | 'minor'> = {
  Cao: 'critical',
  'Trung bình': 'normal',
  Thấp: 'minor',
};

export async function attachCaseMeta(tcId: string): Promise<void> {
  const tc = TEST_CASES_BY_ID[tcId];
  if (!tc) return;

  const bucket =
    tc.qaIds.length > 0 ? 'qa-pending' : tc.knownBugId ? 'known-bug' : 'confirmed';

  const info = test.info();
  info.annotations.push(
    { type: 'stlc-bucket', description: bucket },
    { type: 'requirement', description: tc.refRequirement },
    { type: 'viewpoint', description: tc.viewpointId },
    { type: 'priority', description: tc.priority },
    { type: 'technique', description: tc.technique }
  );
  if (tc.qaIds.length > 0) {
    info.annotations.push({ type: 'qa-pending', description: tc.qaIds.join(', ') });
  }
  if (tc.knownBugId) {
    info.annotations.push({ type: 'known-bug', description: tc.knownBugId });
  }

  await allure.epic('Le Gourmet Bistro — Automated QA Suite');
  await allure.feature(tc.moduleLabel);
  await allure.story(`${tc.viewpointId} • ${tc.subGroup}`);
  await allure.severity(SEVERITY_MAP[tc.priority] || 'normal');
  await allure.tag(tc.module);
  await allure.tag(tc.technique);
  await allure.tag(tc.viewpointId);
  await allure.tag(bucket);
  for (const qa of tc.qaIds) {
    await allure.tag(qa);
  }
  if (tc.knownBugId) {
    await allure.tag(tc.knownBugId);
  }
  await allure.parameter('TestCaseID', tc.id);
  await allure.parameter('STLCBucket', bucket);
  await allure.parameter('Requirement', tc.refRequirement);
  await allure.parameter('Viewpoint', tc.viewpointId);
  await allure.description(
    `[${tc.id}] ${tc.title}\nRequirement: ${tc.refRequirement}\nTechnique: ${tc.technique}\nSTLC Bucket: ${bucket}\nExpected: ${tc.expectedResult}`
  );
}

/**
 * Khi PRESERVE_DB_STATE=true (chỉ chạy trên dữ liệu mẫu cố định để giữ nguyên trạng database),
 * mọi request đọc/lookup/validation vẫn đi thẳng qua server thật,
 * còn các thao tác ghi tạo/hủy đơn hoặc đăng ký thử sẽ được chặn tại tầng Playwright network
 * với phản hồi chuẩn hợp đồng API để không làm bẩn DB Local/Staging.
 */
export async function installSafeCreateReservationGuard(
  page: Page,
  mode: 'success' | 'conflict-409' | 'rate-limit-429' | 'cancel-success' = 'success',
  customBookingCode = 'LGB-QA999'
): Promise<{ capturedPayloads: any[] }> {
  const capturedPayloads: any[] = [];
  if (!isPreserveDbState()) {
    return { capturedPayloads };
  }

  await page.route('**/api/reservations', async (route) => {
    if (route.request().method() !== 'POST') {
      return route.continue();
    }
    const payload = route.request().postDataJSON() || {};
    capturedPayloads.push(payload);

    if (mode === 'conflict-409') {
      return route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Bàn vừa được khách khác đặt trong khung giờ này. Vui lòng chọn bàn khác hoặc khung giờ cách ít nhất 120 phút.',
          code: 'TABLE_SLOT_CONFLICT',
        }),
      });
    }

    if (mode === 'rate-limit-429') {
      return route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Quá nhiều yêu cầu đặt bàn trong thời gian ngắn. Vui lòng thử lại sau 1 phút.',
          code: 'RESERVATION_RATE_LIMIT',
        }),
      });
    }

    return route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        id: `res-sandbox-${Date.now()}`,
        bookingCode: customBookingCode,
        ...payload,
        status: 'pending',
        createdAt: new Date().toISOString(),
        emailConfirmationSent: Boolean(payload.customerEmail),
      }),
    });
  });

  await page.route('**/api/reservations/*/cancel', async (route) => {
    if (route.request().method() !== 'POST') {
      return route.continue();
    }
    const payload = route.request().postDataJSON() || {};
    capturedPayloads.push(payload);
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        reservation: {
          id: 'res-sandbox-cancel',
          bookingCode: customBookingCode,
          customerName: 'Lê Hùng',
          customerPhone: payload.customerPhone || '0918987654',
          bookingDate: new Date().toISOString().slice(0, 10),
          arrivalTime: '19:00',
          tableName: 'Bàn M-04 (Góc lãng mạn)',
          guestCount: 2,
          preOrderTotal: 520000,
          status: 'cancelled',
        },
        message: 'Đã hủy đặt bàn thành công.',
      }),
    });
  });

  await page.route('**/api/email-logs**', async (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    }
    return route.continue();
  });

  return { capturedPayloads };
}

export async function installSafeRegisterGuard(page: Page): Promise<{ capturedPayloads: any[] }> {
  const capturedPayloads: any[] = [];
  if (!isPreserveDbState()) {
    return { capturedPayloads };
  }

  await page.route('**/api/users', async (route) => {
    if (route.request().method() !== 'POST') {
      return route.continue();
    }
    const payload = route.request().postDataJSON() || {};
    capturedPayloads.push(payload);

    if (String(payload.email || '').toLowerCase() === 'leehung.work03@gmail.com') {
      return route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Email này đã được đăng ký tài khoản. Vui lòng đăng nhập!',
          code: 'EMAIL_EXISTS',
        }),
      });
    }

    return route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        token: 'qa.sandbox.jwt.token',
        user: {
          id: `user-sandbox-${Date.now()}`,
          name: String(payload.name || '').trim(),
          phone: String(payload.phone || '').trim(),
          email: String(payload.email || '').trim().toLowerCase(),
          role: 'customer',
          loyaltyPoints: 0,
          membershipTier: 'Đồng',
          favoriteDishIds: [],
          createdAt: new Date().toISOString(),
        },
      }),
    });
  });

  return { capturedPayloads };
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 2);
}

export async function clearSessionStorage(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}
