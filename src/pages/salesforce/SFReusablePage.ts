import { Page, test } from '@playwright/test';
import { BasePage } from '../BasePage';
import { LightningRecordForm } from '../../components/salesforce/LightningRecordForm';
import { LightningToast } from '../../components/salesforce/LightningToast';
import { createLogger } from '../../utils/Logger';
import { UiFieldMap } from '../../interfaces/salesforce.types';

/**
 * Locators for the generic Salesforce Lightning record detail page.
 * Owned by RecordPage (and inherited by AccountPage / any future record page).
 */
export const RecordPageLocators = {
  pageTitle:          'h1.slds-page-header__title',
  editButton:         'button[name="Edit"]',
  saveButton:         'button[name="SaveEdit"]',
  cancelButton:       'button[name="CancelEdit"]',
  deleteButton:       'button[name="Delete"]',
  relatedTabButton:   (label: string) => `a.slds-tabs_default__link[title="${label}"]`,
  outputField:        (apiName: string) => `lightning-output-field[field-name="${apiName}"] .slds-form-element__static`,
  inputField:         (apiName: string) => `lightning-input-field[field-name="${apiName}"] input`,
  fieldLabel:         (apiName: string) => `lightning-output-field[field-name="${apiName}"] label`,
} as const;

const loc = RecordPageLocators;

/**
 * Generic Salesforce Lightning record page.
 * AccountPage extends this for typed field access.
 */
export class RecordPage extends BasePage {
  protected readonly form: LightningRecordForm;
  protected readonly toast: LightningToast;

  constructor(page: Page, loggerContext = 'SF:RecordPage') {
    super(page, createLogger(loggerContext));
    this.form = new LightningRecordForm(page);
    this.toast = new LightningToast(page);
  }


  // Account create and Lead Create


  
  // ─── State ───────────────────────────────────────────────────────────────────

  async waitForLoad(): Promise<void> {
    await this.waitForVisible(loc.pageTitle, { timeout: 60_000 });
    await this.waitForSpinnerHidden({ timeout: 60_000 });
  }

  async getPageTitle(): Promise<string> {
    return (await this.page.locator(loc.pageTitle).innerText()).trim();
  }

  // ─── Field reading ────────────────────────────────────────────────────────────

  async getFieldValue(fieldApiName: string): Promise<string> {
    this.logger.debug(`getFieldValue → ${fieldApiName}`);
    return this.form.getFieldValue(fieldApiName);
  }

  async getFieldValues(fieldApiNames: string[]): Promise<UiFieldMap> {
    return test.step(`Read record fields [${fieldApiNames.join(', ')}]`, async () => {
      this.logger.info(`getFieldValues → [${fieldApiNames.join(', ')}]`);
      return this.form.getFieldValues(fieldApiNames);
    });
  }

  async getAllFieldValues(): Promise<UiFieldMap> {
    return test.step('Read all record fields', async () => {
      this.logger.info('getAllFieldValues');
      return this.form.getAllFieldValues();
    });
  }

  // ─── Edit mode ───────────────────────────────────────────────────────────────

  async clickEdit(): Promise<void> {
    await this.click(loc.editButton);
  }

  /**
   * Composite action — clicks Save and waits for the record page to reload.
   */
  async clickSave(): Promise<void> {
    await test.step('Save record', async () => {
      await this.click(loc.saveButton);
      await this.waitForLoad();
    });
  }

  /**
   * Asserts a success toast appeared after a save/delete action.
   */
  async verifySaveToast(expectedText?: string): Promise<void> {
    await test.step('Verify save success toast', async () => {
      await this.toast.verifySuccess(expectedText);
    });
  }

  async clickCancel(): Promise<void> {
    await this.click(loc.cancelButton);
  }

  async setFieldValue(fieldApiName: string, value: string): Promise<void> {
    await this.fill(loc.inputField(fieldApiName), value);
  }

  // ─── Related tabs ─────────────────────────────────────────────────────────────

  async clickRelatedTab(tabLabel: string): Promise<void> {
    await this.click(loc.relatedTabButton(tabLabel));
  }
}
