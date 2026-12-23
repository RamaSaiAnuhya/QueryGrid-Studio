import type { CellValue, DatasetRow } from "../../lib/parsers/types";

export interface CategoricalColumnMetadataLike {
  inferredType?: string;
}

export interface CategoryBucket {
  value: string;
  count: number;
  /** Percentage of non-missing evaluated rows in this column (0–100). */
  percentageOfNonMissing: number;
  /** Percentage of total rows in the filtered set (0–100). */
  percentageOfTotal: number;
}

export interface CategoricalColumnSummary {
  columnId: string;
  inferredKind: "string" | "boolean";
  totalRows: number;
  nonMissingCount: number;
  missingCount: number;
  distinctCount: number;
  mostCommonValue: string | null;
  topValues: CategoryBucket[];
  allValues: CategoryBucket[];
}

export interface ComputeCategoricalStatsOptions {
  metadataByColumn?: Record<string, CategoricalColumnMetadataLike | undefined>;
  /** Number of top values included in `topValues` (default: `5`). */
  topN?: number;
  /** Normalize boolean values and `"true"`/`"false"` strings consistently (default: `true`). */
  normalizeBooleans?: boolean;
}

function isMissingCell(value: CellValue | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  return false;
}

function normalizeBooleanString(raw: string): "true" | "false" | null {
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true" || normalized === "false") {
    return normalized;
  }
  return null;
}

function toCategoryLabel(
  value: CellValue | undefined,
  kind: "string" | "boolean",
  normalizeBooleans: boolean,
): string {
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  const str = String(value ?? "").trim();
  if (kind === "boolean" && normalizeBooleans) {
    const boolLabel = normalizeBooleanString(str);
    if (boolLabel) return boolLabel;
  }
  return str;
}

export function isCategoricalColumn(
  columnId: string,
  rows: readonly DatasetRow[],
  metadataByColumn?: Record<string, CategoricalColumnMetadataLike | undefined>,
): "string" | "boolean" | null {
  const inferred = metadataByColumn?.[columnId]?.inferredType;
  if (inferred === "boolean") return "boolean";
  if (inferred === "string") return "string";
  if (inferred === "number" || inferred === "date") return null;

  let sawBoolean = false;
  let sawString = false;

  for (const row of rows) {
    const val = row[columnId];
    if (isMissingCell(val)) continue;
    if (typeof val === "boolean") {
      sawBoolean = true;
    } else if (typeof val === "number") {
      return null;
    } else {
      sawString = true;
    }
  }

  if (sawBoolean && !sawString) return "boolean";
  if (sawString) return "string";
  return null;
}

export function getCategoricalColumns(
  columns: readonly string[],
  rows: readonly DatasetRow[],
  metadataByColumn?: Record<string, CategoricalColumnMetadataLike | undefined>,
): Array<{ columnId: string; kind: "string" | "boolean" }> {
  const result: Array<{ columnId: string; kind: "string" | "boolean" }> = [];
  for (const columnId of columns) {
    const kind = isCategoricalColumn(columnId, rows, metadataByColumn);
    if (kind) {
      result.push({ columnId, kind });
    }
  }
  return result;
}

export function calculateCategoricalSummary(
  rows: readonly DatasetRow[],
  columnId: string,
  options: ComputeCategoricalStatsOptions = {},
): CategoricalColumnSummary {
  const topN = Math.max(1, options.topN ?? 5);
  const normalizeBooleans = options.normalizeBooleans ?? true;
  const inferredKind =
    isCategoricalColumn(columnId, rows, options.metadataByColumn) ?? "string";

  const counts = new Map<string, number>();
  let missingCount = 0;

  for (const row of rows) {
    const raw = row[columnId];
    if (isMissingCell(raw)) {
      missingCount += 1;
      continue;
    }

    const label = toCategoryLabel(raw, inferredKind, normalizeBooleans);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  const totalRows = rows.length;
  const nonMissingCount = totalRows - missingCount;

  const allValues: CategoryBucket[] = Array.from(counts.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    })
    .map(([value, count]) => ({
      value,
      count,
      percentageOfNonMissing:
        nonMissingCount > 0 ? (count / nonMissingCount) * 100 : 0,
      percentageOfTotal: totalRows > 0 ? (count / totalRows) * 100 : 0,
    }));

  return {
    columnId,
    inferredKind,
    totalRows,
    nonMissingCount,
    missingCount,
    distinctCount: allValues.length,
    mostCommonValue: allValues[0]?.value ?? null,
    topValues: allValues.slice(0, topN),
    allValues,
  };
}
