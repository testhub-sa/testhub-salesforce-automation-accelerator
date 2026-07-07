import { test } from '@playwright/test';
import * as path from 'path';
import { LoginPage } from '../../src/pages/salesforce/LoginPage';
import { excelReader } from '../../src/testdata/loaders/ExcelReader';
import { yamlReader } from '../../src/testdata/loaders/YamlReader';
import { Tags } from '../../src/tags/tags';

/**
 * Salesforce Login Tests — Excel data-source example
 *
 * Same login+verify flow as login.spec.ts, but the persona/user data comes
 * from src/testdata/excel/sf-contacts.xlsx instead of YAML. The row is looked
 * up by the exact test title (its "key" column — same test-title-as-lookup-key
 * convention used everywhere else in this framework), and its "Role" column
 * holds a comma-separated list of roles. The login+verify flow runs once per
 * role in that list, so a single Excel row can drive several persona passes.
 *
 * Credentials still come from credentials.yaml (yamlReader.getCredentialByRole) —
 * the Excel "Role" values must match the role keys there exactly (e.g. "Admin",
 * "Educator").
 */
const EXCEL_FILE = path.resolve('src/testdata/excel/sf-contacts.xlsx');
const TEST_TITLE = 'TC_Login_Excel_001 - Login with role-based credentials';

/** Keyed by whatever column headers exist in the Excel sheet — add columns freely, no interface edits needed. */
type ContactRow = Record<string, string>;

test.describe('Salesforce Login (Excel data)', { tag: [Tags.SMOKE, Tags.LOGIN, Tags.DATA] }, () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
  });

  test.afterEach(async ({ }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      await loginPage.captureScreenshot(
        `FAILED_${testInfo.title.replace(/[^a-zA-Z0-9]/g, '_')}`
      );
    }
  });

  test(TEST_TITLE, async ({ page }, testInfo) => {
    const contact = await excelReader.get<ContactRow>(testInfo.title, EXCEL_FILE);
    const roles = contact.Role.split(',').map(role => role.trim()).filter(Boolean);

    for (const [index, role] of roles.entries()) {
      await test.step(`Login as persona: ${role}`, async () => {
        if (index > 0) {
          // Fresh session per role — Salesforce would otherwise stay logged in as the previous persona.
          await page.context().clearCookies();
        }
        const cred = yamlReader.getCredentialByRole(role);

        await loginPage.navigate();
        await loginPage.login(cred.username, cred.password);
        await loginPage.verifyLoginSuccess();
        await loginPage.verifyLoggedInUser(contact.firstName);
      });
    }
  });
});
