import Papa from "papaparse";
import type { DatasetRow } from "../parsers/types";
import { resolveExportColumns } from "./scope";
import type { ExportColumnScope } from "./types";

export interface CsvExportOptions {
  /** Column scope resolved from Step 9.1 (`"all"` vs `"visible"`). */
  columnScope: ExportColumnScope;
  /** All dataset columns in canonical order. */
  allColumns: readonly string[];
  /** Currently visible columns from schema state. */
  visibleColumns: readonly string[];
  /** Line ending for unparsed output (default: "\r\n" for RFC 4180 / Excel compatibility). */
  newline?: "\r\n" | "\n";
  /** Delimiter character (default: ","). */
  delimiter?: string;
}

const INTERNAL_METADATA_KEYS = new Set(["__rowId", "rowId", "sourceIndex"]);

const FORMULA_PREFIX_PATTERN = /^[=+\-@\t\r]/;
const LEADING_WS_FORMULA_PATTERN = /^[\s\t\r]+[=+\-@]/;
const PLAIN_NUMERIC_STRING_PATTERN =
  /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

/**
 * Neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR, or leading
 * whitespace followed by a formula character) while preserving plain numeric
 * strings such as "-42.5" or "+100".
 */
export function neutralizeCsvFormula(value: string): string {
  if (value.length === 0) return value;
  if (PLAIN_NUMERIC_STRING_PATTERN.test(value)) return value;
  if (
    FORMULA_PREFIX_PATTERN.test(value) ||
    LEADING_WS_FORMULA_PATTERN.test(value)
  ) {
    return `'${value}`;
  }
  return value;
}

function normalizeCsvCell(
  value: unknown,
  seen: WeakSet<object> = new WeakSet(),
): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return neutralizeCsvFormula(value);
  }

  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (value instanceof Date) {
    const ts = value.getTime();
    return Number.isNaN(ts) ? "" : value.toISOString();
  }

  if (Array.isArray(value)) {
    if (seen.has(value)) return "";
    seen.add(value);
    const sanitized = value.map((item) =>
      item === undefined ? null : sanitizeForCsvJson(item, seen),
    );
    seen.delete(value);
    return JSON.stringify(sanitized);
  }

  if (typeof value === "object") {
    if (seen.has(value)) return "";
    seen.add(value);
    const record = value as Record<string, unknown>;
    const obj: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      if (INTERNAL_METADATA_KEYS.has(key)) continue;
      const v = record[key];
      obj[key] = v === undefined ? null : sanitizeForCsvJson(v, seen);
    }
    seen.delete(value);
    return JSON.stringify(obj);
  }

  return String(value);
}

function sanitizeForCsvJson(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return null;
    seen.add(value);
    const next = value.map((item) => sanitizeForCsvJson(item, seen));
    seen.delete(value);
    return next;
  }
  if (typeof value === "object") {
    if (seen.has(value)) return null;
    seen.add(value);
    const record = value as Record<string, unknown>;
    const next: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      if (INTERNAL_METADATA_KEYS.has(key)) continue;
      next[key] = sanitizeForCsvJson(record[key], seen);
    }
    seen.delete(value);
    return next;
  }
  return String(value);
}

/**
 * Serializes filtered dataset rows to RFC-4180 CSV using Papa.unparse.
 * Preserves deterministic column ordering, headers, quoting, and embedded newlines.
 */
export function serializeRowsToCsv(
  rows: readonly DatasetRow[],
  options: CsvExportOptions,
): { content: string; columns: string[]; rowCount: number } {
  const columns = resolveExportColumns(
    options.columnScope,
    options.allColumns,
    options.visibleColumns,
  );

  const safeFields = columns.map((col) => neutralizeCsvFormula(col));

  const matrix = rows.map((row) =>
    columns.map((col) => normalizeCsvCell(row[col])),
  );

  const content = Papa.unparse(
    {
      fields: safeFields,
      data: matrix,
    },
    {
      quotes: false,
      quoteChar: '"',
      escapeChar: '"',
      delimiter: options.delimiter ?? ",",
      header: true,
      newline: options.newline ?? "\r\n",
      skipEmptyLines: false,
    },
  );

  return {
    content: content.endsWith(options.newline ?? "\r\n")
      ? content
      : `${content}${options.newline ?? "\r\n"}`,
    columns,
    rowCount: rows.length,
  };
}
