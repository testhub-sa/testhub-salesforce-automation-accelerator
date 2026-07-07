import { Workbook, Cell, Row } from 'exceljs';
import * as path from 'path';
import { IDataLoader } from '../../interfaces/IDataLoader';
import { ILogger } from '../../interfaces/ILogger';
import { createLogger } from '../../utils/Logger';

type ExcelRow = Record<string, string>;

const DEFAULT_KEY_COLUMN = 'key';

/**
 * Loads Excel test-data workbooks. Expects the first worksheet to have a
 * header row (row 1); every subsequent row becomes a header → value record.
 * `get(key, filePath)` looks the row up by its `key` column (configurable),
 * mirroring how YamlReader.get(key, filePath) keys YAML entries by test title.
 */
class ExcelReader implements IDataLoader {
  private readonly cache = new Map<string, ExcelRow[]>();

  constructor(private readonly logger: ILogger = createLogger('ExcelReader')) {}

  async load<T>(filePath: string): Promise<T> {
    const absolutePath = path.resolve(filePath);

    if (this.cache.has(absolutePath)) {
      this.logger.debug(`Cache hit → ${absolutePath}`);
      return this.cache.get(absolutePath) as unknown as T;
    }

    this.logger.info(`Loading Excel → ${absolutePath}`);

    const workbook = new Workbook();
    try {
      await workbook.xlsx.readFile(absolutePath);
    } catch (err) {
      throw new Error(`Cannot read Excel file "${absolutePath}": ${String(err)}`);
    }

    const sheet = workbook.worksheets[0];
    if (!sheet) {
      throw new Error(`Excel file "${absolutePath}" has no worksheets`);
    }

    const headers: string[] = [];
    sheet.getRow(1).eachCell({ includeEmpty: false }, (cell: Cell, colNumber: number) => {
      headers[colNumber] = String(cell.value ?? '').trim();
    });

    const rows: ExcelRow[] = [];
    sheet.eachRow((row: Row, rowNumber: number) => {
      if (rowNumber === 1) return; // header row

      const record: ExcelRow = {};
      row.eachCell({ includeEmpty: true }, (cell: Cell, colNumber: number) => {
        const header = headers[colNumber];
        if (!header) return;
        record[header] = cell.value === null || cell.value === undefined ? '' : String(cell.value).trim();
      });
      rows.push(record);
    });

    this.cache.set(absolutePath, rows);
    this.logger.info(`Cached → ${absolutePath} (${rows.length} row(s))`);
    return rows as unknown as T;
  }

  async get<T>(key: string, filePath: string, keyColumn: string = DEFAULT_KEY_COLUMN): Promise<T> {
    const rows = await this.load<ExcelRow[]>(filePath);
    const match = rows.find(row => row[keyColumn] === key);

    if (!match) {
      const available = rows.map(row => row[keyColumn]).join(', ');
      throw new Error(
        `Key "${key}" not found in "${filePath}" (column "${keyColumn}"). Available: ${available}`
      );
    }

    return match as unknown as T;
  }

  clearCache(): void {
    const count = this.cache.size;
    this.cache.clear();
    this.logger.info(`Cache cleared (${count} file(s) evicted)`);
  }
}

/** Singleton — import and use directly in tests. */
export const excelReader = new ExcelReader();

/** Named export for custom instances (e.g. injecting a test logger). */
export { ExcelReader };
