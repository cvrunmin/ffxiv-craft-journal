/**
 * Raised when a sheet export cannot be read or does not match the expected
 * layout. Messages are prefixed with the source so that a failing ETL run
 * points at the offending file.
 */
export class SheetError extends Error {
  readonly source: string;

  constructor(source: string, message: string) {
    super(`${source}: ${message}`);
    this.name = "SheetError";
    this.source = source;
  }
}
