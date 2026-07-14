import { Locator, Page } from '@playwright/test';

export class LocatorUtil {
    constructor(private page: Page) {}

    byCss(selector: string): Locator {
        return this.page.locator(selector);
    }

    byXpath(xpath: string): Locator {
        return this.page.locator(`xpath=${xpath}`);
    }

    byId(id: string): Locator {
        return this.page.locator(`#${id}`);
    }

    byClass(className: string): Locator {
        return this.page.locator(`.${className}`);
    }

    byText(text: string): Locator {
        return this.page.getByText(text);
    }

    byExactText(text: string): Locator {
        return this.page.getByText(text, { exact: true });
    }

    byLabel(label: string): Locator {
        return this.page.getByLabel(label);
    }

    byPlaceholder(text: string): Locator {
        return this.page.getByPlaceholder(text);
    }

    byRole(role: Parameters<Page['getByRole']>[0], name?: string): Locator {
        return name
            ? this.page.getByRole(role, { name })
            : this.page.getByRole(role);
    }

    byTestId(testId: string): Locator {
        return this.page.getByTestId(testId);
    }
}