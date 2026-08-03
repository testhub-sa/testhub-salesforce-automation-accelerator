import { test } from '@playwright/test';
import { DemoLoginPage } from '../../src/pages/demo/DemoLoginPage';
import { Tags } from '../../src/tags/tags';

/**
 * Demo suite against a public practice site (the-internet.herokuapp.com) —
 * proves BasePage / ElementUtilActions work against any web app, not just
 * Salesforce. No live SF credentials/network required to run this.
 */
test.describe('Demo Login (non-Salesforce app)', { tag: [Tags.SMOKE, Tags.LOGIN] }, () => {
  let loginPage: DemoLoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new DemoLoginPage(page);
    await loginPage.navigate();
  });

  test('TC_Demo_Login_001 - Login with valid credentials succeeds', async () => {
    await loginPage.login();
    await loginPage.verifyLoginSuccess();

    await loginPage.logout();
    await loginPage.verifyLoggedOut();
  });

  test('TC_Demo_Login_002 - Login with invalid password fails', async () => {
    await loginPage.login('tomsmith', 'wrong-password');
    await loginPage.verifyLoginError('Your password is invalid!');
  });
});
