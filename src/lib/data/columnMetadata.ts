import type { CellValue, DatasetRow, ParsedDataset } from "../parsers/types";
import {
  inferValueType,
  type ColumnTypeReport,
  type InferredColumnType,
  type InferTypeOptions,
  type PrimitiveValueType,
} from "./inferType";

export interface ColumnMetadataOptions extends InferTypeOptions {
  /** Maximum number of sample non-missing values to keep per column (default: 5). */
  sampleLimit?: number;
}

export interface ColumnMetadata {
  column: string;
  /** Total rows evaluated for this column. */
  totalRows: number;
  /** Count of null, undefined, or blank/whitespace-only values. */
  missingCount: number;
  /** Count of non-missing values (includes 0 and false). */
  nonMissingCount: number;
  /** Count of distinct non-missing values. */
  distinctCount: number;
  /** Inferred column type from Step 3.2. */
  inferredType: InferredColumnType;
  /** Optional sample non-missing values in first-seen order. */
  sampleValues: CellValue[];
  /** Detailed type-inference counters for inspection/diagnostics. */
  typeReport: ColumnTypeReport;
}

const hasOwn = Object.prototype.hasOwnProperty;
const LEADING_ZERO_INT_RE = /^[+-]?0\d+$/;

export function isMissingValue(value: CellValue | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  return false;
}

function toDistinctKey(value: CellValue): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "bool:true" : "bool:false";
  if (typeof value === "number")
    return `num:${Object.is(value, -0) ? 0 : value}`;
  if (typeof value === "string") return `str:${value}`;
  try {
    return `obj:${JSON.stringify(value)}`;
  } catch {
    return `obj:${String(value)}`;
  }
}

/**
 * Computes metadata and type inference for a single column in one pass without mutating source rows.
 */
export function calculateColumnMetadata(
  rows: readonly DatasetRow[],
  column: string,
  options: ColumnMetadataOptions = {},
): ColumnMetadata {
  const { sampleLimit = 5, consensusThreshold = 1, ...inferOptions } = options;

  const counts: Record<PrimitiveValueType, number> = {
    string: 0,
    number: 0,
    boolean: 0,
    date: 0,
  };

  let usableCount = 0;
  let nullOrEmptyCount = 0;
  let hasLeadingZeroStrings = false;
  let missingCount = 0;
  let nonMissingCount = 0;
  const distinctKeys = new Set<string>();
  const sampleValues: CellValue[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rawValue: CellValue | undefined = hasOwn.call(row, column)
      ? row[column]
      : null;

    if (rawValue === null || rawValue === undefined) {
      missingCount += 1;
      nullOrEmptyCount += 1;
      continue;
    }

    let trimmed: string | null = null;
    if (typeof rawValue === "string") {
      trimmed = rawValue.trim();
      if (trimmed.length === 0) {
        missingCount += 1;
        nullOrEmptyCount += 1;
        continue;
      }
      if (!hasLeadingZeroStrings && LEADING_ZERO_INT_RE.test(trimmed)) {
        hasLeadingZeroStrings = true;
      }
    }

    const value = rawValue as CellValue;
    nonMissingCount += 1;

    const valueType = inferValueType(
      trimmed !== null ? trimmed : value,
      inferOptions,
    );
    if (valueType === "null") {
      nullOrEmptyCount += 1;
    } else {
      usableCount += 1;
      if (valueType !== "mixed") {
        counts[valueType] += 1;
      }
    }

    distinctKeys.add(toDistinctKey(value));

    if (sampleLimit > 0 && sampleValues.length < sampleLimit) {
      sampleValues.push(value);
    }
  }

  let inferredType: InferredColumnType = "null";
  if (usableCount > 0) {
    const entries = Object.entries(counts) as [PrimitiveValueType, number][];
    entries.sort((a, b) => b[1] - a[1]);
    const [topType, topCount] = entries[0];
    const nonZeroTypes = entries.filter(([, count]) => count > 0).length;
    const meetsThreshold = topCount / usableCount >= consensusThreshold;
    inferredType = nonZeroTypes === 1 || meetsThreshold ? topType : "mixed";
  }

  const typeReport: ColumnTypeReport = {
    column,
    type: inferredType,
    usableCount,
    nullOrEmptyCount,
    counts,
    hasLeadingZeroStrings,
  };

  return {
    column,
    totalRows: rows.length,
    missingCount,
    nonMissingCount,
    distinctCount: distinctKeys.size,
    inferredType,
    sampleValues,
    typeReport,
  };
}

/**
 * Computes metadata for every column in a ParsedDataset.
 */
export function calculateDatasetMetadata(
  dataset: Pick<ParsedDataset, "format" | "columns" | "rows">,
  options: ColumnMetadataOptions = {},
): Record<string, ColumnMetadata> {
  const effectiveOptions: ColumnMetadataOptions = {
    detectDates: true,
    coerceNumericStrings: dataset.format === "json",
    consensusThreshold: 1,
    sampleLimit: 5,
    ...options,
  };

  const metadata: Record<string, ColumnMetadata> = {};
  for (const column of dataset.columns) {
    metadata[column] = calculateColumnMetadata(
      dataset.rows,
      column,
      effectiveOptions,
    );
  }
  return metadata;
}
