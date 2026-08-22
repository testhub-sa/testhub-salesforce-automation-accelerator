import { expect, FrameLocator, Locator, Page, test } from '@playwright/test';
import * as path from 'path';
import { IBasePage, ActionOptions, TypeOptions, WaitOptions } from '../interfaces/IBasePage';
import { ILogger } from '../interfaces/ILogger';
import { IRetryHandler, RetryOptions } from '../interfaces/IRetryHandler';
import { createLogger } from './Logger';
import { RetryHandler } from './RetryHandler';

const DEFAULT_TIMEOUT = 30_000;
const DEFAULT_TYPE_DELAY = 50;
const SCREENSHOT_DIR = 'screenshots';
const SPINNER_LOCATOR = '.slds-spinner_container, .slds-spinner, lightning-spinner';
const REDACTED = '••••••••';

/**
 * Generic, app-agnostic element interactions (click/fill/type/hover/…),
 * waits, reads, assertions, and utilities shared by every page object.
 *
 * Login/Logout actions are intentionally NOT here — they stay on BasePage
 * (or the pages that own them), since they are application flows rather
 * than generic element operations.
 */
export abstract class ElementUtilActions implements IBasePage {
  protected page: Page;
  protected readonly logger: ILogger;
  private readonly retryHandler: IRetryHandler;
  /** Set by `selectFrame`/cleared by `unselectFrame`; scopes string locators to an iframe when present. */
  private currentFrame: FrameLocator | null = null;

  constructor(
    page: Page,
    logger: ILogger = createLogger('ElementUtilActions'),
    retryHandler?: IRetryHandler
  ) {
    this.page = page;
    this.logger = logger;
    this.retryHandler = retryHandler ?? new RetryHandler(createLogger('RetryHandler'));
  }

  // ─── Helpers ────────────────────────────────────────────────────────────────

  private resolve(locator: string | Locator): Locator {
    if (typeof locator !== 'string') return locator;
    return this.currentFrame ? this.currentFrame.locator(locator) : this.page.locator(locator);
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

  /** Checks a checkbox. No-op if it is already checked (idempotent, like Robot Framework's `Select Checkbox`). */
  async selectCheckbox(locator: string | Locator, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`selectCheckbox → ${target}`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.check({ timeout });

    this.logger.debug(`selectCheckbox done → ${target}`);
  }

  /** Unchecks a checkbox. No-op if it is already unchecked (idempotent, like Robot Framework's `Unselect Checkbox`). */
  async unselectCheckbox(locator: string | Locator, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`unselectCheckbox → ${target}`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.uncheck({ timeout });

    this.logger.debug(`unselectCheckbox done → ${target}`);
  }

  /**
   * Selects a radio button. No-op if already selected. There is no `unselectRadioButton`
   * counterpart — as in a real browser, a radio button is deselected only by selecting
   * another button in the same group (mirrors Robot Framework, which has no such keyword either).
   */
  async selectRadioButton(locator: string | Locator, options?: ActionOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`selectRadioButton → ${target}`);

    const el = this.resolve(locator);
    await el.waitFor({ state: 'visible', timeout });
    await el.check({ timeout });

    this.logger.debug(`selectRadioButton done → ${target}`);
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

  /** Robot Framework-style alias for `waitForVisible`. */
  async waitUntilElementIsVisible(locator: string | Locator, options?: WaitOptions): Promise<void> {
    return this.waitForVisible(locator, options);
  }

  /**
   * Waits until the given text appears anywhere on the page (not scoped to one element) —
   * Robot Framework's `Wait Until Page Contains`.
   */
  async waitUntilPageContains(text: string, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    this.logger.info(`waitUntilPageContains → "${text}"`);

    await this.page.getByText(text).first().waitFor({ state: 'attached', timeout });

    this.logger.debug(`waitUntilPageContains done → "${text}" found on page`);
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

  /** Robot Framework-style alias for `verifyVisible`. */
  async elementShouldBeVisible(locator: string | Locator, options?: WaitOptions): Promise<void> {
    return this.verifyVisible(locator, options);
  }

  /** Robot Framework-style alias for `verifyHidden`. */
  async elementShouldNotBeVisible(locator: string | Locator, options?: WaitOptions): Promise<void> {
    return this.verifyHidden(locator, options);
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

  // ─── Frames & Windows ────────────────────────────────────────────────────────

  /**
   * Switches the "current" browser tab that subsequent actions operate on, mirroring
   * Robot Framework's `Switch Window`. Accepts a 0-based tab index, `"NEW"` for the
   * most recently opened tab (the default), or a substring matched against each open
   * tab's title/URL.
   */
  async switchWindow(target: number | string = 'NEW'): Promise<void> {
    this.logger.info(`switchWindow → target: "${target}"`);
    const pages = this.page.context().pages();

    let matched: Page | undefined;
    if (target === 'NEW') {
      matched = pages[pages.length - 1];
    } else if (typeof target === 'number') {
      matched = pages[target];
    } else {
      for (const candidate of pages) {
        const [title, url] = [await candidate.title().catch(() => ''), candidate.url()];
        if (title.includes(target) || url.includes(target)) {
          matched = candidate;
          break;
        }
      }
    }

    if (!matched) {
      throw new Error(`switchWindow → no open window/tab matched target: "${target}"`);
    }

    await matched.bringToFront();
    this.page = matched;

    this.logger.debug(`switchWindow done → now on "${matched.url()}"`);
  }

  /**
   * Scopes all subsequent string locators to the given iframe, mirroring Robot
   * Framework's `Select Frame`. Pass an iframe selector string, or a `Locator`
   * already pointing at the `<iframe>`/`<frame>` element. Call `unselectFrame`
   * to return to the main page content.
   */
  async selectFrame(locator: string | Locator, options?: WaitOptions): Promise<void> {
    const { timeout = DEFAULT_TIMEOUT } = options ?? {};
    const target = this.label(locator);
    this.logger.info(`selectFrame → ${target}`);

    if (typeof locator === 'string') {
      this.currentFrame = this.page.frameLocator(locator);
    } else {
      await locator.waitFor({ state: 'attached', timeout });
      this.currentFrame = locator.contentFrame();
    }

    this.logger.debug(`selectFrame done → ${target}`);
  }

  /** Clears any frame selected via `selectFrame`, returning subsequent locators to the main page content. */
  unselectFrame(): void {
    this.logger.info('unselectFrame → back to main page content');
    this.currentFrame = null;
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
   * the class-level doc comment on BasePage. Reach for this only for
   * multi-step sequences that must be repeated as a whole on failure.
   */
  async withRetry<T>(
    action: () => Promise<T>,
    description = 'action',
    options?: RetryOptions
  ): Promise<T> {
    return this.retryHandler.execute(action, description, options);
  }
}
