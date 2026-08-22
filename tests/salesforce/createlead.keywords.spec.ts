import { test } from '../../src/keywords/fixtures';
import * as keywords from '../../src/keywords';
import { yamlReader } from '../../src/testdata/loaders/YamlReader';
import { Tags } from '../../src/tags/tags';
import { SfLead } from '../../src/interfaces/salesforce.types';
import * as path from 'path';

const SF_LEADS_YAML = path.resolve('src/testdata/yaml/sf-leads.yaml');
const CREDENTIAL_ROLE = 'Admin';

interface LeadTestData {
  lead: Partial<SfLead>;
}

function getTestData(testTitle: string): LeadTestData {
  return yamlReader.get<LeadTestData>(testTitle, SF_LEADS_YAML);
}

test.describe('Salesforce Lead (keyword-driven)', { tag: [Tags.REGRESSION, Tags.LEAD] }, () => {

  test('TC_SF_Lead_001_KW - Create new lead with multiple fields (keyword-driven)',
    async ({ }, testInfo) => {

      const { lead } = getTestData(testInfo.title);
      const cred = yamlReader.getCredentialByRole(CREDENTIAL_ROLE);

      await keywords.navigateToLogin();
      await keywords.login(cred.username, cred.password);
      await keywords.verifyLoginSuccess();

      await keywords.createLead(lead);
      await keywords.verifyLeadSaved();

      await keywords.logout();
    }
  );
});
