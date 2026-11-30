import { Locator, Page } from '@playwright/test';
import { NavbarPage } from './NavbarPage';

export class AuthModalPage {
  readonly navbar: NavbarPage;
  readonly loginIdentifierInput: Locator;
  readonly loginPasswordInput: Locator;
  readonly submitLoginBtn: Locator;
  readonly registerNameInput: Locator;
  readonly registerPhoneInput: Locator;
  readonly registerEmailInput: Locator;
  readonly registerPasswordInput: Locator;
  readonly registerConfirmPasswordInput: Locator;
  readonly submitRegisterBtn: Locator;
  readonly rememberMeCheckbox: Locator;

  constructor(private readonly page: Page) {
    this.navbar = new NavbarPage(page);
    this.loginIdentifierInput = page.locator('#login-identifier-input');
    this.loginPasswordInput = page.locator('#login-password-input');
    this.submitLoginBtn = page.locator('#submit-login-btn');
    this.registerNameInput = page.locator('#register-name-input');
    this.registerPhoneInput = page.locator('#register-phone-input');
    this.registerEmailInput = page.locator('#register-email-input');
    this.registerPasswordInput = page.locator("input[placeholder='Tối thiểu 6 ký tự']").first();
    this.registerConfirmPasswordInput = page.locator("input[placeholder='Nhập lại mật khẩu']");
    this.submitRegisterBtn = page.locator('#submit-register-btn');
    this.rememberMeCheckbox = page.locator('input[type="checkbox"]').first();
  }

  async openTab(tab: 'login' | 'register'): Promise<void> {
    await this.navbar.openAuthModal();
    if (tab === 'register') {
      await this.page.getByRole('button', { name: 'Đăng Ký Mới', exact: true }).click();
      await this.registerNameInput.waitFor({ state: 'visible' });
    } else {
      await this.page.getByRole('button', { name: 'Đăng Nhập', exact: true }).last().click();
      await this.loginIdentifierInput.waitFor({ state: 'visible' });
    }
  }

  async fillRegisterForm(params: {
    name: string;
    phone: string;
    email: string;
    password: string;
    confirmPassword?: string;
  }): Promise<void> {
    await this.registerNameInput.fill(params.name);
    await this.registerPhoneInput.fill(params.phone);
    await this.registerEmailInput.fill(params.email);
    await this.registerPasswordInput.fill(params.password);
    await this.registerConfirmPasswordInput.fill(params.confirmPassword ?? params.password);
  }

  async register(params: {
    name: string;
    phone: string;
    email: string;
    password: string;
    confirmPassword?: string;
  }): Promise<{ loggedIn: boolean; errorText: string }> {
    await this.openTab('register');
    await this.fillRegisterForm(params);
    await this.submitRegisterBtn.click();

    await Promise.race([
      this.navbar.userMenuTriggerBtn.waitFor({ state: 'visible', timeout: 3500 }).catch(() => {}),
      this.page.locator('.text-rose-600, .text-rose-700, .bg-rose-50').first().waitFor({ state: 'visible', timeout: 3500 }).catch(() => {}),
    ]);
    await this.page.waitForTimeout(180);

    return {
      loggedIn: await this.navbar.isLoggedIn(),
      errorText: await this.getErrorText(),
    };
  }

  async login(identifier: string, password: string): Promise<{ loggedIn: boolean; errorText: string }> {
    await this.openTab('login');
    await this.loginIdentifierInput.fill(identifier);
    await this.loginPasswordInput.fill(password);
    await this.submitLoginBtn.click();

    await Promise.race([
      this.navbar.userMenuTriggerBtn.waitFor({ state: 'visible', timeout: 3500 }).catch(() => {}),
      this.page.locator('.text-rose-600, .text-rose-700, .bg-rose-50').first().waitFor({ state: 'visible', timeout: 3500 }).catch(() => {}),
    ]);
    await this.page.waitForTimeout(180);

    return {
      loggedIn: await this.navbar.isLoggedIn(),
      errorText: await this.getErrorText(),
    };
  }

  async getErrorText(): Promise<string> {
    const loc = this.page.locator('.text-rose-600, .text-rose-700, .bg-rose-50 p');
    const count = await loc.count();
    const msgs: string[] = [];
    for (let i = 0; i < count; i++) {
      const txt = (await loc.nth(i).innerText().catch(() => '')).trim();
      if (txt) msgs.push(txt);
    }
    return Array.from(new Set(msgs)).join(' | ');
  }

  async closeModalByX(): Promise<void> {
    const xBtn = this.page.locator('div.fixed button').filter({ has: this.page.locator('svg.lucide-x') }).first();
    await xBtn.click();
  }
}
