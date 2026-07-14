import { faker } from '@faker-js/faker';

export class StringUtil {

    static randomString(length = 10): string {
        return faker.string.alphanumeric(length);
    }

    static randomAlpha(length = 8): string {
        return faker.string.alpha(length);
    }

    static randomNumber(length = 5): string {
        return faker.string.numeric(length);
    }

    static randomEmail(): string {
        return faker.internet.email().toLowerCase();
    }

    static randomPhone(): string {
        return faker.phone.number('##########');
    }

    static randomAccountName(): string {
        return `Account_${faker.string.alphanumeric(6)}`;
    }

    static randomContactName(): string {
        return faker.person.fullName();
    }

    static randomOpportunityName(): string {
        return `Opportunity_${faker.string.alphanumeric(5)}`;
    }

    static randomUUID(): string {
        return faker.string.uuid();
    }
}