import { expect, test } from '@playwright/test';
import {
  openURL,
  maximizeWindow,
  getCurrentUrl,
  getTitle,
  getPage,
  closeAllBrowsers,
} from '../../src/utils/BrowserActions';
import { LoginPage } from '../../src/pages/salesforce/LoginPage';
import { yamlReader } from '../../src/testdata/loaders/YamlReader';
import { Tags } from '../../src/tags/tags';

/** Sandboxes typically need https://test.salesforce.com — set SF_LOGIN_URL to override. */
const SF_LOGIN_URL = process.env['SF_LOGIN_URL'] ?? 'https://login.salesforce.com';
const TEST_TITLE = 'TC_Login_BrowserActions_001 - Open Salesforce login via BrowserActions keywords';

/**
 * Demonstrates the keyword-driven `BrowserActions` functions standing in for
 * Playwright's own `page` fixture: `openURL`/`maximizeWindow`/... are called
 * directly, Robot-Framework-style, with no explicit instance. `getPage()`
 * hands the resulting page to the existing `LoginPage` object so the rest of
 * the framework works unchanged.
 */
test.describe('Salesforce Login (BrowserActions keywords)', { tag: [Tags.SMOKE, Tags.LOGIN] }, () => {
  let loginPage: LoginPage | undefined;

  test.afterEach(async ({ }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && loginPage) {
      await loginPage.captureScreenshot(
        `FAILED_${testInfo.title.replace(/[^a-zA-Z0-9]/g, '_')}`
      );
    }
    await closeAllBrowsers();
  });

  test(TEST_TITLE, async () => {
    // Open Browser + Go To URL in one step (Robot's "Open Browser  ${url}  chromium").
    await openURL(SF_LOGIN_URL);
    await maximizeWindow();

    expect(getCurrentUrl()).toContain('salesforce.com');
    expect(await getTitle()).toBeTruthy();

    loginPage = new LoginPage(getPage());
    const cred = yamlReader.getCredentialByRole('admin');

    await loginPage.login(cred.username, cred.password);
    await loginPage.verifyLoginSuccess();
  });
});
