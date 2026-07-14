import { Locator, Page } from '@playwright/test';

export class SalesforceLocatorUtil {

    constructor(private page: Page) {}

    appLauncher(): Locator {
        return this.page.locator("//button[@title='App Launcher']");
    }

    app(appName: string): Locator {
        return this.page.locator(`//one-app-launcher-menu-item//*[normalize-space()='${appName}']`);
    }

    tab(tabName: string): Locator {
        return this.page.locator(`//a[@title='${tabName}']`);
    }

    objectRecord(recordName: string): Locator {
        return this.page.locator(`//a[@title='${recordName}']`);
    }

    lightningInput(label: string): Locator {
        return this.page.locator(
            `//label[contains(normalize-space(),'${label}')]/following::input[1]`
        );
    }

    lightningTextArea(label: string): Locator {
        return this.page.locator(
            `//label[contains(normalize-space(),'${label}')]/following::textarea[1]`
        );
    }

    lightningCombobox(label: string): Locator {
        return this.page.locator(
            `//label[contains(normalize-space(),'${label}')]/following::*[@role='combobox'][1]`
        );
    }

    actionButton(buttonName: string): Locator {
        return this.page.locator(`//button[@title='${buttonName}']`);
    }

    relatedList(listName: string): Locator {
        return this.page.locator(`//h2[contains(.,'${listName}')]`);
    }

    toastMessage(message: string): Locator {
        return this.page.locator(`//span[contains(normalize-space(),'${message}')]`);
    }

    spinner(): Locator {
        return this.page.locator(".slds-spinner");
    }

    globalSearch(): Locator {
        return this.page.locator("input[placeholder='Search...']");
    }
}