import { Locator, Page } from '@playwright/test';

export class NavbarPage {
  readonly bookingModeBtn: Locator;
  readonly menuModeBtn: Locator;
  readonly lookupBtn: Locator;
  readonly loginOpenBtn: Locator;
  readonly userMenuTriggerBtn: Locator;

  constructor(private readonly page: Page) {
    this.bookingModeBtn = page.locator('#nav-booking-mode-btn');
    this.menuModeBtn = page.locator('#nav-menu-mode-btn');
    this.lookupBtn = page.locator('#lookup-reservation-btn');
    this.loginOpenBtn = page.locator('#open-auth-modal-btn');
    this.userMenuTriggerBtn = page.locator('#user-menu-trigger-btn');
  }

  async gotoHome(): Promise<void> {
    await this.page.goto('/');
    await this.page.locator('#booking-date-input').waitFor({ state: 'visible' });
  }

  async isLoggedIn(): Promise<boolean> {
    return (await this.userMenuTriggerBtn.count()) > 0;
  }

  async openAuthModal(): Promise<void> {
    if (await this.isLoggedIn()) {
      await this.logout();
    }
    await this.loginOpenBtn.click();
  }

  async openLookupModal(): Promise<void> {
    await this.lookupBtn.click();
    await this.page.locator("input[placeholder='VD: BK-1003']").waitFor({ state: 'visible' });
  }

  async openUserProfile(): Promise<void> {
    await this.userMenuTriggerBtn.click();
    await this.page.getByRole('button', { name: /Hồ sơ|Lịch sử đặt bàn/i }).first().click();
  }

  async logout(): Promise<void> {
    const directLogout = this.page.getByRole('button', { name: /Đăng [Xx]uất/ });
    if ((await directLogout.count()) > 0 && (await directLogout.first().isVisible())) {
      await directLogout.first().click();
      await this.loginOpenBtn.waitFor({ state: 'visible', timeout: 5000 });
      return;
    }
    if (await this.isLoggedIn()) {
      await this.userMenuTriggerBtn.click();
      await this.page.getByRole('button', { name: /Đăng [Xx]uất/ }).first().click();
      await this.loginOpenBtn.waitFor({ state: 'visible', timeout: 5000 });
    }
  }
}
