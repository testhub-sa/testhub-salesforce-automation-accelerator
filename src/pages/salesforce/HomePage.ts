import { Page, test } from '@playwright/test';
import { BasePage } from '../BasePage';
import { RecordPageLocators } from './SFReusablePage';
import { createLogger } from '../../utils/Logger';

/**
 * Locators for the Salesforce Lightning home shell (global nav, App Launcher).
 * Owned by HomePage.
 */
export const HomePageLocators = {
  appLauncherButton:  'button[title="App Launcher"]',
  appLauncherSearch:  'input[placeholder="Search apps and items..."]',
  appLauncherTile:    (appName: string) => `a.slds-app-launcher__tile-figure:has-text("${appName}")`,
  userProfileButton:  'button.slds-global-header__item-action[title*="View profile"]',
  userNavLabel:       '.userNavLabel',
  globalNav:          'nav.slds-context-bar',
  navItem:            (label: string) => `a.slds-context-bar__label-action[title="${label}"]`,
  listTitle:          '.slds-page-header__title',
} as const;

export class HomePage extends BasePage {
  private readonly loc = HomePageLocators;

  constructor(page: Page) {
    super(page, createLogger('SF:HomePage'));
  }

  // ─── Navigation ──────────────────────────────────────────────────────────────

  async goto(): Promise<void> {
    const url = `${process.env['BASE_URL'] ?? ''}/lightning/page/home`;
    this.logger.info(`Navigating to SF home → ${url}`);
    await this.page.goto(url);
    await this.waitForLoad();
  }

  async waitForLoad(): Promise<void> {
    await this.waitForVisible(this.loc.appLauncherButton, { timeout: 60_000 });
    await this.waitForSpinnerHidden({ timeout: 60_000 });
  }

  // ─── App Launcher ─────────────────────────────────────────────────────────────

  async openAppLauncher(): Promise<void> {
    await this.click(this.loc.appLauncherButton);
    await this.waitForVisible(this.loc.appLauncherSearch);
  }

  async navigateToApp(appName: string): Promise<void> {
    await test.step(`Navigate to app "${appName}"`, async () => {
      await this.openAppLauncher();
      await this.fill(this.loc.appLauncherSearch, appName);
      await this.click(this.loc.appLauncherTile(appName));
      await this.waitForLoad();
    });
  }

  // ─── Object navigation (direct URL) ──────────────────────────────────────────

  async navigateToObject(objectApiName: string): Promise<void> {
    await test.step(`Navigate to object list "${objectApiName}"`, async () => {
      const url = `${process.env['BASE_URL'] ?? ''}/lightning/o/${objectApiName}/list`;
      await this.page.goto(url);
      await this.waitForVisible(this.loc.listTitle);
    });
  }

  async navigateToRecord(recordId: string): Promise<void> {
    await test.step(`Navigate to record "${recordId}"`, async () => {
      const url = `${process.env['BASE_URL'] ?? ''}/lightning/r/${recordId}/view`;
      await this.page.goto(url);
      await this.waitForVisible(RecordPageLocators.pageTitle, { timeout: 60_000 });
    });
  }

  // ─── Global navigation bar ────────────────────────────────────────────────────

  async clickNavItem(label: string): Promise<void> {
    await this.click(this.loc.navItem(label));
  }

  // ─── Assertions ──────────────────────────────────────────────────────────────

  async verifyLoggedInAs(firstName: string): Promise<void> {
    await this.verifyText(this.loc.userNavLabel, firstName, { timeout: 45_000 });
  }
}
