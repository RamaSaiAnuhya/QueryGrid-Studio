import Papa, { type ParseError as PapaParseError } from "papaparse";
import {
  createParseError,
  type CellValue,
  type DatasetRow,
  type ParsedDataset,
  type ParseResult,
  type SupportedFormat,
} from "./types";

export interface ParseCsvOptions {
  sourceName?: string;
  /** Override format metadata when parsing TSV with the same engine. */
  format?: Extract<SupportedFormat, "csv" | "tsv">;
  /** Explicit delimiter (e.g., "," or "\t"). Omit to auto-detect (or default to "\t" for TSV). */
  delimiter?: "," | "\t" | ";";
  /** Treat the first row as column headers (default: true). */
  hasHeader?: boolean;
  /** Attempt lightweight primitive coercion for numbers/booleans/empty strings (default: true). */
  inferTypes?: boolean;
}

function makeUniqueColumnName(
  baseLabel: string,
  usedHeaders: Set<string>,
  counterByBase: Map<string, number>,
): string {
  const cleanBase = baseLabel.trim() || "column";
  const nextCount = (counterByBase.get(cleanBase) ?? 0) + 1;
  counterByBase.set(cleanBase, nextCount);

  if (nextCount === 1 && !usedHeaders.has(cleanBase)) {
    usedHeaders.add(cleanBase);
    return cleanBase;
  }

  let suffix = Math.max(nextCount, 2);
  let candidate = `${cleanBase} (${suffix})`;
  while (usedHeaders.has(candidate)) {
    suffix += 1;
    candidate = `${cleanBase} (${suffix})`;
  }

  usedHeaders.add(candidate);
  return candidate;
}

function deduplicateHeaders(
  rawHeaders: string[],
  warnings: string[],
  usedHeaders: Set<string>,
  counterByBase: Map<string, number>,
): string[] {
  const uniqueHeaders: string[] = [];

  rawHeaders.forEach((raw, index) => {
    const baseLabel = raw.trim() || `column_${index + 1}`;
    const uniqueLabel = makeUniqueColumnName(
      baseLabel,
      usedHeaders,
      counterByBase,
    );
    uniqueHeaders.push(uniqueLabel);

    if (uniqueLabel !== baseLabel) {
      warnings.push(
        `Duplicate header "${baseLabel}" at column ${index + 1} renamed to "${uniqueLabel}" to preserve unique column keys.`,
      );
    }
  });

  return uniqueHeaders;
}

function hasLeadingZeroIdentifier(trimmed: string): boolean {
  // Preserve values like "001234", "-005", "+010" as strings; allow "0", "0.5", "-0.25".
  return /^[+-]?0\d+/.test(trimmed);
}

function coerceCellValue(value: string, inferTypes: boolean): CellValue {
  const trimmed = value.trim();
  if (value === "" || trimmed === "") {
    return null;
  }

  if (!inferTypes) {
    return value;
  }

  const lower = trimmed.toLowerCase();
  if (lower === "true") return true;
  if (lower === "false") return false;
  if (lower === "null" || lower === "na" || lower === "n/a") return null;

  if (
    !hasLeadingZeroIdentifier(trimmed) &&
    /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(trimmed)
  ) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) {
      return num;
    }
  }

  return value;
}

function formatPapaErrors(errors: PapaParseError[]): string {
  if (errors.length === 0) return "Unknown CSV parsing error.";
  const first = errors[0];
  const rowInfo = first.row !== undefined ? ` (row ${first.row + 1})` : "";
  return `${first.message}${rowInfo}`;
}

/**
 * Parses CSV or TSV text using Papa Parse without manual string splitting.
 * - Strips leading UTF-8 BOM if present
 * - Rejects empty/whitespace-only input
 * - Handles quoted values, escaped quotes (""), and embedded newlines
 * - Skips blank/whitespace-only lines
 * - Deduplicates repeated headers and preserves overflow columns instead of dropping data
 * - Preserves numeric strings with leading zeros (e.g., postal/employee IDs)
 */
export function parseCsv(
  rawText: string,
  options: ParseCsvOptions = {},
): ParseResult<ParsedDataset> {
  const {
    sourceName = "pasted.csv",
    format = "csv",
    delimiter,
    hasHeader = true,
    inferTypes = true,
  } = options;

  const normalizedText = rawText.replace(/^\uFEFF/, "");

  if (normalizedText.trim().length === 0) {
    return createParseError(
      "EMPTY_INPUT",
      `${format.toUpperCase()} input is empty or contains only whitespace.`,
      { line: 1 },
    );
  }

  const effectiveDelimiter = delimiter ?? (format === "tsv" ? "\t" : undefined);

  const parsed = Papa.parse<string[]>(normalizedText, {
    header: false, // Parse as raw arrays first so duplicate headers & ragged rows can be inspected
    delimiter: effectiveDelimiter,
    skipEmptyLines: "greedy",
    quoteChar: '"',
    escapeChar: '"',
  });

  const warnings: string[] = [];

  // Separate fatal syntax/quote errors from field-count mismatch warnings
  const fatalErrors = parsed.errors.filter(
    (err) => err.code !== "TooFewFields" && err.code !== "TooManyFields",
  );

  if (fatalErrors.length > 0) {
    const first = fatalErrors[0];
    return createParseError(
      "MALFORMED_SYNTAX",
      `Invalid ${format.toUpperCase()}: ${formatPapaErrors(fatalErrors)}`,
      { line: first.row !== undefined ? first.row + 1 : undefined },
    );
  }

  const rawRows = parsed.data.filter((row) =>
    row.some((cell) => cell.trim().length > 0),
  );

  if (rawRows.length === 0) {
    return createParseError(
      "EMPTY_INPUT",
      `${format.toUpperCase()} contains no non-empty rows.`,
      { line: 1 },
    );
  }

  const usedHeaders = new Set<string>();
  const counterByBase = new Map<string, number>();

  let columns: string[];
  let dataRows: string[][];

  if (hasHeader) {
    const [headerRow, ...rest] = rawRows;
    columns = deduplicateHeaders(
      headerRow,
      warnings,
      usedHeaders,
      counterByBase,
    );
    dataRows = rest;
  } else {
    const maxCols = rawRows.reduce((max, r) => Math.max(max, r.length), 0);
    columns = Array.from({ length: maxCols }, (_, i) =>
      makeUniqueColumnName(`column_${i + 1}`, usedHeaders, counterByBase),
    );
    dataRows = rawRows;
  }

  const rows: DatasetRow[] = [];
  let overflowCounter = 0;

  dataRows.forEach((cells, rowIdx) => {
    const sourceLine = hasHeader ? rowIdx + 2 : rowIdx + 1;

    if (cells.length > columns.length) {
      const extraCount = cells.length - columns.length;
      const addedColumns: string[] = [];

      for (let i = 0; i < extraCount; i++) {
        overflowCounter += 1;
        const extraCol = makeUniqueColumnName(
          `extra_${overflowCounter}`,
          usedHeaders,
          counterByBase,
        );
        columns.push(extraCol);
        addedColumns.push(extraCol);
      }

      // Backfill earlier rows so every row shares the expanded column schema
      for (const existingRow of rows) {
        for (const extraCol of addedColumns) {
          existingRow[extraCol] = null;
        }
      }

      warnings.push(
        `Row ${sourceLine} had ${extraCount} extra field(s); preserved under ${addedColumns.join(", ")}.`,
      );
    } else if (cells.length < columns.length) {
      warnings.push(
        `Row ${sourceLine} has ${columns.length - cells.length} fewer field(s) than columns; missing values set to null.`,
      );
    }

    const record: DatasetRow = {};
    for (let colIdx = 0; colIdx < columns.length; colIdx++) {
      const colName = columns[colIdx];
      const rawCell = cells[colIdx] ?? "";
      record[colName] = coerceCellValue(rawCell, inferTypes);
    }
    rows.push(record);
  });

  return {
    success: true,
    data: {
      sourceName,
      format,
      columns,
      rows,
      rowCount: rows.length,
      warnings,
    },
  };
}
