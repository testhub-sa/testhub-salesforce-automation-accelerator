import { Locator } from '@playwright/test';
import { ActionOptions, TypeOptions, WaitOptions } from '../interfaces/IBasePage';
import { GenericActions } from '../pages/GenericActions';
import { SFReusableActions } from '../utils/sfReusableActions';
import { getCurrentPage } from './context';

/**
 * Generic, app-agnostic element-action keywords (click/fill/verify/wait...),
 * named after the Robot Framework SeleniumLibrary vocabulary this codebase's
 * own method docs already reference (`elementShouldBeVisible`,
 * `waitUntilPageContains`, ...).
 *
 * Not meant to be imported from this file directly in a spec — import the
 * `keywords` namespace from `src/keywords/index.ts` instead (which re-exports
 * everything here), paired with `test` from `./fixtures` (not
 * `@playwright/test`) so the current page is wired automatically before each test:
 *
 *   import { test } from '../../src/keywords/fixtures';
 *   import * as keywords from '../../src/keywords';
 *
 *   await keywords.clickElement(loc.newButton);
 *   await keywords.inputText(loc.firstName, 'John');
 *   await keywords.elementShouldBeVisible(loc.successToast);
 */
function generic(): GenericActions {
  return new GenericActions(getCurrentPage());
}

// ─── Interactions ────────────────────────────────────────────────────────────
export const clickElement = (locator: string | Locator, options?: ActionOptions) => generic().click(locator, options);
export const doubleClickElement = (locator: string | Locator, options?: ActionOptions) => generic().doubleClick(locator, options);
export const rightClickElement = (locator: string | Locator, options?: ActionOptions) => generic().rightClick(locator, options);
export const inputText = (locator: string | Locator, value: string, options?: ActionOptions) => generic().fill(locator, value, options);
export const inputPassword = (locator: string | Locator, value: string, options?: ActionOptions) =>
  generic().fill(locator, value, { ...options, sensitive: true });
export const typeText = (locator: string | Locator, text: string, options?: TypeOptions) => generic().type(locator, text, options);
export const selectFromListByValue = (locator: string | Locator, value: string, options?: ActionOptions) =>
  generic().selectDropdown(locator, value, options);
export const selectFromListByIndex = (locator: string | Locator, index: number, options?: ActionOptions) =>
  generic().selectDropdownByIndex(locator, index, options);
export const mouseOver = (locator: string | Locator, options?: ActionOptions) => generic().hover(locator, options);
export const pressKeys = (locator: string | Locator, key: string, options?: ActionOptions) => generic().pressKey(locator, key, options);
export const selectCheckbox = (locator: string | Locator, options?: ActionOptions) => generic().selectCheckbox(locator, options);
export const unselectCheckbox = (locator: string | Locator, options?: ActionOptions) => generic().unselectCheckbox(locator, options);
export const selectRadioButton = (locator: string | Locator, options?: ActionOptions) => generic().selectRadioButton(locator, options);
export const scrollElementIntoView = (locator: string | Locator, options?: WaitOptions) =>
  generic().scrollIntoViewIfNeeded(locator, options);
export const chooseFile = (locator: string | Locator, filePaths: string | string[]) => generic().uploadFile(locator, filePaths);

// ─── Waits ───────────────────────────────────────────────────────────────────
export const waitUntilElementIsVisible = (locator: string | Locator, options?: WaitOptions) => generic().waitForVisible(locator, options);
export const waitUntilElementIsNotVisible = (locator: string | Locator, options?: WaitOptions) => generic().waitForHidden(locator, options);
export const waitForSpinnerToDisappear = (options?: WaitOptions) => generic().waitForSpinnerHidden(options);
export const waitUntilPageContains = (text: string, options?: WaitOptions) => generic().waitUntilPageContains(text, options);

// ─── Reads ───────────────────────────────────────────────────────────────────
export const getText = (locator: string | Locator, options?: WaitOptions) => generic().getText(locator, options);
export const getValue = (locator: string | Locator, options?: WaitOptions) => generic().getInputValue(locator, options);
export const isElementVisible = (locator: string | Locator) => generic().isVisible(locator);
export const isElementEnabled = (locator: string | Locator) => generic().isEnabled(locator);
export const isElementChecked = (locator: string | Locator) => generic().isChecked(locator);
export const isElementEditable = (locator: string | Locator) => generic().isEditable(locator);

// ─── Assertions ──────────────────────────────────────────────────────────────
export const elementShouldContain = (locator: string | Locator, expectedText: string, options?: WaitOptions) =>
  generic().verifyText(locator, expectedText, options);
export const elementShouldBeVisible = (locator: string | Locator, options?: WaitOptions) => generic().verifyVisible(locator, options);
export const elementShouldNotBeVisible = (locator: string | Locator, options?: WaitOptions) => generic().verifyHidden(locator, options);
export const elementShouldBeEnabled = (locator: string | Locator, options?: WaitOptions) => generic().verifyEnabled(locator, options);
export const elementShouldBeDisabled = (locator: string | Locator, options?: WaitOptions) => generic().verifyDisabled(locator, options);
export const checkboxShouldBeSelected = (locator: string | Locator, options?: WaitOptions) => generic().verifyChecked(locator, options);
export const elementCountShouldBe = (locator: string | Locator, count: number, options?: WaitOptions) =>
  generic().verifyCount(locator, count, options);
export const elementAttributeValueShouldBe = (
  locator: string | Locator,
  attribute: string,
  expectedValue: string | RegExp,
  options?: WaitOptions
) => generic().verifyAttribute(locator, attribute, expectedValue, options);
export const locationShouldBe = (expected: string | RegExp, options?: WaitOptions) => generic().verifyURL(expected, options);

// ─── Frames & windows ──────────────────────────────────────────────────────────
export const switchWindow = (targetWindow?: number | string) => generic().switchWindow(targetWindow);
export const selectFrame = (locator: string | Locator, options?: WaitOptions) => generic().selectFrame(locator, options);
export const unselectFrame = () => generic().unselectFrame();

// ─── Utilities ─────────────────────────────────────────────────────────────────
export const capturePageScreenshot = (name?: string) => generic().captureScreenshot(name);

// ─── Salesforce-wide keywords (SFReusableActions) ───────────────────────────────
/**
 * App Launcher/home nav, generic record-detail Edit/Save/Cancel, field
 * read/write, related tabs, and logout — shared by every Salesforce object
 * page (`SFReusableActions`), so these live here rather than duplicated on
 * each object page's own keyword exports.
 */
function sf(): SFReusableActions {
  return new SFReusableActions(getCurrentPage());
}

export const loginToSalesforce = (username: string, password: string) => sf().loginToSalesforce(username, password);
export const logout = () => sf().logout();
export const goToSfHome = () => sf().gotoHome();
export const waitForSfHomeToLoad = () => sf().waitForHomeLoad();
export const openAppLauncher = () => sf().openAppLauncher();
export const navigateToApp = (appName: string) => sf().navigateToApp(appName);
export const navigateToListView = (objectApiName: string) => sf().navigateToListView(objectApiName);
export const navigateToRecord = (recordId: string) => sf().navigateToRecord(recordId);
export const clickNavItem = (label: string) => sf().clickNavItem(label);
export const verifyLoggedInAs = (firstName: string) => sf().verifyLoggedInAs(firstName);
export const waitForRecordPageToLoad = () => sf().waitForLoad();
export const getPageTitle = () => sf().getPageTitle();
export const getFieldValue = (fieldApiName: string) => sf().getFieldValue(fieldApiName);
export const getFieldValues = (fieldApiNames: string[]) => sf().getFieldValues(fieldApiNames);
export const getAllFieldValues = () => sf().getAllFieldValues();
export const clickEdit = () => sf().clickEdit();
export const clickSave = () => sf().clickSave();
export const verifySaveToast = (expectedText?: string) => sf().verifySaveToast(expectedText);
export const clickCancel = () => sf().clickCancel();
export const setFieldValue = (fieldApiName: string, value: string) => sf().setFieldValue(fieldApiName, value);
export const clickRelatedTab = (tabLabel: string) => sf().clickRelatedTab(tabLabel);
