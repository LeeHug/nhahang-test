import { Locator, Page } from '@playwright/test';

export class BookingWizardPage {
  readonly dateInput: Locator;
  readonly customTimeInput: Locator;
  readonly applyCustomTimeBtn: Locator;
  readonly guestCountValue: Locator;
  readonly guestPlusBtn: Locator;
  readonly guestMinusBtn: Locator;
  readonly gotoStep2Btn: Locator;
  readonly menuSearchInput: Locator;
  readonly gotoStep3Btn: Locator;
  readonly backToStep1Btn: Locator;
  readonly customerNameInput: Locator;
  readonly customerPhoneInput: Locator;
  readonly customerEmailInput: Locator;
  readonly specialRequestsInput: Locator;
  readonly voucherInput: Locator;
  readonly applyVoucherBtn: Locator;
  readonly submitFinalBtn: Locator;

  constructor(private readonly page: Page) {
    this.dateInput = page.locator('#booking-date-input');
    this.customTimeInput = page.locator('input[type="time"]');
    this.applyCustomTimeBtn = page.getByRole('button', { name: 'Áp dụng', exact: true });
    this.guestCountValue = page.locator('div.font-extrabold.text-xl');
    this.guestPlusBtn = page.getByRole('button', { name: '+', exact: true });
    this.guestMinusBtn = page.getByRole('button', { name: '-', exact: true });
    this.gotoStep2Btn = page.locator('#btn-goto-step-2');
    this.menuSearchInput = page.locator("input[placeholder^='Tìm món']");
    this.gotoStep3Btn = page.locator('#btn-goto-step-3');
    this.backToStep1Btn = page.getByRole('button', { name: /Quay lại chọn ngày/i });
    this.customerNameInput = page.locator('#customer-name-input');
    this.customerPhoneInput = page.locator('#customer-phone-input');
    this.customerEmailInput = page.locator('#customer-email-input');
    this.specialRequestsInput = page.locator('#special-requests-input');
    this.voucherInput = page.locator("input[placeholder*='LEGOURMET10']");
    this.applyVoucherBtn = page.getByRole('button', { name: 'Áp Dụng', exact: true });
    this.submitFinalBtn = page.locator('#btn-confirm-booking-final');
  }

  async setDate(dateIso: string): Promise<void> {
    await this.dateInput.fill(dateIso);
  }

  async pickTimeSlot(time: string): Promise<boolean> {
    const btn = this.page.getByRole('button', { name: time, exact: true });
    if ((await btn.count()) === 0) return false;
    if (await btn.first().isDisabled()) return false;
    await btn.first().click();
    return true;
  }

  async setCustomTime(hhmm: string): Promise<void> {
    await this.customTimeInput.fill(hhmm);
    if (await this.applyCustomTimeBtn.isEnabled()) {
      await this.applyCustomTimeBtn.click();
    }
  }

  async getGuestsCount(): Promise<number> {
    const raw = (await this.guestCountValue.innerText()).trim();
    return parseInt(raw, 10);
  }

  async setGuestsCount(target: number): Promise<number> {
    for (let i = 0; i < 30; i++) {
      const cur = await this.getGuestsCount();
      if (cur === target) break;
      const btn = cur < target ? this.guestPlusBtn : this.guestMinusBtn;
      if (await btn.isDisabled()) break;
      await btn.click();
    }
    return this.getGuestsCount();
  }

  async selectArea(areaName: string): Promise<void> {
    await this.page.locator('div').filter({ has: this.page.locator('h4', { hasText: areaName }) }).last().click();
  }

  getTableCard(tableNamePrefix: string): Locator {
    return this.page
      .locator('div.rounded-xl')
      .filter({ hasText: tableNamePrefix })
      .filter({ hasText: 'Sức chứa' })
      .last();
  }

  async pickTable(areaName: string, tableNamePrefix: string): Promise<void> {
    await this.selectArea(areaName);
    await this.getTableCard(tableNamePrefix).click();
  }

  async toggleMergeMode(): Promise<void> {
    const btn = this.page.getByRole('button', { name: /Ghép bàn|Hủy ghép/i }).first();
    await btn.click();
  }

  async selectOccasion(label: string): Promise<void> {
    await this.page.getByRole('button', { name: label }).first().click();
  }

  async goToStep2(): Promise<void> {
    await this.gotoStep2Btn.click();
    await this.menuSearchInput.waitFor({ state: 'visible' });
  }

  async selectCategory(categoryName: string): Promise<void> {
    await this.page.getByRole('button', { name: categoryName }).first().click();
  }

  async addDish(dishSearchName: string, qty = 1): Promise<void> {
    await this.menuSearchInput.fill(dishSearchName);
    const card = this.page.locator('div.rounded-2xl').filter({ hasText: dishSearchName }).first();
    const addBtn = card.getByRole('button', { name: 'Thêm', exact: true });
    await addBtn.click();
    if (qty > 1) {
      const plusBtn = card.locator('div.bg-stone-100 button').last();
      for (let i = 1; i < qty; i++) {
        await plusBtn.click();
      }
    }
  }

  async goToStep3(): Promise<void> {
    await this.gotoStep3Btn.click();
    await this.customerNameInput.waitFor({ state: 'visible' });
  }

  async fillContact(params: { name?: string; phone?: string; email?: string; note?: string }): Promise<void> {
    if (params.name !== undefined) await this.customerNameInput.fill(params.name);
    if (params.phone !== undefined) await this.customerPhoneInput.fill(params.phone);
    if (params.email !== undefined) await this.customerEmailInput.fill(params.email);
    if (params.note !== undefined) await this.specialRequestsInput.fill(params.note);
  }

  async applyVoucher(code: string): Promise<void> {
    await this.voucherInput.fill(code);
    await this.applyVoucherBtn.click();
  }

  async enableMaxPointsRedemption(): Promise<void> {
    const checkbox = this.page.locator('input[type="checkbox"]').last();
    if (!(await checkbox.isChecked())) {
      await checkbox.check();
    }
  }

  async submitBooking(timeoutMs = 7000): Promise<{ bookingCode: string | null; bodyText: string }> {
    await this.submitFinalBtn.click();
    const deadline = Date.now() + timeoutMs;
    const CODE_RE = /\b(LGB-[A-Z0-9]{4,6}|BK-\d{3,5})\b/;

    while (Date.now() < deadline) {
      const bodyText = await this.page.locator('body').innerText();
      if (bodyText.includes('Không Thể Hoàn Tất')) {
        return { bookingCode: null, bodyText };
      }
      const m = bodyText.match(CODE_RE);
      if (m) {
        return { bookingCode: m[1], bodyText };
      }
      await this.page.waitForTimeout(180);
    }

    const bodyText = await this.page.locator('body').innerText();
    return { bookingCode: null, bodyText };
  }
}
