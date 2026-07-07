import { Locator, Page } from '@playwright/test';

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
