import { Locator, Page, test } from '@playwright/test';
import { BasePage } from '../pages/BasePage';
import { LoginPage } from '../pages/salesforce/LoginPage';
import { ILogger } from '../interfaces/ILogger';
import { UiFieldMap } from '../interfaces/salesforce.types';
import { createLogger } from './Logger';

/**
 * Reusable Salesforce actions and Lightning Web Component wrappers, shared by
 * every object page — consolidated here (previously `SFReusablePage.ts` under
 * `src/pages/salesforce/` plus one file per widget under
 * `src/components/salesforce/`) so all reusable Salesforce action logic lives
 * in one place alongside the rest of the framework's utilities.
 *
 * Contains:
 *  - `SFReusableActions` — home shell/App Launcher navigation, generic record-
 *    detail actions (Edit/Save/Cancel, field read/write, related tabs). Object
 *    page objects (one per Salesforce object, e.g. Account/Contact/Opportunity)
 *    extend this to inherit login and record-detail behavior, layering only
 *    object-specific behavior on top.
 *  - `LightningToast` / `LightningRecordForm` / `LightningCombobox` /
 *    `LightningLookup` / `LightningDataTable` — wrappers for individual
 *    Lightning widgets, each scoped to one instance of that widget on the page
 *    (most take a `container` Locator for that reason — a page can have more
 *    than one combobox/lookup/table). `SFReusableActions` composes the form
 *    and toast wrappers rather than duplicating their logic.
 */

// ─── LightningToast ──────────────────────────────────────────────────────────

export type ToastVariant = 'success' | 'error' | 'warning' | 'info' | 'unknown';

/**
 * Interacts with the Salesforce Lightning toast notification banner
 * shown after Save / Delete / other record actions
 * (`<div class="slds-notify slds-notify--toast slds-theme--success">`).
 */
export class LightningToast {
  private readonly container: Locator;

  constructor(private readonly page: Page) {
    this.container = page.locator('.slds-notify--toast, .slds-notify_toast').first();
  }

  /** Waits for a toast to appear and returns its trimmed message text. */
  async getMessage(timeout = 15_000): Promise<string> {
    await this.container.waitFor({ state: 'visible', timeout });
    return (
      await this.container.locator('.slds-notify__content, .toastContent').innerText()
    ).trim();
  }

  /** Returns the toast variant, read from its `slds-theme--*` class. */
  async getVariant(timeout = 15_000): Promise<ToastVariant> {
    await this.container.waitFor({ state: 'visible', timeout });
    const classes = (await this.container.getAttribute('class')) ?? '';

    if (/slds-theme[-_]{1,2}success/.test(classes)) return 'success';
    if (/slds-theme[-_]{1,2}error/.test(classes)) return 'error';
    if (/slds-theme[-_]{1,2}warning/.test(classes)) return 'warning';
    if (/slds-theme[-_]{1,2}info/.test(classes)) return 'info';
    return 'unknown';
  }

  /** Asserts a success toast appeared, optionally checking its message text. */
  async verifySuccess(expectedText?: string, timeout = 15_000): Promise<void> {
    const variant = await this.getVariant(timeout);
    if (variant !== 'success') {
      throw new Error(`Expected a success toast but got "${variant}"`);
    }
    if (expectedText) {
      const message = await this.getMessage(timeout);
      if (!message.includes(expectedText)) {
        throw new Error(`Toast message "${message}" does not contain "${expectedText}"`);
      }
    }
  }

  /** Asserts an error toast appeared, optionally checking its message text. */
  async verifyError(expectedText?: string, timeout = 15_000): Promise<void> {
    const variant = await this.getVariant(timeout);
    if (variant !== 'error') {
      throw new Error(`Expected an error toast but got "${variant}"`);
    }
    if (expectedText) {
      const message = await this.getMessage(timeout);
      if (!message.includes(expectedText)) {
        throw new Error(`Toast message "${message}" does not contain "${expectedText}"`);
      }
    }
  }

  /** Dismisses the toast via its close button, if present. */
  async dismiss(): Promise<void> {
    const closeButton = this.container.locator('button.slds-notify__close, button[title="Close"]');
    if (await closeButton.isVisible().catch(() => false)) {
      await closeButton.click();
    }
  }

  /** Waits for the toast to disappear (auto-dismiss or manual). */
  async waitForDismissed(timeout = 15_000): Promise<void> {
    await this.container.waitFor({ state: 'hidden', timeout });
  }
}

// ─── LightningRecordForm ─────────────────────────────────────────────────────

/**
 * Reads field values from a Salesforce Lightning record detail page.
 * Works with `lightning-output-field` elements rendered in view mode.
 *
 * SF Lightning renders each field as:
 *   <lightning-output-field field-name="Name">
 *     <div class="slds-form-element__static">Acme Corp</div>
 *   </lightning-output-field>
 */
export class LightningRecordForm {
  constructor(
    private readonly page: Page,
    /** Optional root to scope reads to (e.g. a specific tab/section) when a
     *  field-name appears more than once on the page (compact layout,
     *  Highlights Panel, related-list inline edit, ...). Defaults to the page. */
    private readonly container: Locator | Page = page,
    private readonly logger: ILogger = createLogger('LightningRecordForm')
  ) {}

  /** Returns the visible text value of a field by its API name. */
  async getFieldValue(fieldApiName: string): Promise<string> {
    const matches = this.container.locator(`lightning-output-field[field-name="${fieldApiName}"]`);

    const count = await matches.count();
    if (count > 1) {
      this.logger.warn(
        `getFieldValue → ${count} elements match field-name="${fieldApiName}"; reading the first. ` +
        `Pass a scoped container to LightningRecordForm if this isn't the intended one.`
      );
    }

    const locator = matches.first().locator('.slds-form-element__static, .slds-form-element__control').first();

    await locator.waitFor({ state: 'visible', timeout: 30_000 });
    return (await locator.innerText()).trim();
  }

  /** Returns a map of field API name → visible value for a list of fields. */
  async getFieldValues(fieldApiNames: string[]): Promise<Record<string, string>> {
    const result: Record<string, string> = {};
    await Promise.all(
      fieldApiNames.map(async field => {
        result[field] = await this.getFieldValue(field);
      })
    );
    return result;
  }

  /** Returns ALL output fields visible within the container (or page) as a map. */
  async getAllFieldValues(): Promise<Record<string, string>> {
    const fields = await this.container.locator('lightning-output-field[field-name]').all();
    const result: Record<string, string> = {};
    await Promise.all(
      fields.map(async f => {
        const name = await f.getAttribute('field-name') ?? '';
        const value = await f
          .locator('.slds-form-element__static, .slds-form-element__control')
          .first()
          .innerText()
          .catch(() => '');
        result[name] = value.trim();
      })
    );
    return result;
  }

  /** Returns the value of a field label on the classic detail view (non-LWC). */
  async getDetailViewValue(labelText: string): Promise<string> {
    return this.container
      .locator(`td.dataCol:near(td.labelCol:has-text("${labelText}"))`)
      .first()
      .innerText();
  }
}

// ─── LightningCombobox ───────────────────────────────────────────────────────

/**
 * Interacts with Salesforce `lightning-combobox` components.
 * These are NOT native <select> elements — they use custom LWC markup.
 */
export class LightningCombobox {
  constructor(
    private readonly page: Page,
    private readonly container: Locator
  ) {}

  /**
   * Opens the dropdown and selects an option by its visible label.
   * @param exact - when true, matches the option label exactly instead of a
   *   substring (use this when labels overlap, e.g. "Open" vs "Open - Not Contacted").
   */
  async select(optionLabel: string, exact = false): Promise<void> {
    await this.container.locator('button.slds-combobox__form-element, input[role="combobox"]').click();

    const hasText = exact ? new RegExp(`^${escapeRegExp(optionLabel)}$`) : optionLabel;
    const item = this.page.locator('lightning-base-combobox-item[data-value]', { hasText }).first();

    await item.waitFor({ state: 'visible', timeout: 15_000 });
    await item.click();
  }

  /** Returns the currently selected label. */
  async getValue(): Promise<string> {
    return (
      await this.container
        .locator('input[readonly], .slds-combobox__form-element span')
        .first()
        .innerText()
    ).trim();
  }

  /** Returns all available option labels without selecting any. */
  async getOptions(): Promise<string[]> {
    await this.container.locator('button.slds-combobox__form-element, input[role="combobox"]').click();
    const items = await this.page.locator('lightning-base-combobox-item[data-value]').allInnerTexts();
    await this.page.keyboard.press('Escape');
    return items.map(t => t.trim());
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ─── LightningLookup ─────────────────────────────────────────────────────────

/**
 * Interacts with Salesforce `lightning-lookup` (relationship lookup) fields.
 */
export class LightningLookup {
  constructor(
    private readonly page: Page,
    private readonly container: Locator
  ) {}

  /** Types a search term and selects the matching option from the dropdown. */
  async search(searchTerm: string, optionText?: string): Promise<void> {
    const input = this.container.locator('input[type="text"]');
    await input.click();

    // pressSequentially (not fill) to trigger the lookup's keystroke-debounced
    // search — some LWC lookups filter off keyup/keydown, not a single `input` event.
    await input.pressSequentially(searchTerm, { delay: 50 });

    // Wait for the option matching the search term directly, rather than "any
    // item exists" — waiting on the first item that happens to already be in
    // the DOM (e.g. a stale "recently viewed" entry) races with the debounced
    // search and can select the wrong record.
    const target = optionText ?? searchTerm;
    const match = this.page.locator('lightning-base-combobox-item', { hasText: target }).first();

    await match.waitFor({ state: 'visible', timeout: 15_000 });
    await match.click();
  }

  /** Clears the currently selected value (removes the pill). */
  async clear(): Promise<void> {
    const pill = this.container.locator('.slds-pill__remove');
    if (await pill.isVisible()) {
      await pill.click();
    }
  }

  /** Returns the label of the currently selected record. */
  async getValue(): Promise<string> {
    const pill = this.container.locator('.slds-pill__label');
    if (await pill.isVisible()) {
      return (await pill.innerText()).trim();
    }
    return (await this.container.locator('input[type="text"]').inputValue()).trim();
  }
}

// ─── LightningDataTable ──────────────────────────────────────────────────────

/**
 * Reads data from Salesforce `lightning-datatable` components.
 */
export class LightningDataTable {
  constructor(private readonly container: Locator) {}

  /** Total number of data rows currently rendered (excludes header). */
  async getRowCount(): Promise<number> {
    return this.container.locator('tbody tr[data-row-key-value]').count();
  }

  /** Returns the text of a specific cell identified by row index (0-based) and column label. */
  async getCellValue(rowIndex: number, columnLabel: string): Promise<string> {
    const row = this.container.locator('tbody tr[data-row-key-value]').nth(rowIndex);
    return (await row.locator(`td[data-label="${columnLabel}"]`).innerText()).trim();
  }

  /** Returns all visible column headers. */
  async getColumnHeaders(): Promise<string[]> {
    const headers = await this.container
      .locator('thead th[scope="col"] .slds-th__action span')
      .allInnerTexts();
    return headers.map(h => h.trim()).filter(Boolean);
  }

  /** Returns all cell values for a given row as label → value map. */
  async getRowData(rowIndex: number): Promise<Record<string, string>> {
    const row = this.container.locator('tbody tr[data-row-key-value]').nth(rowIndex);
    const cells = await row.locator('td[data-label]').all();
    const result: Record<string, string> = {};
    await Promise.all(
      cells.map(async cell => {
        const label = (await cell.getAttribute('data-label')) ?? '';
        result[label] = (await cell.innerText()).trim();
      })
    );
    return result;
  }

  /**
   * Returns all rows as an array of label → value maps.
   * Lightning datatable virtualizes rows above a threshold — off-screen rows
   * simply aren't in the DOM yet, so this scrolls the table's viewport first
   * to force every row to render before reading.
   */
  async getAllRows(): Promise<Record<string, string>[]> {
    await this.scrollToLoadAllRows();

    const count = await this.getRowCount();
    const rows: Record<string, string>[] = [];
    for (let i = 0; i < count; i++) {
      rows.push(await this.getRowData(i));
    }
    return rows;
  }

  /** Finds the first row where a specific column matches a value. */
  async findRow(columnLabel: string, value: string): Promise<Record<string, string> | null> {
    const rows = await this.getAllRows();
    return rows.find(r => r[columnLabel]?.trim() === value) ?? null;
  }

  /**
   * Scrolls the datatable's internal viewport until the rendered row count
   * stops growing (or `maxIterations` is hit), forcing virtualized rows to render.
   * A no-op for small/non-virtualized tables — the count stabilizes on the first pass.
   */
  private async scrollToLoadAllRows(maxIterations = 25): Promise<void> {
    const scrollable = this.container.locator('.slds-scrollable_y, div[role="grid"]').first();
    let previousCount = -1;

    for (let i = 0; i < maxIterations; i++) {
      const currentCount = await this.getRowCount();
      if (currentCount === previousCount) return;
      previousCount = currentCount;

      await scrollable
        .evaluate(el => { el.scrollTop = el.scrollHeight; })
        .catch(() => { /* no scrollable viewport — table isn't virtualized */ });

      await this.container.page().waitForTimeout(150);
    }
  }
}

// ─── SFReusableActions ───────────────────────────────────────────────────────

/**
 * Locators for Salesforce actions reusable across every object page:
 * the Lightning home shell (global nav, App Launcher) and the generic
 * Lightning record detail layout. Owned by SFReusableActions.
 */
export const SFReusableActionsLocators = {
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
  pageTitle: 'h1.slds-page-header__title',
  editButton: 'button[name="Edit"]',
  saveButton: 'button[name="SaveEdit"]',
  cancelButton: 'button[name="CancelEdit"]',
  deleteButton: 'button[name="Delete"]',
  relatedTabButton: (label: string) => `a.slds-tabs_default__link[title="${label}"]`,
  outputField: (apiName: string) => `lightning-output-field[field-name="${apiName}"] .slds-form-element__static`,
  inputField: (apiName: string) => `lightning-input-field[field-name="${apiName}"] input`,
  fieldLabel: (apiName: string) => `lightning-output-field[field-name="${apiName}"] label`,
} as const;

const loc = SFReusableActionsLocators;

/**
 * Reusable Salesforce actions, shared by every object page.
 * Any object page (e.g. an Account or Contact page object) extends this to
 * inherit login, home/App Launcher navigation, and generic record-detail
 * actions, layering only object-specific behavior on top.
 */
export class SFReusableActions extends BasePage {
  protected readonly form: LightningRecordForm;
  protected readonly toast: LightningToast;

  constructor(page: Page, loggerContext = 'SF:SFReusableActions') {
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
