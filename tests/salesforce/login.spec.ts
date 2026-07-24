import { test } from '@playwright/test';
import { LoginPage } from '../../src/pages/salesforce/LoginPage';
import { yamlReader } from '../../src/testdata/loaders/YamlReader';
import { UserRole } from '../../src/interfaces/yaml.types';
import { Tags } from '../../src/tags/tags';

/**
 * Salesforce Login Tests
 *
 * Test data is driven entirely from YAML — the test title is the lookup key.
 * To update credentials or user details, edit the relevant YAML files:
 *   src/testdata/yaml/credentials.yaml
 *   src/testdata/yaml/users.yaml
 *
 * Persona-driven: the same login+verify flow runs once per role below, each
 * pulling its own credentials (credentials.yaml) and expected user profile
 * (users.yaml) by role/title — adding a persona is a data change, not new
 * test code.
 */
const PERSONA_LOGIN_TESTS: { title: string; role: UserRole }[] = [
  { title: 'TC_SF_Login_001 - Login with valid admin credentials',    role: 'admin' },
  { title: 'TC_SF_Login_002 - Login with valid manager credentials',  role: 'manager' },
  { title: 'TC_SF_Login_003 - Login with standard user credentials', role: 'standard' },
  { title: 'TC_SF_Login_004 - Login with valid readonly credentials', role: 'readonly' },
];

/**
 * credentials.yaml's top-level keys don't share UserRole's casing/naming
 * (e.g. "Admin" not "admin", "Educator" not "standard") — they follow the
 * same role vocabulary already used by users.yaml and the Excel test data.
 * This maps the persona/tag value to the actual credentials.yaml key.
 */
const CREDENTIAL_ROLE_KEY: Record<UserRole, string> = {
  admin: 'Admin',
  manager: 'manager',
  standard: 'Educator',
  readonly: 'readonly',
  invalid: 'invalid',
};

test.describe('Salesforce Login', { tag: [Tags.SMOKE, Tags.LOGIN] }, () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.navigate();
  });

  test.afterEach(async ({ }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      await loginPage.captureScreenshot(
        `FAILED_${testInfo.title.replace(/[^a-zA-Z0-9]/g, '_')}`
      );
    }
  });

  for (const { title, role } of PERSONA_LOGIN_TESTS) {
    test(title, { tag: [Tags.persona(role)] }, async ({ }, testInfo) => {
      const cred = yamlReader.getCredentialByRole(CREDENTIAL_ROLE_KEY[role]);
      const user = yamlReader.getUser(testInfo.title);

      await loginPage.login(cred.username, cred.password);
      await loginPage.verifyLoginSuccess();
      await loginPage.verifyLoggedInUser(user.firstName);
    });
  }
});
