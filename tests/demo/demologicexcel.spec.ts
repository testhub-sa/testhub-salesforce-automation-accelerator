import { test } from '@playwright/test';
import * as path from 'path';
import { DemoLoginPage } from '../../src/pages/demo/DemoLoginPage';
import { excelReader } from '../../src/testdata/loaders/ExcelReader';
import { Tags } from '../../src/tags/tags';

const EXCEL_FILE = path.resolve('src/testdata/excel/demologin.xlsx');

/** Keyed by whatever column headers exist in the sheet — add columns freely, no interface edits needed. */
interface DemoLoginRow {
  scenarioId: string;
  description: string;
  username: string;
  password: string;
  expectedResult: 'success' | 'failure';
  expectedMessage: string;
}

test.describe('Demo Login (Excel data-driven)', { tag: [Tags.SMOKE, Tags.LOGIN, Tags.DATA] }, () => {
  let loginPage: DemoLoginPage;
  let scenarios: DemoLoginRow[];

  test.beforeAll(async () => {
    scenarios = await excelReader.load<DemoLoginRow[]>(EXCEL_FILE);
  });

  test.beforeEach(async ({ page }) => {
    loginPage = new DemoLoginPage(page);
    await loginPage.navigate();
  });

  test('TC_Demo_ExcelLogin - Login scenarios driven from demologin.xlsx', async () => {
    for (const scenario of scenarios) {
      await test.step(`${scenario.scenarioId} - ${scenario.description}`, async () => {

        await loginPage.navigate();
        await loginPage.login(scenario.username, scenario.password);

        if (scenario.expectedResult === 'success') {
          await loginPage.verifyLoginSuccess();
          await loginPage.logout();
          await loginPage.verifyLoggedOut();
        } else {
          await loginPage.verifyLoginError(scenario.expectedMessage);
        }
      });
    }
  });
});
