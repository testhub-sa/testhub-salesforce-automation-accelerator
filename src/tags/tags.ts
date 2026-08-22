/**
 * Central tag vocabulary for `test()`/`test.describe()`'s native `{ tag: [...] }`
 * option (each value must start with "@" — see Playwright's tag-tests docs).
 * Import these instead of hand-typing tag strings so `scripts/run-tags.js`'s
 * --include/--exclude and the tags below never drift apart.
 *
 * Select tests by tag with:
 *   npm run test:tags -- --env dev --include smoke
 *   npm run test:tags -- --env dev --include regression --exclude flaky
 */
export const Tags = {
  SMOKE:      '@smoke',
  REGRESSION: '@regression',
  LOGIN:      '@login',
  ACCOUNT:    '@account',
  CONTACT:    '@contact',
  LEAD:       '@lead',
  DATA:       '@data',
  FLAKY:      '@flaky',
  /** e.g. Tags.persona('manager') → '@persona-manager' */
  persona: (role: string): string => `@persona-${role}`,
} as const;
