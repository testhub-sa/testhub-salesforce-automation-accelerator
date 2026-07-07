import { test, expect } from '@playwright/test';
import * as path from 'path';
import { jsonReader } from '../../src/testdata/loaders/JsonReader';
import { excelReader } from '../../src/testdata/loaders/ExcelReader';
import { Tags } from '../../src/tags/tags';

/**
 * Smoke-checks the Excel and JSON data loaders against sample fixture files.
 * Lives outside tests/salesforce/ on purpose — it needs no Salesforce login,
 * demonstrating that a new, non-auth module under tests/ is picked up by
 * playwright.config.ts's module discovery with zero config changes.
 */

const JSON_FILE  = path.resolve('src/testdata/json/sf-contacts.json');
const EXCEL_FILE = path.resolve('src/testdata/excel/sf-contacts.xlsx');

interface SampleContact {
  firstName: string;
  lastName: string;
  email: string;
}

test.describe('Data loaders', { tag: [Tags.DATA, Tags.SMOKE] }, () => {

  test('JsonReader reads a keyed record', async () => {
    const contact = await jsonReader.get<SampleContact>(
      'TC_Data_JSON_001 - Sample contact record',
      JSON_FILE
    );

    expect(contact.firstName).toBe('Emily');
    expect(contact.lastName).toBe('Stone');
    expect(contact.email).toBe('emily.stone@example.com');
  });

  test('ExcelReader reads a keyed row', async () => {
    const contact = await excelReader.get<SampleContact>(
      'TC_Data_Excel_001 - Sample contact record',
      EXCEL_FILE
    );

    expect(contact.firstName).toBe('Michael');
    expect(contact.lastName).toBe('Chen');
    expect(contact.email).toBe('michael.chen@example.com');
  });

});
