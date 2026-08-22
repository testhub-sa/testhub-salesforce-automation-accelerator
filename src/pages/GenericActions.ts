import { Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { createLogger } from '../utils/Logger';

/**
 * Concrete, no-op `BasePage` — exists only so the generic element actions
 * (click/fill/verify.../wait...) inherited from `ElementUtilActions`/`BasePage`
 * have an instantiable home when a test isn't already working through a
 * specific page object. `BasePage` is abstract, so this is the "just give me
 * the reusable actions bound to `page`" instance.
 *
 * Used by `genericKeywords.ts` to build the generic keyword table. Any other
 * page object (LoginPage, LeadPage, ...) works exactly as well for this
 * purpose, since they all share the same `page` and inherit the same
 * methods — reach for a real page object instead when a test is already
 * driving one.
 */
export class GenericActions extends BasePage {
  constructor(page: Page) {
    super(page, createLogger('GenericActions'));
  }
}
