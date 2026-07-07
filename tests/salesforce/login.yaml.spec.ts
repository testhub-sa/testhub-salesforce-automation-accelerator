import { test } from '@playwright/test';
import { LoginPage } from '../../src/pages/salesforce/LoginPage';
import { yamlReader } from '../../src/testdata/loaders/YamlReader';
import { Tags } from '../../src/tags/tags';

/**
 * Salesforce Login Tests — YAML data-source example
 *
 * Same login+verify flow as login.spec.ts, but here the multi-role case is
 * driven from a single YAML entry rather than the persona-per-title array in
 * login.spec.ts. src/testdata/yaml/users.yaml's "TC_Login_001" entry has a
 * comma-separated "role" field (e.g. "Admin,Educator") — the login+verify
 * flow runs once per role in that list, so a single YAML entry can drive
 * several persona passes.
 *
 * Credentials still come from credentials.yaml (yamlReader.getCredentialByRole) —
 * the users.yaml "role" values must match the role keys there exactly (e.g.
 * "Admin", "Educator").
 */
const TEST_TITLE = 'TC_Login_001 - Login with admin credentials';

test.describe('Salesforce Login (YAML data)', { tag: [Tags.SMOKE, Tags.LOGIN] }, () => {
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
    const user = yamlReader.getUser(testInfo.title);
    const roles = user.role.split(',').map(role => role.trim()).filter(Boolean);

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
        await loginPage.verifyLoggedInUser(user.firstName);
      });
    }
  });
});
