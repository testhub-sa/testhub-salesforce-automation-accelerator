import { test } from '../../src/fixtures/sfFixtures';
import { yamlReader } from '../../src/testdata/loaders/YamlReader';
import { Tags } from '../../src/tags/tags';
import * as path from 'path';

const SF_ACCOUNTS_YAML = path.resolve('src/testdata/yaml/sf-accounts.yaml');

// ─── Types ────────────────────────────────────────────────────────────────────

interface AccountTestData {
  accountId: string;
  expected: Record<string, string>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getTestData(testTitle: string): AccountTestData {
  return yamlReader.get<AccountTestData>(testTitle, SF_ACCOUNTS_YAML);
}

// ─── Suite ────────────────────────────────────────────────────────────────────

test.describe('Salesforce Account', { tag: [Tags.REGRESSION, Tags.ACCOUNT] }, () => {

  /**
   * TC_SF_Account_001 — UI vs expected data (YAML)
   *
   * 1. Navigate to the Account record page in Lightning
   * 2. Read the displayed field values (UI snapshot)
   * 3. Compare every field against the expected values in sf-accounts.yaml
   *    with soft assertions — all mismatches surface in one run
   */
  test('TC_SF_Account_001 - Verify Account UI fields match expected data',
    async ({ accountPage, comparator }, testInfo) => {

      const { accountId, expected } = getTestData(testInfo.title);

      await accountPage.navigateById(accountId);
      const uiSnapshot = await accountPage.getFieldValues(Object.keys(expected));

      for (const [field, expectedValue] of Object.entries(expected)) {
        comparator.compare(field, uiSnapshot[field] ?? '', expectedValue);
      }
      comparator.logSummary();
    }
  );

});
