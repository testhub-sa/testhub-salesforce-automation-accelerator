/**
 * Shared, source-agnostic contract for test-data loaders (Excel, JSON, ...).
 * Async because some backing formats (Excel) require async I/O — implementations
 * that are naturally synchronous (e.g. JSON) just resolve immediately.
 *
 * `YamlReader` predates this contract and keeps its own synchronous API for
 * backward compatibility — it is not required to implement this interface.
 */
export interface IDataLoader {
  /** Loads an entire data file and returns it as T. Result is cached by path. */
  load<T>(filePath: string): Promise<T>;

  /** Loads the file and returns the record keyed by `key`. */
  get<T>(key: string, filePath: string): Promise<T>;

  /** Evicts all cached files so they are re-read on next access. */
  clearCache(): void;
}
