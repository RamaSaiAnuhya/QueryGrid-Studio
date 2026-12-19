export type SupportedFormat = "csv" | "json" | "tsv";

export type ParseErrorCode =
  | "EMPTY_INPUT"
  | "UNSUPPORTED_FORMAT"
  | "FILE_TOO_LARGE"
  | "FILE_READ_ERROR"
  | "MALFORMED_SYNTAX"
  | "INVALID_SCHEMA"
  | "COLUMN_MISMATCH";

export interface ParseError {
  code: ParseErrorCode;
  message: string;
  /** 1-based line or row number in the source input, when known. */
  line?: number;
  /** 1-based column index or field name, when known. */
  column?: string | number;
}

export type ParseResult<T> =
  { success: true; data: T } | { success: false; error: ParseError };

export type CellValue = string | number | boolean | null;

export type DatasetRow = Record<string, CellValue>;

export interface ParsedDataset {
  sourceName: string;
  format: SupportedFormat;
  columns: string[];
  rows: DatasetRow[];
  /** Total rows before any UI preview slicing. */
  rowCount: number;
  /** Non-fatal warnings encountered during parsing (e.g., ragged rows). */
  warnings: string[];
  rawRecords?: Record<string, unknown>[];
}

export function isParseSuccess<T>(
  result: ParseResult<T>,
): result is { success: true; data: T } {
  return result.success;
}

export function createParseError(
  code: ParseErrorCode,
  message: string,
  meta?: Pick<ParseError, "line" | "column">,
): ParseResult<never> {
  return {
    success: false,
    error: {
      code,
      message,
      ...meta,
    },
  };
}

export type ImportPhase = "idle" | "reading" | "parsing" | "success" | "error";

export interface ImportStatusSummary {
  phase: ImportPhase;
  sourceName?: string;
  rowCount?: number;
  columnCount?: number;
  warningCount?: number;
  error?: ParseError;
}
