import { Locator } from '@playwright/test';
import { RetryOptions } from './IRetryHandler';

export interface ActionOptions {
  timeout?: number;
  /** When true, the value/text passed to this action is masked in logs (e.g. passwords, tokens). */
  sensitive?: boolean;
}

export interface TypeOptions extends ActionOptions {
  delay?: number;
}

export interface WaitOptions {
  timeout?: number;
}

export interface IBasePage {
  click(locator: string | Locator, options?: ActionOptions): Promise<void>;
  fill(locator: string | Locator, value: string, options?: ActionOptions): Promise<void>;
  type(locator: string | Locator, text: string, options?: TypeOptions): Promise<void>;
  selectDropdown(locator: string | Locator, value: string, options?: ActionOptions): Promise<void>;
  selectDropdownByIndex(locator: string | Locator, index: number, options?: ActionOptions): Promise<void>;
  hover(locator: string | Locator, options?: ActionOptions): Promise<void>;
  pressKey(locator: string | Locator, key: string, options?: ActionOptions): Promise<void>;
  doubleClick(locator: string | Locator, options?: ActionOptions): Promise<void>;
  rightClick(locator: string | Locator, options?: ActionOptions): Promise<void>;
  selectCheckbox(locator: string | Locator, options?: ActionOptions): Promise<void>;
  unselectCheckbox(locator: string | Locator, options?: ActionOptions): Promise<void>;
  selectRadioButton(locator: string | Locator, options?: ActionOptions): Promise<void>;
  scrollIntoViewIfNeeded(locator: string | Locator, options?: WaitOptions): Promise<void>;
  waitForVisible(locator: string | Locator, options?: WaitOptions): Promise<void>;
  waitForHidden(locator: string | Locator, options?: WaitOptions): Promise<void>;
  waitForSpinnerHidden(options?: WaitOptions): Promise<void>;
  waitUntilElementIsVisible(locator: string | Locator, options?: WaitOptions): Promise<void>;
  waitUntilPageContains(text: string, options?: WaitOptions): Promise<void>;
  getText(locator: string | Locator, options?: WaitOptions): Promise<string>;
  getInputValue(locator: string | Locator, options?: WaitOptions): Promise<string>;
  isVisible(locator: string | Locator): Promise<boolean>;
  isEnabled(locator: string | Locator): Promise<boolean>;
  isChecked(locator: string | Locator): Promise<boolean>;
  isEditable(locator: string | Locator): Promise<boolean>;
  verifyText(locator: string | Locator, expectedText: string, options?: WaitOptions): Promise<void>;
  verifyVisible(locator: string | Locator, options?: WaitOptions): Promise<void>;
  verifyHidden(locator: string | Locator, options?: WaitOptions): Promise<void>;
  elementShouldBeVisible(locator: string | Locator, options?: WaitOptions): Promise<void>;
  elementShouldNotBeVisible(locator: string | Locator, options?: WaitOptions): Promise<void>;
  verifyEnabled(locator: string | Locator, options?: WaitOptions): Promise<void>;
  verifyDisabled(locator: string | Locator, options?: WaitOptions): Promise<void>;
  verifyChecked(locator: string | Locator, options?: WaitOptions): Promise<void>;
  verifyCount(locator: string | Locator, count: number, options?: WaitOptions): Promise<void>;
  verifyAttribute(
    locator: string | Locator,
    attribute: string,
    expectedValue: string | RegExp,
    options?: WaitOptions
  ): Promise<void>;
  verifyURL(expected: string | RegExp, options?: WaitOptions): Promise<void>;
  switchWindow(target?: number | string): Promise<void>;
  selectFrame(locator: string | Locator, options?: WaitOptions): Promise<void>;
  unselectFrame(): void;
  captureScreenshot(name?: string): Promise<Buffer>;
  uploadFile(locator: string | Locator, filePaths: string | string[]): Promise<void>;
  withRetry<T>(action: () => Promise<T>, description?: string, options?: RetryOptions): Promise<T>;
}
