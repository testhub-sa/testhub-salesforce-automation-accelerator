import { Page, test } from '@playwright/test';
import { BasePage } from '../BasePage';
import { LoginPage } from './LoginPage';
import { LightningRecordForm } from '../../components/salesforce/LightningRecordForm';
import { LightningToast } from '../../components/salesforce/LightningToast';
import { createLogger } from '../../utils/Logger';
import { UiFieldMap } from '../../interfaces/salesforce.types';

/**
 * Locators for Salesforce actions reusable across every object page:
 * the Lightning home shell (global nav, App Launcher) and the generic
 * Lightning record detail layout. Owned by SFReusablePage.
 */
export const SFReusablePageLocators = {
  // ─── Home shell / App Launcher ─────────────────────────────────────────────
  appLauncherButton: 'button[title="App Launcher"]',
  appLauncherSearch: 'input[placeholder="Search apps and items..."]',
  appLauncherTile: (appName: string) => `a.slds-app-launcher__tile-figure:has-text("${appName}")`,
  userProfileButton: 'button.slds-global-header__item-action[title*="View profile"]',
  userNavLabel: '.userNavLabel',
  globalNav: 'nav.slds-context-bar',
  navItem: (label: string) => `a.slds-context-bar__label-action[title="${label}"]`,
  listTitle: '.slds-page-header__title',

  // ─── Record detail ──────────────────────────────────────────────────────────
  // Current Lightning renders the record title in the <records-entity-label>
  // web component. There is no h1.slds-page-header__title on a record page —
  // the only h1 in the document is the app name in the context bar.
  pageTitle: 'records-entity-label',
  editButton: 'button[name="Edit"]',
  saveButton: 'button[name="SaveEdit"]',
  cancelButton: 'button[name="CancelEdit"]',
  deleteButton: 'button[name="Delete"]',
  relatedTabButton: (label: string) => `a.slds-tabs_default__link[title="${label}"]`,
  outputField: (apiName: string) => `lightning-output-field[field-name="${apiName}"] .slds-form-element__static`,
  inputField: (apiName: string) => `lightning-input-field[field-name="${apiName}"] input`,
  fieldLabel: (apiName: string) => `lightning-output-field[field-name="${apiName}"] label`,
} as const;

const loc = SFReusablePageLocators;

/**
 * Reusable Salesforce actions, shared by every object page.
 * AccountPage (and any future object page) extends this to inherit
 * login, home/App Launcher navigation, and generic record-detail actions,
 * layering only object-specific behavior on top.
 */
export class SFReusablePage extends BasePage {
  protected readonly form: LightningRecordForm;
  protected readonly toast: LightningToast;

  constructor(page: Page, loggerContext = 'SF:SFReusablePage') {
    super(page, createLogger(loggerContext));
    this.form = new LightningRecordForm(page);
    this.toast = new LightningToast(page);
  }

  // ─── Auth ────────────────────────────────────────────────────────────────────

  /**
   * Composite action — logs into Salesforce and verifies the Lightning home
   * shell loaded. Delegates to LoginPage so the login flow has one implementation.
   */
  async loginToSalesforce(username: string, password: string): Promise<void> {
    await test.step(`Login to Salesforce as "${username}"`, async () => {
      const login = new LoginPage(this.page);
      await login.navigate();
      await login.login(username, password);
      await login.verifyLoginSuccess();
    });
  }

  // ─── Home shell navigation ───────────────────────────────────────────────────

  async gotoHome(): Promise<void> {
    const url = `${process.env['BASE_URL'] ?? ''}/lightning/page/home`;
    this.logger.info(`Navigating to SF home → ${url}`);
    await this.page.goto(url);
    await this.waitForHomeLoad();
  }

  async waitForHomeLoad(): Promise<void> {
    await this.waitForVisible(loc.appLauncherButton, { timeout: 60_000 });
    await this.waitForSpinnerHidden({ timeout: 60_000 });
  }

  async openAppLauncher(): Promise<void> {
    await this.click(loc.appLauncherButton);
    await this.waitForVisible(loc.appLauncherSearch);
  }

  async navigateToApp(appName: string): Promise<void> {
    await test.step(`Navigate to app "${appName}"`, async () => {
      await this.openAppLauncher();
      await this.fill(loc.appLauncherSearch, appName);
      await this.click(loc.appLauncherTile(appName));
      await this.waitForHomeLoad();
    });
  }

  /** Navigates directly to an object's list view via URL. */
  async navigateToListView(objectApiName: string): Promise<void> {
    await test.step(`Navigate to list view "${objectApiName}"`, async () => {
      const url = `${process.env['BASE_URL'] ?? ''}/lightning/o/${objectApiName}/list`;
      await this.page.goto(url);
      await this.waitForVisible(loc.listTitle);
    });
  }

  async navigateToRecord(recordId: string): Promise<void> {
    await test.step(`Navigate to record "${recordId}"`, async () => {
      const url = `${process.env['BASE_URL'] ?? ''}/lightning/r/${recordId}/view`;
      await this.page.goto(url);
      await this.waitForVisible(loc.pageTitle, { timeout: 60_000 });
    });
  }

  async clickNavItem(label: string): Promise<void> {
    await this.click(loc.navItem(label));
  }

  /** Asserts the logged-in user's name appears in the global header nav. */
  async verifyLoggedInAs(firstName: string): Promise<void> {
    await this.verifyText(loc.userNavLabel, firstName, { timeout: 45_000 });
  }

  // ─── Record detail: state ────────────────────────────────────────────────────

  async waitForLoad(): Promise<void> {
    await this.waitForVisible(loc.pageTitle, { timeout: 60_000 });
    await this.waitForSpinnerHidden({ timeout: 60_000 });
  }

  async getPageTitle(): Promise<string> {
    return (await this.page.locator(loc.pageTitle).innerText()).trim();
  }

  // ─── Record detail: field reading ────────────────────────────────────────────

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

  // ─── Record detail: edit mode ────────────────────────────────────────────────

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
