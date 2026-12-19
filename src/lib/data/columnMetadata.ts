import type { CellValue, DatasetRow, ParsedDataset } from "../parsers/types";
import {
  inferColumnType,
  type ColumnTypeReport,
  type InferredColumnType,
  type InferTypeOptions,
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

export function isMissingValue(value: CellValue | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  return false;
}

function toDistinctKey(value: CellValue): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return `bool:${String(value)}`;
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
 * Computes metadata for a single column without mutating source rows.
 */
export function calculateColumnMetadata(
  rows: readonly DatasetRow[],
  column: string,
  options: ColumnMetadataOptions = {},
): ColumnMetadata {
  const { sampleLimit = 5, ...inferOptions } = options;

  const typeReport = inferColumnType(rows, column, inferOptions);

  let missingCount = 0;
  let nonMissingCount = 0;
  const distinctKeys = new Set<string>();
  const sampleValues: CellValue[] = [];

  for (const row of rows) {
    const rawValue: CellValue | undefined =
      Object.prototype.hasOwnProperty.call(row, column) ? row[column] : null;

    if (isMissingValue(rawValue)) {
      missingCount += 1;
      continue;
    }

    const value = rawValue as CellValue;
    nonMissingCount += 1;

    const key = toDistinctKey(value);
    if (!distinctKeys.has(key)) {
      distinctKeys.add(key);
    }

    if (sampleLimit > 0 && sampleValues.length < sampleLimit) {
      sampleValues.push(value);
    }
  }

  return {
    column,
    totalRows: rows.length,
    missingCount,
    nonMissingCount,
    distinctCount: distinctKeys.size,
    inferredType: typeReport.type,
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
