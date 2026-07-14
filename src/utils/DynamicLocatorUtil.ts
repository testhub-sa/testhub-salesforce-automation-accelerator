import { Locator, Page } from '@playwright/test';

export class DynamicLocatorUtil {

    constructor(private page: Page) {}

    button(buttonName: string): Locator {
        return this.page.locator(`//button[normalize-space()='${buttonName}']`);
    }

    link(linkText: string): Locator {
        return this.page.locator(`//a[normalize-space()='${linkText}']`);
    }

    tableRow(cellValue: string): Locator {
        return this.page.locator(`//tr[.//*[normalize-space()='${cellValue}']]`);
    }

    tableCell(row: number, column: number): Locator {
        return this.page.locator(`//table//tr[${row}]//td[${column}]`);
    }

    dropdownOption(option: string): Locator {
        return this.page.locator(`//*[normalize-space()='${option}']`);
    }

    checkbox(label: string): Locator {
        return this.page.locator(`//label[normalize-space()='${label}']/preceding::input[@type='checkbox'][1]`);
    }

    radioButton(label: string): Locator {
        return this.page.locator(`//label[normalize-space()='${label}']/preceding::input[@type='radio'][1]`);
    }

    icon(iconName: string): Locator {
        return this.page.locator(`//*[contains(@class,'${iconName}')]`);
    }
}