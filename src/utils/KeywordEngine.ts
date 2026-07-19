import { Page } from '@playwright/test';
import { ElementUtil } from './ElementUtil';

export type KeywordHandler = (args?: string[]) => Promise<void>;

export class KeywordEngine {
  private handlers = new Map<string, KeywordHandler>();
  private page: Page;
  private elementUtil: ElementUtil;

  constructor(page: Page) {
    this.page = page;
    this.elementUtil = new ElementUtil(page);
  }

  register(keyword: string, handler: KeywordHandler) {
    this.handlers.set(keyword.toLowerCase(), handler);
  }

  async runLine(line: string) {
    const parts = line.split('|').map(p => p.trim());
    const key = parts[0].toLowerCase();
    const args = parts.slice(1);
    const handler = this.handlers.get(key);
    if (!handler) throw new Error(`No handler registered for keyword: ${parts[0]}`);
    await handler(args.length ? args : undefined);
  }

  async run(lines: string[]) {
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      await this.runLine(line);
    }
  }

  getElementUtil() { return this.elementUtil; }
}

export default KeywordEngine;
