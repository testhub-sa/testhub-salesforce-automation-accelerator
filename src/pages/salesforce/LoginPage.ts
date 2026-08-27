import { Page, test, expect } from '@playwright/test';
import { BasePage } from '../BasePage';
import { createLogger } from '../../utils/Logger';

/** Sandboxes typically need https://test.salesforce.com — set SF_LOGIN_URL to override. */
const SF_LOGIN_URL = process.env['SF_LOGIN_URL'] ?? 'https://login.salesforce.com';
const POST_LOGIN_URL_PATTERN = /\.salesforce\.com|\.force\.com|\.salesforce-setup\.com/;

/**
 * Locators for the Salesforce classic login page (login.salesforce.com).
 * Owned by LoginPage.
 */
export const LoginPageLocators = {
  usernameInput:      '#username',
  passwordInput:      '#password',
  loginButton:        '#Login',
  errorMessage:       '#error',
  forgotPasswordLink: '#forgot_password',
} as const;

/**
 * Post-login home-shell locators used only to confirm a successful login.
 * Kept local to avoid depending on SFReusablePage (which itself delegates
 * back to LoginPage for the login action).
 */
const POST_LOGIN_LOCATORS = {
  appLauncherButton: 'button[title="App Launcher"]',
  userNavLabel: '.userNavLabel',
} as const;

export class LoginPage extends BasePage {
  private readonly loc = LoginPageLocators;
  private readonly homeLoc = POST_LOGIN_LOCATORS;

  constructor(page: Page) {
    super(page, createLogger('SF:LoginPage'));
  }

  // ─── Navigation ──────────────────────────────────────────────────────────────

  async navigate(): Promise<void> {
    this.logger.info(`Navigating to Salesforce login → ${SF_LOGIN_URL}`);
    await this.page.goto(SF_LOGIN_URL);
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

  /**
   * Composite action — fills credentials and submits the login form.
   */
  async login(username: string, password: string): Promise<void> {
    await test.step(`Login as "${username}"`, async () => {
      this.logger.info(`Logging in as: ${username}`);
      await this.enterUsername(username);
      // Identity-first login (My Domain / scratch / sandbox orgs) reveals the
      // password field only after the username is submitted; classic single-page
      // login shows both at once. Handle both: advance past the username step
      // when the password field is not yet present.
      const pwVisible = await this.page.locator(this.loc.passwordInput)
        .isVisible().catch(() => false);
      if (!pwVisible) {
        await this.page.getByRole('button', { name: /log in|next|continue/i })
          .first().click();
        await this.page.locator(this.loc.passwordInput)
          .waitFor({ state: 'visible', timeout: 30_000 });
      }
      await this.enterPassword(password);
      // On the identity-first password step the submit control may not be #Login.
      if (await this.page.locator(this.loc.loginButton).isVisible().catch(() => false)) {
        await this.clickLogin();
      } else {
        await this.page.getByRole('button', { name: /log in|verify|continue/i })
          .first().click();
      }
    });
  }

  // ─── Assertions ──────────────────────────────────────────────────────────────

  /**
   * Verifies a successful login by waiting for the Salesforce org URL
   * and confirming the App Launcher (Lightning) or global nav is visible.
   */
  async verifyLoginSuccess(): Promise<void> {
    await test.step('Verify login success', async () => {
      this.logger.info('Verifying successful Salesforce login');
      await this.page.waitForURL(POST_LOGIN_URL_PATTERN, { timeout: 45_000 });
      // First-login identity interstitials on new/scratch orgs (e.g. "Register
      // Your Mobile Phone") sit on a post-login URL but block the home. Dismiss
      // any that appear, then wait for the Lightning shell.
      // Let the post-login redirect chain (contentDoor -> identity -> home) land
      // before deciding what page we're on.
      await this.page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
      const declinePhone = this.page.getByText(/Don.t Want to Register My Phone/i);
      if (await declinePhone.first().isVisible().catch(() => false)) {
        this.logger.info('Dismissing first-login "Register Your Mobile Phone" interstitial');
        await declinePhone.first().click();
        await this.page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
      }
      await this.verifyVisible(this.homeLoc.appLauncherButton, { timeout: 45_000 });
      this.logger.info(`Login successful — current URL: ${this.page.url()}`);
    });
  }

  /**
   * Verifies the inline error message shown on failed login attempts.
   */
  async verifyErrorMessage(expectedText: string): Promise<void> {
    this.logger.info(`Verifying login error contains: "${expectedText}"`);
    await this.verifyVisible(this.loc.errorMessage);
    await this.verifyText(this.loc.errorMessage, expectedText);
  }

  /**
   * Verifies the logged-in user's name appears in the header nav.
   */
  async verifyLoggedInUser(firstName: string): Promise<void> {
    this.logger.info(`Verifying logged-in user: "${firstName}"`);
    // Lightning Experience does not expose the classic ".userNavLabel" element.
    // The logged-in user's name is rendered in the global header ("Welcome,
    // <name>" and the profile card), so confirm the first name is present on
    // the authenticated shell.
    await expect(this.page.getByText(new RegExp(`\\b${firstName}\\b`)).first())
      .toBeVisible({ timeout: 45_000 });
  }
}
