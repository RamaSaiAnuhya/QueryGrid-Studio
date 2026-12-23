import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type { CellValue, DatasetRow } from "../../lib/parsers/types";

export interface NumericColumnStats {
  columnId: string;
  /** Number of finite numeric values included in the calculations. */
  count: number;
  /** Number of null, undefined, or blank-string cells. */
  missingCount: number;
  /** Number of non-null values that could not be parsed as finite numbers. */
  nonFiniteCount: number;
  min: number | null;
  max: number | null;
  mean: number | null;
  median: number | null;
  sum: number | null;
}

export interface ComputeNumericStatsOptions {
  /** Whether to parse finite numeric strings (default: `true`). */
  parseNumericStrings?: boolean;
  /** Restrict to specific columns; if omitted, infers from `metadataByColumn` or values. */
  columns?: readonly string[];
  metadataByColumn?: Record<string, ColumnMetadata>;
}

function isMissingCell(value: CellValue | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  return false;
}

function parseFiniteCellNumber(
  value: CellValue | undefined,
  parseNumericStrings: boolean,
):
  | { ok: true; value: number }
  | { ok: false; reason: "missing" | "non_finite" } {
  if (isMissingCell(value)) {
    return { ok: false, reason: "missing" };
  }

  if (typeof value === "number") {
    return Number.isFinite(value)
      ? { ok: true, value }
      : { ok: false, reason: "non_finite" };
  }

  if (typeof value === "string") {
    if (!parseNumericStrings) {
      return { ok: false, reason: "non_finite" };
    }
    const parsed = Number(value.trim());
    return Number.isFinite(parsed)
      ? { ok: true, value: parsed }
      : { ok: false, reason: "non_finite" };
  }

  return { ok: false, reason: "non_finite" };
}

function computeMedian(values: readonly number[]): number | null {
  const len = values.length;
  if (len === 0) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(len / 2);

  if (len % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function isNumericColumn(
  columnId: string,
  rows: readonly DatasetRow[],
  options: ComputeNumericStatsOptions,
): boolean {
  const inferred = options.metadataByColumn?.[columnId]?.inferredType;
  if (inferred === "number") return true;
  if (inferred === "boolean" || inferred === "date") return false;

  const parseStrings = options.parseNumericStrings ?? true;
  let sawNumber = false;

  for (const row of rows) {
    const parsed = parseFiniteCellNumber(row[columnId], parseStrings);
    if (parsed.ok) {
      sawNumber = true;
    } else if (parsed.reason === "non_finite" && inferred !== "mixed") {
      return false;
    }
  }

  return sawNumber;
}

export function calculateNumericColumnStats(
  rows: readonly DatasetRow[],
  columnId: string,
  options: ComputeNumericStatsOptions = {},
): NumericColumnStats {
  const parseStrings = options.parseNumericStrings ?? true;
  const validValues: number[] = [];
  let missingCount = 0;
  let nonFiniteCount = 0;
  let sum = 0;
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (const row of rows) {
    const result = parseFiniteCellNumber(row[columnId], parseStrings);
    if (!result.ok) {
      if (result.reason === "missing") {
        missingCount += 1;
      } else {
        nonFiniteCount += 1;
      }
      continue;
    }

    const num = result.value;
    validValues.push(num);
    sum += num;
    if (num < min) min = num;
    if (num > max) max = num;
  }

  const count = validValues.length;
  if (count === 0) {
    return {
      columnId,
      count: 0,
      missingCount,
      nonFiniteCount,
      min: null,
      max: null,
      mean: null,
      median: null,
      sum: null,
    };
  }

  return {
    columnId,
    count,
    missingCount,
    nonFiniteCount,
    min: Number.isFinite(min) ? min : null,
    max: Number.isFinite(max) ? max : null,
    mean: sum / count,
    median: computeMedian(validValues),
    sum: Number.isFinite(sum) ? sum : null,
  };
}

export function calculateDatasetNumericStats(
  rows: readonly DatasetRow[],
  columns: readonly string[],
  options: ComputeNumericStatsOptions = {},
): NumericColumnStats[] {
  const candidateColumns = options.columns ?? columns;
  const numericColumns = candidateColumns.filter((col) =>
    isNumericColumn(col, rows, options),
  );

  return numericColumns.map((columnId) =>
    calculateNumericColumnStats(rows, columnId, options),
  );
}
