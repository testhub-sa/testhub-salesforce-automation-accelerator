import { Page, test } from '@playwright/test';
import { BasePage } from '../BasePage';
import { createLogger } from '../../utils/Logger';

/**
 * Public QA practice site — used here only to demo that BasePage /
 * ElementUtilActions work against any web app, not just Salesforce.
 * "tomsmith" / "SuperSecretPassword!" are the site's own published
 * demo credentials, not a real secret; still routed through env vars
 * (with these as fallback defaults) to follow the project's no-hardcoded-
 * credentials convention.
 */
const DEMO_BASE_URL = process.env['DEMO_BASE_URL'] ?? 'https://the-internet.herokuapp.com';
const DEMO_USERNAME = process.env['DEMO_USERNAME'] ?? 'tomsmith';
const DEMO_PASSWORD = process.env['DEMO_PASSWORD'] ?? 'SuperSecretPassword!';

export const DemoLoginPageLocators = {
  usernameInput: '#username',
  passwordInput: '#password',
  loginButton:   'button[type="submit"]',
  flashMessage:  '#flash',
  secureHeader:  'div.example h2',
  logoutButton:  'a[href="/logout"]',
} as const;

export class DemoLoginPage extends BasePage {
  private readonly loc = DemoLoginPageLocators;

  constructor(page: Page) {
    super(page, createLogger('Demo:LoginPage'));
  }

  // ─── Navigation ──────────────────────────────────────────────────────────────

  async navigate(): Promise<void> {
    const url = `${DEMO_BASE_URL}/login`;
    this.logger.info(`Navigating to demo login → ${url}`);
    await this.page.goto(url);
    await this.waitForVisible(this.loc.usernameInput);
  }

  // ─── Actions ─────────────────────────────────────────────────────────────────

  async enterUsername(username: string): Promise<void> {
    await this.fill(this.loc.usernameInput, username);
  }

  async enterPassword(password: string): Promise<void> {
    await this.fill(this.loc.passwordInput, password, { sensitive: true });
  }

  async clickLogin(): Promise<void> {
    await this.click(this.loc.loginButton);
  }

  /** Composite action — fills credentials and submits the login form. */
  async login(username: string = DEMO_USERNAME, password: string = DEMO_PASSWORD): Promise<void> {
    await test.step(`Login as "${username}"`, async () => {
      this.logger.info(`Logging in as: ${username}`);
      await this.enterUsername(username);
      await this.enterPassword(password);
      await this.clickLogin();
    });
  }

  async logout(): Promise<void> {
    await test.step('Logout', async () => {
      await this.click(this.loc.logoutButton);
    });
  }

  // ─── Assertions ──────────────────────────────────────────────────────────────

  async verifyLoginSuccess(): Promise<void> {
    await test.step('Verify login success', async () => {
      await this.verifyURL(/\/secure$/);
      await this.verifyVisible(this.loc.secureHeader);
      await this.verifyText(this.loc.secureHeader, 'Secure Area');
      await this.verifyText(this.loc.flashMessage, 'You logged into a secure area');
    });
  }

  async verifyLoginError(expectedText: string): Promise<void> {
    await test.step('Verify login error', async () => {
      await this.verifyVisible(this.loc.flashMessage);
      await this.verifyText(this.loc.flashMessage, expectedText);
    });
  }

  async verifyLoggedOut(): Promise<void> {
    await test.step('Verify logout', async () => {
      await this.verifyURL(/\/login$/);
      await this.verifyText(this.loc.flashMessage, 'You logged out of the secure area');
    });
  }
}
