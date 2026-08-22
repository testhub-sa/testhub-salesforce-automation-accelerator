import { test as base } from '@playwright/test';
import { setCurrentPage } from './context';
import { capturePageScreenshot } from './genericKeywords';

type AutoFixtures = {
  /** Internal — wires the current page automatically. Not for use from spec files. */
  keywordContext: void;
  /** Internal — captures a screenshot on failure automatically. Not for use from spec files. */
  autoScreenshotOnFailure: void;
};

/**
 * Drop-in replacement for `@playwright/test`'s `test` for keyword-driven
 * specs — the "Library" half of the settings a spec needs (pair with
 * `import * as keywords from '../../src/keywords'` for the "Resource" half —
 * see `index.ts`). Two auto-fixtures run for every test with nothing to
 * declare on the test side:
 *
 *  - `keywordContext` wires the current page (see `context.ts`) before the
 *    test body runs, from Playwright's own `page` fixture.
 *  - `autoScreenshotOnFailure` captures + attaches a screenshot after the
 *    test body if it didn't end in its expected status — the keyword-layer
 *    equivalent of the `afterEach` a non-keyword spec repeats by hand.
 *
 *   import { test } from '../../src/keywords/fixtures';
 *   import * as keywords from '../../src/keywords';
 *
 *   test('Create New Lead In Salesforce', async () => {
 *     await keywords.navigateToLogin();
 *     await keywords.login(username, password);
 *     await keywords.createLead(lead);
 *   });
 */
export const test = base.extend<AutoFixtures>({
  keywordContext: [
    async ({ page }, use) => {
      setCurrentPage(page);
      await use();
    },
    { auto: true },
  ],
  autoScreenshotOnFailure: [
    async ({ }, use, testInfo) => {
      await use();
      if (testInfo.status !== testInfo.expectedStatus) {
        await capturePageScreenshot(`FAILED_${testInfo.title.replace(/[^a-zA-Z0-9]/g, '_')}`);
      }
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
