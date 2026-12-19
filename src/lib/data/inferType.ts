import type { CellValue, DatasetRow, ParsedDataset } from "../parsers/types";

export type InferredColumnType =
  "string" | "number" | "boolean" | "date" | "null" | "mixed";

export type PrimitiveValueType = Exclude<InferredColumnType, "null" | "mixed">;

export interface InferTypeOptions {
  /**
   * When true (default), strings matching the strict ISO date/date-time policy
   * are classified as "date". Set to false to treat them as "string".
   */
  detectDates?: boolean;
  /**
   * When true, numeric-looking strings without leading-zero IDs (e.g. "42", "3.14")
   * are classified as "number" for filtering/sorting without mutating source rows.
   * Defaults to false so CSV identifiers stay "string" unless opted in.
   */
  coerceNumericStrings?: boolean;
  /**
   * Minimum fraction of usable (non-null, non-empty) values that must share a
   * single type to avoid "mixed". Defaults to 1 (strict agreement).
   */
  consensusThreshold?: number;
}

export interface ColumnTypeReport {
  column: string;
  type: InferredColumnType;
  /** Number of non-null, non-empty values evaluated. */
  usableCount: number;
  /** Number of null, undefined, or whitespace-only values skipped. */
  nullOrEmptyCount: number;
  /** Per-type counts among usable values (excludes null/mixed). */
  counts: Record<PrimitiveValueType, number>;
  /** True when values are numeric strings that would lose leading zeros if cast. */
  hasLeadingZeroStrings: boolean;
}

const ISO_DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})$/;
const LEADING_ZERO_INT_RE = /^[+-]?0\d+$/;
const NUMERIC_STRING_RE = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;

function isValidCalendarDate(
  year: number,
  month: number,
  day: number,
): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Deliberate date policy:
 * - Accepts ISO calendar dates (YYYY-MM-DD) with real calendar validation.
 * - Accepts ISO timestamps with explicit Z or ±HH:mm offset.
 * - Rejects ambiguous slash formats (e.g., 01/02/2025) and arbitrary Date.parse strings.
 */
export function isStrictIsoDateString(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  const dateOnly = ISO_DATE_ONLY_RE.exec(trimmed);
  if (dateOnly) {
    return isValidCalendarDate(
      Number(dateOnly[1]),
      Number(dateOnly[2]),
      Number(dateOnly[3]),
    );
  }

  const dateTime = ISO_DATETIME_RE.exec(trimmed);
  if (!dateTime) return false;

  const year = Number(dateTime[1]);
  const month = Number(dateTime[2]);
  const day = Number(dateTime[3]);
  const hour = Number(dateTime[4]);
  const minute = Number(dateTime[5]);
  const second = dateTime[6] ? Number(dateTime[6]) : 0;

  if (
    !isValidCalendarDate(year, month, day) ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return false;
  }

  const offset = dateTime[8];
  if (offset !== "Z") {
    const sign = offset[0];
    const offHour = Number(offset.slice(1, 3));
    const offMin = Number(offset.slice(4, 6));
    if ((sign !== "+" && sign !== "-") || offHour > 23 || offMin > 59) {
      return false;
    }
  }

  return true;
}

function isUsableValue(value: CellValue | undefined): value is CellValue {
  if (value === null || value === undefined) return false;
  if (typeof value === "string" && value.trim() === "") return false;
  return true;
}

/**
 * Classifies a single non-null, non-empty cell value.
 * Handles null first because typeof null === "object".
 */
export function inferValueType(
  value: CellValue | undefined,
  options: InferTypeOptions = {},
): InferredColumnType {
  if (value === null || value === undefined) return "null";

  const { detectDates = true, coerceNumericStrings = false } = options;

  if (typeof value === "boolean") return "boolean";

  if (typeof value === "number") {
    return Number.isFinite(value) ? "number" : "null";
  }

  // value is string
  if (value.trim() === "") return "null";

  if (detectDates && isStrictIsoDateString(value)) {
    return "date";
  }

  if (coerceNumericStrings) {
    const trimmed = value.trim();
    if (
      !LEADING_ZERO_INT_RE.test(trimmed) &&
      NUMERIC_STRING_RE.test(trimmed) &&
      Number.isFinite(Number(trimmed))
    ) {
      return "number";
    }
  }

  return "string";
}

/**
 * Infers the dominant type for a column across rows without mutating source data.
 */
export function inferColumnType(
  rows: readonly DatasetRow[],
  column: string,
  options: InferTypeOptions = {},
): ColumnTypeReport {
  const { consensusThreshold = 1 } = options;

  const counts: Record<PrimitiveValueType, number> = {
    string: 0,
    number: 0,
    boolean: 0,
    date: 0,
  };

  let usableCount = 0;
  let nullOrEmptyCount = 0;
  let hasLeadingZeroStrings = false;

  for (const row of rows) {
    const rawValue = Object.prototype.hasOwnProperty.call(row, column)
      ? row[column]
      : null;

    if (!isUsableValue(rawValue)) {
      nullOrEmptyCount += 1;
      continue;
    }

    if (
      typeof rawValue === "string" &&
      LEADING_ZERO_INT_RE.test(rawValue.trim())
    ) {
      hasLeadingZeroStrings = true;
    }

    const valueType = inferValueType(rawValue, options);
    if (valueType === "null") {
      nullOrEmptyCount += 1;
      continue;
    }

    usableCount += 1;
    if (valueType !== "mixed") {
      counts[valueType] += 1;
    }
  }

  if (usableCount === 0) {
    return {
      column,
      type: "null",
      usableCount: 0,
      nullOrEmptyCount,
      counts,
      hasLeadingZeroStrings,
    };
  }

  const entries = Object.entries(counts) as [PrimitiveValueType, number][];
  entries.sort((a, b) => b[1] - a[1]);
  const [topType, topCount] = entries[0];

  const agreedTypes = entries.filter(([, count]) => count > 0);
  const isUniform = agreedTypes.length === 1;
  const meetsThreshold = topCount / usableCount >= consensusThreshold;

  const type: InferredColumnType =
    isUniform || meetsThreshold ? topType : "mixed";

  return {
    column,
    type,
    usableCount,
    nullOrEmptyCount,
    counts,
    hasLeadingZeroStrings,
  };
}

/**
 * Infers column types for an entire ParsedDataset.
 * Applies stricter numeric-string opt-out on CSV/TSV by default to protect IDs.
 */
export function inferDatasetTypes(
  dataset: Pick<ParsedDataset, "format" | "columns" | "rows">,
  options: InferTypeOptions = {},
): Record<string, ColumnTypeReport> {
  const effectiveOptions: InferTypeOptions = {
    detectDates: true,
    coerceNumericStrings: dataset.format === "json",
    consensusThreshold: 1,
    ...options,
  };

  const reports: Record<string, ColumnTypeReport> = {};
  for (const column of dataset.columns) {
    reports[column] = inferColumnType(dataset.rows, column, effectiveOptions);
  }
  return reports;
}
