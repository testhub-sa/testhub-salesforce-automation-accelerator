import { Page } from '@playwright/test';
import KeywordEngine from '../utils/KeywordEngine';
import { LoginPage } from '../pages/salesforce/LoginPage';
import { HomePage } from '../pages/salesforce/HomePage';
import { SalesforceLocatorUtil } from '../utils/salesforceLocatorUtil';
import { AccountPage } from '../pages/salesforce/AccountPage';

export function registerSalesforceKeywords(engine: KeywordEngine, page: Page) {
  const loc = new SalesforceLocatorUtil(page);
  const home = new HomePage(page);

  engine.register('login to salesforce', async () => {
    const login = new LoginPage(page);
    // Prefer explicit admin persona env vars, fallback to generic ones
    const username = process.env.ADMIN_USERNAME ?? process.env.SF_USERNAME ?? process.env.EMAIL ?? '';
    const password = process.env.ADMIN_PASSWORD ?? process.env.SF_PASSWORD ?? process.env.PASSWORD ?? '';

    if (!username || !password) {
      throw new Error(
        'Salesforce credentials are not set. Fill ADMIN_USERNAME and ADMIN_PASSWORD in .env.dev or set EMAIL/PASSWORD env vars.'
      );
    }

    await login.navigate();
    await login.login(username, password);
    await login.verifyLoginSuccess();
  });

  engine.register('open app launcher', async () => {
    await home.openAppLauncher();
  });

  engine.register('create account', async (args?: string[]) => {
    const account = new AccountPage(page);
    // Navigate to Accounts list via object URL
    await home.navigateToObject('Account');
    // Click 'New' using locator util
    await engine.getElementUtil().click(loc.actionButton('New'));
    // Fill some basic fields if provided via args: Name|Phone
    const name = args && args[0] ? args[0] : `AutoAcct-${Date.now()}`;
    const phone = args && args[1] ? args[1] : '';
    if (name) await account.setFieldValue('Name', name);
    if (phone) await account.setFieldValue('Phone', phone);
    await account.clickSave();
    await account.verifySaveToast('was created');
  });

  engine.register('create lead', async (args?: string[]) => {
    // Simple create lead flow via object URL + New
    await home.navigateToObject('Lead');
    await engine.getElementUtil().click(loc.actionButton('New'));
    const firstName = args && args[0] ? args[0] : 'Auto';
    const lastName = args && args[1] ? args[1] : `Lead${Date.now()}`;
    const company = args && args[2] ? args[2] : 'AutoCo';
    // use lightning inputs by label
    await engine.getElementUtil().fill(loc.lightningInput('First Name'), firstName);
    await engine.getElementUtil().fill(loc.lightningInput('Last Name'), lastName);
    await engine.getElementUtil().fill(loc.lightningInput('Company'), company);
    await engine.getElementUtil().click(loc.actionButton('Save'));
  });
}

export default registerSalesforceKeywords;
