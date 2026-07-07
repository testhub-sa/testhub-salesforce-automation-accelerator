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
