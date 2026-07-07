import * as fs from 'fs/promises';
import * as path from 'path';
import { IDataLoader } from '../../interfaces/IDataLoader';
import { ILogger } from '../../interfaces/ILogger';
import { createLogger } from '../../utils/Logger';

/**
 * Loads JSON test-data files, keyed by an object key at the top level
 * (mirroring how YamlReader.get(key, filePath) works for YAML files).
 */
class JsonReader implements IDataLoader {
  private readonly cache = new Map<string, unknown>();

  constructor(private readonly logger: ILogger = createLogger('JsonReader')) {}

  async load<T>(filePath: string): Promise<T> {
    const absolutePath = path.resolve(filePath);

    if (this.cache.has(absolutePath)) {
      this.logger.debug(`Cache hit → ${absolutePath}`);
      return this.cache.get(absolutePath) as T;
    }

    this.logger.info(`Loading JSON → ${absolutePath}`);

    let raw: string;
    try {
      raw = await fs.readFile(absolutePath, 'utf8');
    } catch (err) {
      throw new Error(`Cannot read JSON file "${absolutePath}": ${String(err)}`);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw new Error(`Failed to parse JSON "${absolutePath}": ${String(err)}`);
    }

    this.cache.set(absolutePath, parsed);
    this.logger.info(`Cached → ${absolutePath}`);
    return parsed as T;
  }

  async get<T>(key: string, filePath: string): Promise<T> {
    const doc = await this.load<Record<string, unknown>>(filePath);

    if (!(key in doc)) {
      const available = Object.keys(doc).join(', ');
      throw new Error(`Key "${key}" not found in "${filePath}". Available keys: ${available}`);
    }

    return doc[key] as T;
  }

  clearCache(): void {
    const count = this.cache.size;
    this.cache.clear();
    this.logger.info(`Cache cleared (${count} file(s) evicted)`);
  }
}

/** Singleton — import and use directly in tests. */
export const jsonReader = new JsonReader();

/** Named export for custom instances (e.g. injecting a test logger). */
export { JsonReader };
