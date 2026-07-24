import { expect, Locator, Page, test } from '@playwright/test';
import * as path from 'path';
import { IBasePage, ActionOptions, TypeOptions, WaitOptions } from '../interfaces/IBasePage';
import { ILogger } from '../interfaces/ILogger';
import { IRetryHandler, RetryOptions } from '../interfaces/IRetryHandler';
import { createLogger } from '../utils/Logger';
import { RetryHandler } from '../utils/RetryHandler';

const DEFAULT_TIMEOUT = 30_000;
const DEFAULT_TYPE_DELAY = 50;
const SCREENSHOT_DIR = 'screenshots';
const SPINNER_LOCATOR = '.slds-spinner_container, .slds-spinner, lightning-spinner';
const REDACTED = '••••••••';

/**
 * Abstract base class for all page objects.
 *
 * SOLID adherence:
 *  S – each method handles one interaction concern
 *  O – subclasses extend without modifying this class
 *  L – any subclass is substitutable for BasePage
 *  I – IBasePage exposes only what page objects need; ILogger / IRetryHandler are separate contracts
 *  D – depends on ILogger and IRetryHandler abstractions, not concrete implementations
 *
 * Retry policy: click/fill/type/selectDropdown rely solely on Playwright's own
 * actionability retrying (visible, stable, enabled, receives-events) within the
 * given timeout. They do NOT wrap themselves in an outer retry loop — retrying
 * a whole action sequence on top of Playwright's retrying just multiplies the
 * effective timeout and risks re-submitting an action that actually succeeded.
 * Use `withRetry()` explicitly for flows that must repeat a multi-step sequence
 * (e.g. a lookup search that occasionally needs re-typing).
 */
export abstract class BasePage implements IBasePage {
  protected readonly page: Page;
  protected readonly logger: ILogger;
  private readonly retryHandler: IRetryHandler;

  constructor(
    page: Page,
    logger: ILogger = createLogger('BasePage'),
    retryHandler?: IRetryHandler
  ) {
    this.page = page;
    this.logger = logger;
    this.retryHandler = retryHandler ?? new RetryHandler(createLogger('RetryHandler'));
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private resolve(locator: string | Locator): Locator {
    return typeof locator === 'string' ? this.page.locator(locator) : locator;
  }

  private label(locator: string | Locator): string {
    return typeof locator === 'string' ? locator : '<Locator>';
  }

  // ─── Interactions ────────────────────────────────────────────────────────────

  async click(locator: string | Locator, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`click → ${target}`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.click({ timeout });

    this.logger.debug(`click done → ${target}`);
  }

  async fill(locator: string | Locator, value: string, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT, sensitive = false } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`fill → ${target} | value: "${sensitive ? REDACTED : value}"`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.clear();
    await el.fill(value, { timeout });

    this.logger.debug(`fill done → ${target}`);
  }

  /**
   * Simulates keystroke-by-keystroke input — useful when `fill` bypasses JS event listeners.
   */
  async type(locator: string | Locator, text: string, options?: TypeOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT, delay = DEFAULT_TYPE_DELAY, sensitive = false } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`type → ${target} | text: "${sensitive ? REDACTED : text}"`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.clear();
    await el.pressSequentially(text, { delay });

    this.logger.debug(`type done → ${target}`);
  }

  /**
   * Selects an option from a native `<select>` element by value, label, or index.
   * For custom (div-based) dropdowns, override this method in the child page object.
   */
  async selectDropdown(
    locator: string | Locator,
    value: string,
    options?: ActionOptions
  ): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`selectDropdown → ${target} | value: "${value}"`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.selectOption(value, { timeout });

    this.logger.debug(`selectDropdown done → ${target}`);
  }

  async hover(locator: string | Locator, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`hover → ${target}`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.hover({ timeout });

    this.logger.debug(`hover done → ${target}`);
  }

  async pressKey(locator: string | Locator, key: string, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`pressKey → ${target} | key: "${key}"`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.press(key, { timeout });

    this.logger.debug(`pressKey done → ${target}`);
  }

  async doubleClick(locator: string | Locator, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`doubleClick → ${target}`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.dblclick({ timeout });

    this.logger.debug(`doubleClick done → ${target}`);
  }

  async rightClick(locator: string | Locator, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`rightClick → ${target}`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.click({ button: 'right', timeout });

    this.logger.debug(`rightClick done → ${target}`);
  }

  /**
   * Selects an option from a native `<select>` element by index.
   * See `selectDropdown` for selecting by value.
   */
  async selectDropdownByIndex(locator: string | Locator, index: number, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`selectDropdownByIndex → ${target} | index: ${index}`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.selectOption({ index }, { timeout });

    this.logger.debug(`selectDropdownByIndex done → ${target}`);
  }

  async scrollIntoViewIfNeeded(locator: string | Locator, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.debug(`scrollIntoViewIfNeeded → ${target}`);
    await this.resolve(locator).scrollIntoViewIfNeeded({ timeout });
  }

  // ─── Waits ───────────────────────────────────────────────────────────────────

  async waitForVisible(locator: string | Locator, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`waitForVisible → ${target}`);
    await this.resolve(locator).waitFor({ state: 'visible', timeout });
    this.logger.debug(`element visible → ${target}`);
  }

  async waitForHidden(locator: string | Locator, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`waitForHidden → ${target}`);
    await this.resolve(locator).waitFor({ state: 'hidden', timeout });
    this.logger.debug(`element hidden → ${target}`);
  }

  /**
   * Waits for the Lightning loading spinner to disappear, if one is present.
   * Salesforce overlays a spinner during data load/re-render; interacting with
   * the page while it's up is a common source of stale-element flakiness.
   * A missing/absent spinner is not an error — this resolves immediately.
   */
  async waitForSpinnerHidden(options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const spinner = this.page.locator(SPINNER_LOCATOR).first();

    if (!(await spinner.isVisible().catch(() => false))) {
      return;
    }

    this.logger.debug('waitForSpinnerHidden → spinner visible, waiting for it to clear');
    await spinner.waitFor({ state: 'hidden', timeout }).catch(() => {
      this.logger.warn(`waitForSpinnerHidden → spinner still visible after ${timeout}ms`);
    });
  }

  // ─── Reads ───────────────────────────────────────────────────────────────────

  /** Returns the trimmed visible text of an element, waiting for it to appear first. */
  async getText(locator: string | Locator, options?: WaitOptions): Promise<string> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    return (await el.innerText()).trim();
  }

  /**
   * Non-throwing, non-retrying visibility check for conditional flows
   * (e.g. "is there a validation error before I proceed?").
   * For assertions, prefer `verifyVisible` / `verifyHidden`.
   */
  async isVisible(locator: string | Locator): Promise<boolean> {
    return this.resolve(locator).isVisible();
  }

  /** Non-throwing, non-retrying enabled check — see `isVisible` for usage guidance. */
  async isEnabled(locator: string | Locator): Promise<boolean> {
    return this.resolve(locator).isEnabled();
  }

  /** Non-throwing, non-retrying checked check (radio/checkbox) — see `isVisible` for usage guidance. */
  async isChecked(locator: string | Locator): Promise<boolean> {
    return this.resolve(locator).isChecked();
  }

  /** Non-throwing, non-retrying editable check — see `isVisible` for usage guidance. */
  async isEditable(locator: string | Locator): Promise<boolean> {
    return this.resolve(locator).isEditable();
  }

  /** Returns the current input value of a text field, waiting for it to appear first. */
  async getInputValue(locator: string | Locator, options?: WaitOptions): Promise<string> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    return el.inputValue({ timeout });
  }

  // ─── Assertions ──────────────────────────────────────────────────────────────

  /**
   * Asserts that the element contains the expected text.
   * Uses Playwright's built-in auto-waiting via `expect`.
   */
  async verifyText(
    locator: string | Locator,
    expectedText: string,
    options?: WaitOptions
  ): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`verifyText → ${target} | expected: "${expectedText}"`);

    const el = this.resolve(locator);
    await expect(el).toContainText(expectedText, { timeout });

    this.logger.info(`verifyText passed → "${expectedText}" found in ${target}`);
  }

  /**
   * Asserts that the element is visible in the viewport.
   * Uses Playwright's built-in auto-waiting via `expect`.
   */
  async verifyVisible(locator: string | Locator, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`verifyVisible → ${target}`);

    const el = this.resolve(locator);
    await expect(el).toBeVisible({ timeout });

    this.logger.info(`verifyVisible passed → ${target}`);
  }

  /** Asserts that the element is hidden or detached. */
  async verifyHidden(locator: string | Locator, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`verifyHidden → ${target}`);

    await expect(this.resolve(locator)).toBeHidden({ timeout });

    this.logger.info(`verifyHidden passed → ${target}`);
  }

  /** Asserts that the element is enabled (not disabled). */
  async verifyEnabled(locator: string | Locator, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`verifyEnabled → ${target}`);

    await expect(this.resolve(locator)).toBeEnabled({ timeout });

    this.logger.info(`verifyEnabled passed → ${target}`);
  }

  /** Asserts that the element is disabled. */
  async verifyDisabled(locator: string | Locator, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`verifyDisabled → ${target}`);

    await expect(this.resolve(locator)).toBeDisabled({ timeout });

    this.logger.info(`verifyDisabled passed → ${target}`);
  }

  /** Asserts that a checkbox/radio element is checked. */
  async verifyChecked(locator: string | Locator, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`verifyChecked → ${target}`);

    await expect(this.resolve(locator)).toBeChecked({ timeout });

    this.logger.info(`verifyChecked passed → ${target}`);
  }

  /** Asserts that a locator resolves to exactly `count` elements. */
  async verifyCount(locator: string | Locator, count: number, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`verifyCount → ${target} | expected: ${count}`);

    await expect(this.resolve(locator)).toHaveCount(count, { timeout });

    this.logger.info(`verifyCount passed → ${target}`);
  }

  /** Asserts that an element's attribute matches the expected value. */
  async verifyAttribute(
    locator: string | Locator,
    attribute: string,
    expectedValue: string | RegExp,
    options?: WaitOptions
  ): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`verifyAttribute → ${target} | ${attribute} = "${expectedValue}"`);

    await expect(this.resolve(locator)).toHaveAttribute(attribute, expectedValue, { timeout });

    this.logger.info(`verifyAttribute passed → ${target}`);
  }

  /** Asserts that the current page URL matches the expected string or pattern. */
  async verifyURL(expected: string | RegExp, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    this.logger.info(`verifyURL → expected: "${expected}"`);

    await expect(this.page).toHaveURL(expected, { timeout });

    this.logger.info('verifyURL passed');
  }

  // ─── Utilities ───────────────────────────────────────────────────────────────

  /**
   * Captures a full-page screenshot, saves it under the `screenshots/` directory,
   * and attaches it to the currently running test's report.
   * Returns the raw PNG buffer for further use.
   */
  async captureScreenshot(name?: string): Promise<Buffer> {
    const attachmentName = name ?? `screenshot-${Date.now()}`;
    const filePath = path.join(SCREENSHOT_DIR, `${attachmentName}.png`);
    this.logger.info(`captureScreenshot → ${filePath}`);

    const buffer = await this.page.screenshot({ path: filePath, fullPage: true });
    await test.info().attach(attachmentName, { body: buffer, contentType: 'image/png' });

    this.logger.info(`screenshot saved → ${filePath}`);
    return buffer;
  }

  /**
   * Sets files on a native `<input type="file">` element.
   * @param filePaths - Absolute path(s) to the file(s) to upload.
   */
  async uploadFile(locator: string | Locator, filePaths: string | string[]): Promise<void> {
    const target = this.label(locator);
    const paths = Array.isArray(filePaths) ? filePaths : [filePaths];
    this.logger.info(`uploadFile → ${target} | files: [${paths.join(', ')}]`);

    const el = this.resolve(locator);
    await el.setInputFiles(paths);

    this.logger.info(`uploadFile done → ${target}`);
  }

  /**
   * Explicit, opt-in retry of an arbitrary action. Basic interactions
   * (click/fill/type/selectDropdown) intentionally do NOT use this — see
   * the class-level doc comment. Reach for this only for multi-step
   * sequences that must be repeated as a whole on failure.
   */
  async withRetry<T>(
    action: () => Promise<T>,
    description = 'action',
    options?: RetryOptions
  ): Promise<T> {
    return this.retryHandler.execute(action, description, options);
  }
}
