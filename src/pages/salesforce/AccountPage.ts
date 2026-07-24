import { Page, test } from '@playwright/test';
import { SFReusablePage } from './SFReusablePage';
import { SfAccount } from '../../interfaces/salesforce.types';
const ACCOUNT_FIELDS: (keyof SfAccount)[] = [
  'Name', 'Phone', 'Website', 'Industry', 'Type',
  'AnnualRevenue', 'NumberOfEmployees',
  'BillingCity', 'BillingState', 'BillingCountry',
];

export class AccountPage extends SFReusablePage {
  constructor(page: Page) {
    super(page, 'SF:AccountPage');
  }

  // ─── Navigation ──────────────────────────────────────────────────────────────

  async navigateById(accountId: string): Promise<void> {
    const url = `${process.env['BASE_URL'] ?? ''}/lightning/r/Account/${accountId}/view`;
    this.logger.info(`Navigate to Account → ${accountId}`);
    await this.page.goto(url);
    await this.waitForLoad();
  }

  // ─── Typed field reads ────────────────────────────────────────────────────────

  async getName(): Promise<string>     { return this.getFieldValue('Name'); }
  async getPhone(): Promise<string>    { return this.getFieldValue('Phone'); }
  async getWebsite(): Promise<string>  { return this.getFieldValue('Website'); }
  async getIndustry(): Promise<string> { return this.getFieldValue('Industry'); }
  async getType(): Promise<string>     { return this.getFieldValue('Type'); }

  async getBillingAddress(): Promise<string> {
    return this.getFieldValue('BillingAddress');
  }

  /** Reads all standard Account fields in one shot. */
  async getAccountSnapshot(): Promise<Record<string, string>> {
    return test.step('Read Account field snapshot', async () => {
      return this.getFieldValues(ACCOUNT_FIELDS as string[]);
    });
  }
}
