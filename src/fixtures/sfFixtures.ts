import { test as base, expect } from '@playwright/test';
import { LoginPage }      from '../pages/salesforce/LoginPage';
import { HomePage }       from '../pages/salesforce/HomePage';
import { RecordPage }     from '../pages/salesforce/SFReusablePage';
import { AccountPage }    from '../pages/salesforce/AccountPage';
import { ComparisonHelper } from '../helpers/ComparisonHelper';
import { yamlReader }     from '../testdata/loaders/YamlReader';

/** All fixture types injected into SF tests. */
type SfFixtures = {
  /** Role/persona to log in as — defaults to 'admin'. Override with `test.use({ sfPersona: 'manager' })`. */
  sfPersona:   string;
  _autoLogin:  void;
  loginPage:   LoginPage;
  homePage:    HomePage;
  recordPage:  RecordPage;
  accountPage: AccountPage;
  comparator:  ComparisonHelper;
};

/**
 * Extended Playwright test with Salesforce page objects.
 *
 * Usage:
 *   import { test, expect } from '../../src/fixtures/sfFixtures';
 *
 *   test('verify account', async ({ accountPage, comparator }) => { ... });
 *
 *   // Run the same test as a different persona (role from credentials.yaml):
 *   test.use({ sfPersona: 'manager' });
 */
export const test = base.extend<SfFixtures>({

  sfPersona: ['admin', { option: true }],

  _autoLogin: [async ({ page, sfPersona }, use) => {
    const cred = yamlReader.getCredentialByRole(sfPersona);
    const lp = new LoginPage(page);
    await lp.navigate();
    await lp.login(cred.username, cred.password);
    await lp.verifyLoginSuccess();
    await use();
  }, { auto: true }],

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  homePage: async ({ page }, use) => {
    const hp = new HomePage(page);
    await hp.goto();
    await use(hp);
  },

  recordPage: async ({ page }, use) => {
    await use(new RecordPage(page));
  },

  accountPage: async ({ page }, use) => {
    await use(new AccountPage(page));
  },

  comparator: async ({}, use) => {
    await use(new ComparisonHelper('Expected'));
  },

});

export { expect };
