import { Locator, Page } from '@playwright/test';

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
