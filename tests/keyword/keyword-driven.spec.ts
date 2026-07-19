import { test } from '@playwright/test';
import KeywordEngine from '../../src/utils/KeywordEngine';
import { registerSalesforceKeywords } from '../../src/keywords/SalesforceKeywordLibrary';

test('keyword driven: basic salesforce flow', async ({ page }) => {
  const engine = new KeywordEngine(page);
  registerSalesforceKeywords(engine, page);

  const script = [
    'Login to salesforce',
    'Open App launcher',
    'Create Account | Auto-Account-From-KW | 1234567890',
    'Create Lead | Jane | KeywordLead | KeywordCo'
  ];

  await engine.run(script);
});
