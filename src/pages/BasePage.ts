import { Page } from '@playwright/test';
import { IBasePage } from '../interfaces/IBasePage';
import { ILogger } from '../interfaces/ILogger';
import { IRetryHandler } from '../interfaces/IRetryHandler';
import { createLogger } from '../utils/Logger';
import { ElementUtilActions } from '../utils/elementUtilActions';

/**
 * Abstract base class for all page objects.
 *
 * Generic element interactions, waits, reads, assertions, and utilities
 * (click/fill/type/verifyVisible/etc.) live in `ElementUtilActions`, which
 * this class extends. BasePage itself is reserved for application-level
 * flows shared across every page — e.g. Login/Logout — that subclasses
 * (LoginPage, SFReusablePage, ...) build on top of.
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
export abstract class BasePage extends ElementUtilActions implements IBasePage {
  constructor(
    page: Page,
    logger: ILogger = createLogger('BasePage'),
    retryHandler?: IRetryHandler
  ) {
    super(page, logger, retryHandler);
  }
}
