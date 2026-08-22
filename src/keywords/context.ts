import { Page } from '@playwright/test';

/**
 * The implicit "current page" every keyword function operates on — mirrors
 * Robot Framework SeleniumLibrary's global driver: keyword files never take a
 * `page`/`driver` argument, they just act on whatever the last `Open Browser`
 * (or, here, the test's own `page` fixture) set as current.
 *
 * Set automatically by the custom `test` exported from `fixtures.ts` —
 * specs never call `setCurrentPage` themselves. See `fixtures.ts`.
 */
let currentPage: Page | null = null;

/** Called by `fixtures.ts`'s auto-fixture before every test. Not for use from spec files. */
export function setCurrentPage(page: Page): void {
  currentPage = page;
}

/** The active page for keyword calls. Throws with a pointer to `fixtures.ts` if nothing has set it yet. */
export function getCurrentPage(): Page {
  if (!currentPage) {
    throw new Error(
      'No active page for keyword calls — import `test` from `src/keywords/fixtures` ' +
        '(not `@playwright/test`) so the current page is wired automatically before each test.'
    );
  }
  return currentPage;
}
