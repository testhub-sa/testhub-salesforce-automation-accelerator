import { Page, test } from '@playwright/test';
import { BasePage } from '../BasePage';
import { createLogger } from '../../utils/Logger';

/** Sandboxes typically need https://test.salesforce.com — set SF_LOGIN_URL to override. */
const SF_LOGIN_URL = process.env['SF_LOGIN_URL'] ?? 'https://login.salesforce.com';
// Salesforce lands Setup on *.my.salesforce-setup.com, which the old pattern
// (/\.salesforce\.com|\.force\.com/) does not match — the hyphen breaks it. It
// only ever passed by racing an intermediate redirect, so the check was flaky
// rather than working.
const POST_LOGIN_URL_PATTERN = /\.salesforce\.com|\.salesforce-setup\.com|\.force\.com/;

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

      // Salesforce now serves an IDENTITY-FIRST login: the username page has no
      // password field at all, and the password step only renders after the
      // username is submitted. Filling both up front times out on #password.
      // Legacy single-page orgs still work — the extra submit is skipped when
      // the field is already there.
      const passwordVisible = await this.page
        .locator(this.loc.passwordInput)
        .isVisible()
        .catch(() => false);
      if (!passwordVisible) {
        await this.clickLogin();
        await this.waitForVisible(this.loc.passwordInput);
      }

      await this.enterPassword(password);
      await this.clickLogin();

      // First login into a fresh org redirects through contentDoor to
      // "Register Your Mobile Phone" before the app. An instant isVisible()
      // check loses that race — the prompt has not rendered yet — so wait for
      // it properly and treat "never appeared" as the normal case.
      // "Remind Me Later" over "I Don't Want to Register My Phone" on purpose:
      // a test should not permanently alter the user's security preferences.
      const remindLater = this.page.getByText('Remind Me Later', { exact: false });
      try {
        await remindLater.click({ timeout: 20_000 });
        this.logger.info('Dismissed the mobile-phone registration prompt');
      } catch {
        // Prompt not shown — already dismissed, or an org that never asks.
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
    await this.verifyText(this.homeLoc.userNavLabel, firstName, { timeout: 45_000 });
  }
}
