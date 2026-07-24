import { test } from '../../src/fixtures/sfFixtures';
import { yamlReader } from '../../src/testdata/loaders/YamlReader';
import { Tags } from '../../src/tags/tags';
import { SfContact } from '../../src/interfaces/salesforce.types';
import * as path from 'path';

const SF_CONTACTS_YAML = path.resolve('src/testdata/yaml/sf-contacts.yaml');

// ─── Types ────────────────────────────────────────────────────────────────────

interface ContactTestData {
  contact: Partial<SfContact>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getTestData(testTitle: string): ContactTestData {
  return yamlReader.get<ContactTestData>(testTitle, SF_CONTACTS_YAML);
}

// ─── Suite ────────────────────────────────────────────────────────────────────

/**
 * Salesforce Contact
 *
 * sfFixtures' `_autoLogin` auto-fixture logs in first (persona-driven — override
 * with `test.use({ sfPersona: 'manager' })`), then each test creates a Contact.
 */
test.describe('Salesforce Contact', { tag: [Tags.REGRESSION, Tags.CONTACT] }, () => {

  /**
   * TC_SF_Contact_001 — Create Contact with multiple fields (YAML-driven)
   *
   * 1. Log in as the configured persona (sfFixtures._autoLogin)
   * 2. Open the New Contact form and fill every field from sf-contacts.yaml
   * 3. Save and verify the success toast
   * 4. Re-read the saved record and confirm each field matches the input
   */
  test('TC_SF_Contact_001 - Create new contact with multiple fields',
    async ({ contactPage, comparator }, testInfo) => {

      const { contact } = getTestData(testInfo.title);

      await contactPage.createContact(contact);
      await contactPage.verifySaveToast();

      const uiSnapshot = await contactPage.getFieldValues(Object.keys(contact));

      for (const [field, expectedValue] of Object.entries(contact)) {
        comparator.compare(field, uiSnapshot[field] ?? '', String(expectedValue));
      }
      comparator.logSummary();
    }
  );

});
