import { Page, test } from '@playwright/test';
import { BasePage } from '../BasePage';
import { createLogger } from '../../utils/Logger';
import { getCurrentPage } from '../../keywords/context';

/** Sandboxes typically need https://test.salesforce.com — set SF_LOGIN_URL to override. */
const SF_LOGIN_URL = process.env['SF_LOGIN_URL'] ?? 'https://login.salesforce.com';
const POST_LOGIN_URL_PATTERN = /\.salesforce\.com|\.force\.com/;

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
 * Kept local to avoid depending on SFReusableActions (which itself delegates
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
   *
   * Some orgs' My Domain login page (identity-first / "username first"
   * authentication) shows only the username field and a Next/Log In button;
   * the password field only appears after that first submit. Others show
   * both fields together on one screen. Handle both without assuming which:
   * submit the username first, and only click again if the password field
   * wasn't already on the page.
   */
  async login(username: string, password: string): Promise<void> {
    await test.step(`Login as "${username}"`, async () => {
      this.logger.info(`Logging in as: ${username}`);
      await this.enterUsername(username);

      if (!(await this.isVisible(this.loc.passwordInput))) {
        await this.clickLogin();
        await this.waitForVisible(this.loc.passwordInput);
      }

      await this.enterPassword(password);
      await this.clickLogin();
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

/**
 * Keyword functions for `LoginPage`'s own actions — the login-screen-specific
 * steps that don't belong on `SFReusableActions` (see `loginToSalesforce` in
 * `src/keywords/genericKeywords.ts` for the composite that already navigates
 * + logs in + verifies in one call).
 *
 * Not meant to be imported from this file directly in a spec — import the
 * `keywords` namespace from `src/keywords/index.ts` instead (which re-exports
 * these), paired with `test` from `src/keywords/fixtures` (not
 * `@playwright/test`) so the current page is wired automatically before each test:
 *
 *   import { test } from '../../src/keywords/fixtures';
 *   import * as keywords from '../../src/keywords';
 *
 *   await keywords.navigateToLogin();
 *   await keywords.login(username, password);
 *   await keywords.verifyLoginSuccess();
 */
function instance(): LoginPage {
  return new LoginPage(getCurrentPage());
}

export const navigateToLogin = () => instance().navigate();
export const enterUsername = (username: string) => instance().enterUsername(username);
export const enterPassword = (password: string) => instance().enterPassword(password);
export const clickLogin = () => instance().clickLogin();
export const login = (username: string, password: string) => instance().login(username, password);
export const verifyLoginSuccess = () => instance().verifyLoginSuccess();
export const verifyLoginError = (expectedText: string) => instance().verifyErrorMessage(expectedText);
export const verifyLoggedInUser = (firstName: string) => instance().verifyLoggedInUser(firstName);
