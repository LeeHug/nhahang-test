import { Locator, Page } from '@playwright/test';
import { NavbarPage } from './NavbarPage';

export class LookupCancelPage {
  readonly navbar: NavbarPage;
  readonly codeInput: Locator;
  readonly phoneInput: Locator;
  readonly submitLookupBtn: Locator;
  readonly cancelBookingBtn: Locator;
  readonly confirmCancelBtn: Locator;
  readonly keepBookingBtn: Locator;

  constructor(private readonly page: Page) {
    this.navbar = new NavbarPage(page);
    this.codeInput = page.locator("input[placeholder='VD: BK-1003']");
    this.phoneInput = page.locator("input[placeholder='VD: 0987654321']");
    this.submitLookupBtn = page.getByRole('button', { name: /Xác Thực/i });
    this.cancelBookingBtn = page.getByRole('button', { name: 'Hủy Đặt Bàn', exact: true });
    this.confirmCancelBtn = page.getByRole('button', { name: /Xác Nhận Hủy/i });
    this.keepBookingBtn = page.getByRole('button', { name: 'Giữ Lại Đặt Bàn', exact: true });
  }

  async lookup(code: string, phone: string): Promise<string> {
    await this.navbar.openLookupModal();
    await this.codeInput.fill(code);
    await this.phoneInput.fill(phone);
    await this.submitLookupBtn.click();
    await this.page.waitForTimeout(350);
    return this.page.locator('body').innerText();
  }

  async openCancelModal(): Promise<string> {
    await this.cancelBookingBtn.click();
    await this.page.waitForTimeout(250);
    return this.page.locator('body').innerText();
  }

  async selectFirstCancelReasonAndConfirm(): Promise<string> {
    const radio = this.page.locator('input[type="radio"]').first();
    if ((await radio.count()) > 0) {
      await radio.check();
    }
    await this.confirmCancelBtn.click();
    await this.page.waitForTimeout(450);
    return this.page.locator('body').innerText();
  }
}
