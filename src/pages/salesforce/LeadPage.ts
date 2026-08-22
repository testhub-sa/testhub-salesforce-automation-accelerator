import { Page, test } from '@playwright/test';
import { SFReusableActions, LightningCombobox } from '../../utils/sfReusableActions';
import { SfLead } from '../../interfaces/salesforce.types';
import { getCurrentPage } from '../../keywords/context';

/** Plain-input Lead fields fillable via lightning-input-field. Status is a required picklist — handled separately via LightningCombobox. */
const LEAD_TEXT_FIELDS: (keyof SfLead)[] = [
  'FirstName', 'LastName', 'Company', 'Email', 'Phone', 'LeadSource', 'Industry', 'Title',
];

/**
 * Locators specific to the Lead object: the list-view "New" action and the
 * resulting "New Lead" modal. Record-detail locators (Save/Cancel/fields)
 * are inherited from SFReusableActions since the modal reuses the same
 * lightning-input-field / button[name="SaveEdit"] markup as inline edit.
 */
export const LeadPageLocators = {
  newButton: 'a[title="New"], button[name="New"]',
  modal: 'section.slds-modal',
  modalSaveButton: 'section.slds-modal button[name="SaveEdit"]',
  modalCancelButton: 'section.slds-modal button[name="CancelEdit"]',
  statusField: 'lightning-input-field[field-name="Status"]',
} as const;

export class LeadPage extends SFReusableActions {
  private readonly loc = LeadPageLocators;

  constructor(page: Page) {
    super(page, 'SF:LeadPage');
  }

  // ─── Navigation ──────────────────────────────────────────────────────────────

  async navigateById(leadId: string): Promise<void> {
    const url = `${process.env['BASE_URL'] ?? ''}/lightning/r/Lead/${leadId}/view`;
    this.logger.info(`Navigate to Lead → ${leadId}`);
    await this.page.goto(url);
    await this.waitForLoad();
  }

  /** Opens the "New Lead" modal from the Lead list view. */
  async openNewLeadForm(): Promise<void> {
    await test.step('Open New Lead form', async () => {
      await this.navigateToListView('Lead');
      await this.click(this.loc.newButton);
      await this.waitForVisible(this.loc.modal);
    });
  }

  // ─── Field entry ─────────────────────────────────────────────────────────────

  /** Fills every field present on the given (partial) lead into the New Lead modal. */
  async fillLeadForm(lead: Partial<SfLead>): Promise<void> {
    await test.step('Fill Lead fields', async () => {
      for (const field of LEAD_TEXT_FIELDS) {
        const value = lead[field];
        if (value !== undefined && value !== '') {
          await this.setFieldValue(field, String(value));
        }
      }

      if (lead.Status) {
        const status = new LightningCombobox(this.page, this.page.locator(this.loc.statusField));
        await status.select(lead.Status);
      }
    });
  }

  /** Saves the New Lead modal and waits for the created record page to load. */
  async saveNewLead(): Promise<void> {
    await test.step('Save new Lead', async () => {
      await this.click(this.loc.modalSaveButton);
      await this.waitForHidden(this.loc.modal);
      await this.waitForLoad();
    });
  }

  /**
   * Composite action — opens the New Lead form, fills every supplied field,
   * and saves. Returns the new Lead's record Id parsed from the resulting URL.
   */
  async createLead(lead: Partial<SfLead>): Promise<string> {
    const name = `${lead.FirstName ?? ''} ${lead.LastName ?? ''}`.trim();

    return test.step(`Create Lead "${name}"`, async () => {
      await this.openNewLeadForm();
      await this.fillLeadForm(lead);
      await this.saveNewLead();
      return this.getLeadIdFromUrl();
    });
  }

  getLeadIdFromUrl(): string {
    const match = /\/lightning\/r\/Lead\/([a-zA-Z0-9]+)\/view/.exec(this.page.url());
    if (!match) {
      throw new Error(`Could not parse Lead Id from URL: ${this.page.url()}`);
    }
    return match[1];
  }

  // ─── Typed field reads ────────────────────────────────────────────────────────

  async getFirstName(): Promise<string> { return this.getFieldValue('FirstName'); }
  async getLastName(): Promise<string>  { return this.getFieldValue('LastName'); }
  async getCompany(): Promise<string>   { return this.getFieldValue('Company'); }
  async getStatus(): Promise<string>    { return this.getFieldValue('Status'); }

  /** Reads all standard Lead fields in one shot. */
  async getLeadSnapshot(): Promise<Record<string, string>> {
    return test.step('Read Lead field snapshot', async () => {
      return this.getFieldValues([...LEAD_TEXT_FIELDS, 'Status'] as string[]);
    });
  }
}

/**
 * Keyword functions for `LeadPage`'s own actions — object-specific steps not
 * shared with other Salesforce object pages (see `genericKeywords.ts` for the
 * record-detail actions every object page inherits from `SFReusableActions`).
 *
 * Not meant to be imported from this file directly in a spec — import the
 * `keywords` namespace from `src/keywords/index.ts` instead (which re-exports
 * these), paired with `test` from `src/keywords/fixtures` (not
 * `@playwright/test`) so the current page is wired automatically before each test:
 *
 *   import { test } from '../../src/keywords/fixtures';
 *   import * as keywords from '../../src/keywords';
 *
 *   await keywords.createLead(lead);
 *   await keywords.verifyLeadSaved();
 */
function instance(): LeadPage {
  return new LeadPage(getCurrentPage());
}

export const navigateToLead = (leadId: string) => instance().navigateById(leadId);
export const openNewLeadForm = () => instance().openNewLeadForm();
export const fillLeadForm = (lead: Partial<SfLead>) => instance().fillLeadForm(lead);
export const saveNewLead = () => instance().saveNewLead();
export const createLead = (lead: Partial<SfLead>) => instance().createLead(lead);
export const verifyLeadSaved = (expectedText?: string) => instance().verifySaveToast(expectedText);
export const getLeadIdFromUrl = () => instance().getLeadIdFromUrl();
export const getLeadFirstName = () => instance().getFirstName();
export const getLeadLastName = () => instance().getLastName();
export const getLeadCompany = () => instance().getCompany();
export const getLeadStatus = () => instance().getStatus();
export const getLeadSnapshot = () => instance().getLeadSnapshot();
