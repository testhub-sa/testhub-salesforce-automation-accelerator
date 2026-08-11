import { Locator, Page } from '@playwright/test';
import { ILogger } from '../../interfaces/ILogger';
import { createLogger } from '../../utils/Logger';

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
    // Lightning record pages do not render <lightning-output-field>; that element
    // only appears inside lightning-record-form/-view-form components. On a standard
    // record page Salesforce's own hook is the data-target-selection-name attribute,
    // "sfdc:RecordField.<Object>.<FieldApiName>" — the same identifier the Lightning
    // App Builder uses to target a field. Measured on a live org: 0 matches for
    // lightning-output-field, 21 for the attribute.
    //
    // ONE locator matching either form, not a count()-then-choose. count() resolves
    // immediately, so on a tab that is still rendering it returns 0 and silently
    // selects the branch that cannot match — Playwright's auto-waiting only helps if
    // both alternatives are inside the same locator.
    const matches = this.container.locator(
      `[data-target-selection-name^="sfdc:RecordField."][data-target-selection-name$=".${fieldApiName}"], `
      + `lightning-output-field[field-name="${fieldApiName}"]`
    );

    const count = await matches.count();
    if (count > 1) {
      this.logger.warn(
        `getFieldValue → ${count} elements match field-name="${fieldApiName}"; reading the first. ` +
        `Pass a scoped container to LightningRecordForm if this isn't the intended one.`
      );
    }

    const locator = matches.first().locator('.slds-form-element__static, .slds-form-element__control').first();

    await locator.waitFor({ state: 'visible', timeout: 30_000 });

    // Inline edit wraps the value in a clickable affordance, so innerText on the
    // container returns "Acme Corporation\nEdit Account Name". Stripping every
    // button removes the value with it — the value lives INSIDE the button.
    //
    // Read Salesforce's own formatted-value component instead. Lightning renders
    // each field type through one of these, so this is the displayed value without
    // the edit chrome, and it works for links, dates and numbers alike.
    const formatted = locator.locator(
      'lightning-formatted-text, lightning-formatted-url, lightning-formatted-number, '
      + 'lightning-formatted-date-time, lightning-formatted-email, lightning-formatted-phone, '
      + 'lightning-formatted-address, lightning-base-formatted-text'
    ).first();

    if (await formatted.count() > 0) {
      return (await formatted.innerText()).replace(/\s+/g, ' ').trim();
    }

    // No formatted component (picklists and lookups sometimes render plainly):
    // take the container text and drop the trailing "Edit <label>" line the inline
    // edit button contributes.
    const raw = await locator.innerText();
    return raw
      .split('\n')
      .filter((line) => !/^\s*Edit\b/.test(line))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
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
