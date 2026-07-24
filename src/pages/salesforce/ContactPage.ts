import { Page, test } from '@playwright/test';
import { SFReusablePage } from './SFReusablePage';
import { LightningLookup } from '../../components/salesforce/LightningLookup';
import { SfContact } from '../../interfaces/salesforce.types';

/** Text/plain-input Contact fields fillable via lightning-input-field. AccountId is a lookup — handled separately. */
const CONTACT_TEXT_FIELDS: (keyof SfContact)[] = [
  'FirstName', 'LastName', 'Email', 'Phone', 'MobilePhone',
  'Title', 'Department',
  'MailingStreet', 'MailingCity', 'MailingState', 'MailingPostalCode', 'MailingCountry',
];

/**
 * Locators specific to the Contact object: the list-view "New" action and the
 * resulting "New Contact" modal. Record-detail locators (Save/Cancel/fields)
 * are inherited from SFReusablePage since the modal reuses the same
 * lightning-input-field / button[name="SaveEdit"] markup as inline edit.
 */
export const ContactPageLocators = {
  newButton: 'a[title="New"], button[name="New"]',
  modal: 'section.slds-modal',
  modalSaveButton: 'section.slds-modal button[name="SaveEdit"]',
  modalCancelButton: 'section.slds-modal button[name="CancelEdit"]',
  accountLookup: 'lightning-input-field[field-name="AccountId"]',
} as const;

export class ContactPage extends SFReusablePage {
  private readonly loc = ContactPageLocators;

  constructor(page: Page) {
    super(page, 'SF:ContactPage');
  }

  // ─── Navigation ──────────────────────────────────────────────────────────────

  async navigateById(contactId: string): Promise<void> {
    const url = `${process.env['BASE_URL'] ?? ''}/lightning/r/Contact/${contactId}/view`;
    this.logger.info(`Navigate to Contact → ${contactId}`);
    await this.page.goto(url);
    await this.waitForLoad();
  }

  /** Opens the "New Contact" modal from the Contact list view. */
  async openNewContactForm(): Promise<void> {
    await test.step('Open New Contact form', async () => {
      await this.navigateToListView('Contact');
      await this.click(this.loc.newButton);
      await this.waitForVisible(this.loc.modal);
    });
  }

  // ─── Field entry ─────────────────────────────────────────────────────────────

  /** Fills every field present on the given (partial) contact into the New Contact modal. */
  async fillContactForm(contact: Partial<SfContact>): Promise<void> {
    await test.step('Fill Contact fields', async () => {
      for (const field of CONTACT_TEXT_FIELDS) {
        const value = contact[field];
        if (value !== undefined && value !== '') {
          await this.setFieldValue(field, String(value));
        }
      }

      if (contact.AccountId) {
        const lookup = new LightningLookup(this.page, this.page.locator(this.loc.accountLookup));
        await lookup.search(contact.AccountId);
      }
    });
  }

  /** Saves the New Contact modal and waits for the created record page to load. */
  async saveNewContact(): Promise<void> {
    await test.step('Save new Contact', async () => {
      await this.click(this.loc.modalSaveButton);
      await this.waitForHidden(this.loc.modal);
      await this.waitForLoad();
    });
  }

  /**
   * Composite action — opens the New Contact form, fills every supplied field,
   * and saves. Returns the new Contact's record Id parsed from the resulting URL.
   */
  async createContact(contact: Partial<SfContact>): Promise<string> {
    const name = `${contact.FirstName ?? ''} ${contact.LastName ?? ''}`.trim();

    return test.step(`Create Contact "${name}"`, async () => {
      await this.openNewContactForm();
      await this.fillContactForm(contact);
      await this.saveNewContact();
      return this.getContactIdFromUrl();
    });
  }

  getContactIdFromUrl(): string {
    const match = /\/lightning\/r\/Contact\/([a-zA-Z0-9]+)\/view/.exec(this.page.url());
    if (!match) {
      throw new Error(`Could not parse Contact Id from URL: ${this.page.url()}`);
    }
    return match[1];
  }

  // ─── Typed field reads ────────────────────────────────────────────────────────

  async getFirstName(): Promise<string> { return this.getFieldValue('FirstName'); }
  async getLastName(): Promise<string>  { return this.getFieldValue('LastName'); }
  async getEmail(): Promise<string>     { return this.getFieldValue('Email'); }
  async getPhone(): Promise<string>     { return this.getFieldValue('Phone'); }

  /** Reads all standard Contact fields in one shot. */
  async getContactSnapshot(): Promise<Record<string, string>> {
    return test.step('Read Contact field snapshot', async () => {
      return this.getFieldValues(CONTACT_TEXT_FIELDS as string[]);
    });
  }
}
