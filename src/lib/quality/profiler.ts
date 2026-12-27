import { isStrictIsoDateString } from "../data/inferType";
import type { DatasetRow } from "../parsers/types";
import { detectDuplicateRows } from "./duplicates";
import type {
  ColumnQualitySummary,
  DataQualityReport,
  DateValidationPolicy,
  QualityCheckOptions,
  QualityFinding,
  QualitySeverity,
  RowWithId,
} from "./types";

const ISO_DATE_RE =
  /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

const DATE_LIKE_COL_RE = /(date|time|timestamp|created|updated|dob|born)/i;

function isMissingValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  return false;
}

function inferValueType(value: unknown): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (Array.isArray(value)) return "array";
  if (value instanceof Date) return "date";
  if (typeof value === "string" && isStrictIsoDateString(value)) return "date";
  return typeof value;
}

function isValidDateByPolicy(
  value: unknown,
  policy: DateValidationPolicy,
): boolean {
  if (policy === "off") return true;
  if (value instanceof Date) return !Number.isNaN(value.getTime());
  if (typeof value !== "string") return false;

  const trimmed = value.trim();
  if (!trimmed) return true;

  if (policy === "strict_iso") {
    if (!ISO_DATE_RE.test(trimmed)) return false;

    // Validate the calendar date explicitly. Date.parse may normalize dates
    // such as February 30 instead of rejecting them.
    const year = Number(trimmed.slice(0, 4));
    const month = Number(trimmed.slice(5, 7));
    const day = Number(trimmed.slice(8, 10));
    if (month < 1 || month > 12) return false;

    const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysByMonth = [
      31,
      isLeapYear ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31,
    ];
    const daysInMonth = daysByMonth[month - 1] ?? 0;
    if (day < 1 || day > daysInMonth) return false;

    const parsed = Date.parse(trimmed);
    return !Number.isNaN(parsed);
  }

  // lenient_parse: reject bare numbers so numeric IDs/amounts aren't misread as dates
  if (/^[+-]?\d+(\.\d+)?$/.test(trimmed)) return false;
  return !Number.isNaN(Date.parse(trimmed));
}

function hasSuspiciousWhitespace(value: unknown): boolean {
  if (typeof value !== "string" || value.length === 0) return false;
  if (value.charCodeAt(0) <= 32 || value.charCodeAt(value.length - 1) <= 32) {
    if (value !== value.trim()) return true;
  }
  if (value.includes("\t") || value.includes("\r") || value.includes("\n")) {
    return true;
  }
  if (value.includes("  ")) return true;
  return false;
}

function foldCategoryKey(value: string): string {
  return value
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function collectColumns(rows: readonly RowWithId[]): string[] {
  const seen = new Set<string>();
  for (let i = 0; i < rows.length; i++) {
    const keys = Object.keys(rows[i].row);
    for (let j = 0; j < keys.length; j++) {
      seen.add(keys[j]);
    }
  }
  return Array.from(seen);
}

function severityForMissingRate(rate: number): QualitySeverity {
  if (rate >= 0.5) return "error";
  if (rate >= 0.1) return "warning";
  return "info";
}

export function profileDatasetQuality(
  rows: readonly RowWithId[],
  options: QualityCheckOptions,
): DataQualityReport {
  const normalizedOptions = {
    datePolicy: options.datePolicy,
    dateColumns: [...(options.dateColumns ?? [])],
    checkSuspiciousWhitespace: options.checkSuspiciousWhitespace ?? true,
    checkInconsistentCategories: options.checkInconsistentCategories ?? true,
    maxCategoricalCardinality: options.maxCategoricalCardinality ?? 25,
  };

  const rowCount = rows.length;
  const columns = collectColumns(rows);
  const explicitDateCols = new Set(normalizedOptions.dateColumns);

  // 2. Duplicate rows (full record, independent of visible columns)
  const dupResult = detectDuplicateRows(rows);

  const columnSummaries: Record<string, ColumnQualitySummary> = {};
  const findings: QualityFinding[] = [];

  if (dupResult.duplicateRowCount > 0) {
    const sampleRowIds = dupResult.groups
      .flatMap((g) => g.rowIds.slice(1))
      .slice(0, 10);

    findings.push({
      id: "dup_rows_summary",
      checkId: "duplicate_rows",
      severity: "warning",
      title: `${dupResult.duplicateRowCount} duplicate row(s) across ${dupResult.groups.length} group(s)`,
      detail:
        "Exact duplicates detected using full canonical row signatures (including hidden columns). Review groups before taking action.",
      affectedRowCount: dupResult.duplicateRowCount,
      sampleRowIds,
      meta: {
        groups: dupResult.groups,
        affectedRowIds: dupResult.groups.flatMap((group) => group.rowIds),
      },
    });
  }

  for (let colIdx = 0; colIdx < columns.length; colIdx++) {
    const col = columns[colIdx];
    let missingCount = 0;
    let invalidDateCount = 0;
    let suspiciousWhitespaceCount = 0;
    let firstType: string | null = null;
    const typeSet = new Set<string>();
    const missingRowIds: string[] = [];
    const invalidDateRowIds: string[] = [];
    const whitespaceRowIds: string[] = [];
    const categoryRowIds = new Map<string, string[]>();
    const rawCategoryCounts = new Map<string, number>();
    const foldedCache = new Map<string, string>();
    const foldedKeys = new Set<string>();
    let cardinalityExceeded = false;

    const shouldCheckDates =
      normalizedOptions.datePolicy !== "off" &&
      (explicitDateCols.has(col) || DATE_LIKE_COL_RE.test(col));
    const shouldCheckWhitespace = normalizedOptions.checkSuspiciousWhitespace;
    const shouldCheckCategories = normalizedOptions.checkInconsistentCategories;
    const maxCard = normalizedOptions.maxCategoricalCardinality;

    for (let i = 0; i < rowCount; i++) {
      const entry = rows[i];
      const val: unknown = (entry.row as DatasetRow)[col];

      if (val === null || val === undefined) {
        missingCount += 1;
        missingRowIds.push(entry.rowId);
        continue;
      }

      let trimmedString: string | null = null;
      if (typeof val === "string") {
        trimmedString = val.trim();
        if (trimmedString.length === 0) {
          missingCount += 1;
          missingRowIds.push(entry.rowId);
          continue;
        }
      }

      const inferred = inferValueType(val);
      if (firstType === null) {
        firstType = inferred;
        typeSet.add(inferred);
      } else if (inferred !== firstType) {
        typeSet.add(inferred);
      }

      if (
        shouldCheckDates &&
        !isValidDateByPolicy(val, normalizedOptions.datePolicy)
      ) {
        invalidDateCount += 1;
        invalidDateRowIds.push(entry.rowId);
      }

      if (shouldCheckWhitespace && hasSuspiciousWhitespace(val)) {
        suspiciousWhitespaceCount += 1;
        whitespaceRowIds.push(entry.rowId);
      }

      if (
        shouldCheckCategories &&
        !cardinalityExceeded &&
        trimmedString !== null
      ) {
        let folded = foldedCache.get(trimmedString);
        if (folded === undefined) {
          folded = foldCategoryKey(trimmedString);
          foldedCache.set(trimmedString, folded);
          foldedKeys.add(folded);
          if (foldedKeys.size > maxCard) {
            cardinalityExceeded = true;
            categoryRowIds.clear();
            rawCategoryCounts.clear();
            foldedCache.clear();
            continue;
          }
        }
        rawCategoryCounts.set(
          trimmedString,
          (rawCategoryCounts.get(trimmedString) ?? 0) + 1,
        );
        let ids = categoryRowIds.get(folded);
        if (!ids) {
          ids = [];
          categoryRowIds.set(folded, ids);
        }
        ids.push(entry.rowId);
      }
    }

    const missingRate = rowCount > 0 ? missingCount / rowCount : 0;
    const isEmpty = rowCount > 0 && missingCount === rowCount;
    const inferredTypes = Array.from(typeSet).sort();
    const hasMixedTypes = inferredTypes.length > 1;

    // Collect nonMissingRowIds only for mixed-type columns (avoids 50k × N allocations on clean data).
    let nonMissingRowIds: string[] = [];
    if (hasMixedTypes) {
      nonMissingRowIds = [];
      for (let i = 0; i < rowCount; i++) {
        const entry = rows[i];
        const val: unknown = (entry.row as DatasetRow)[col];
        if (!isMissingValue(val)) {
          nonMissingRowIds.push(entry.rowId);
        }
      }
    }

    // 7. Optional inconsistent categorical values
    const variantBuckets = new Map<string, Map<string, number>>();
    if (shouldCheckCategories && !cardinalityExceeded) {
      for (const [raw, count] of rawCategoryCounts.entries()) {
        const folded = foldedCache.get(raw) ?? foldCategoryKey(raw);
        let bucket = variantBuckets.get(folded);
        if (!bucket) {
          bucket = new Map<string, number>();
          variantBuckets.set(folded, bucket);
        }
        bucket.set(raw, (bucket.get(raw) ?? 0) + count);
      }
    }

    const categoricalVariants = Array.from(variantBuckets.entries())
      .filter(([, counts]) => counts.size > 1)
      .map(([normalizedKey, counts]) => ({
        normalizedKey,
        variants: Array.from(counts.entries())
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count),
      }));

    columnSummaries[col] = {
      column: col,
      totalRows: rowCount,
      missingCount,
      missingRate,
      isEmpty,
      inferredTypes,
      hasMixedTypes,
      invalidDateCount,
      suspiciousWhitespaceCount,
      categoricalVariants:
        categoricalVariants.length > 0 ? categoricalVariants : undefined,
    };

    // Findings per column
    if (isEmpty) {
      findings.push({
        id: `empty_col:${col}`,
        checkId: "empty_columns",
        severity: "error",
        title: `Column "${col}" is completely empty`,
        detail: `All ${rowCount} rows have null, undefined, or blank values.`,
        column: col,
        affectedRowCount: rowCount,
        sampleRowIds: missingRowIds.slice(0, 10),
        meta: { affectedRowIds: missingRowIds },
      });
    } else if (missingCount > 0) {
      findings.push({
        id: `missing:${col}`,
        checkId: "missing_values",
        severity: severityForMissingRate(missingRate),
        title: `${missingCount} missing value(s) in "${col}"`,
        detail: `${(missingRate * 100).toFixed(1)}% of rows are missing or blank.`,
        column: col,
        affectedRowCount: missingCount,
        sampleRowIds: missingRowIds.slice(0, 10),
        meta: { affectedRowIds: missingRowIds },
      });
    }

    if (hasMixedTypes) {
      findings.push({
        id: `mixed_types:${col}`,
        checkId: "mixed_types",
        severity: "warning",
        title: `Mixed types in "${col}"`,
        detail: `Detected non-null types: ${inferredTypes.join(", ")}.`,
        column: col,
        affectedRowCount: rowCount - missingCount,
        sampleRowIds: nonMissingRowIds.slice(0, 10),
        meta: { affectedRowIds: nonMissingRowIds },
      });
    }

    if (invalidDateCount > 0) {
      findings.push({
        id: `invalid_dates:${col}`,
        checkId: "invalid_dates",
        severity:
          normalizedOptions.datePolicy === "strict_iso" ? "warning" : "info",
        title: `${invalidDateCount} invalid date(s) in "${col}"`,
        detail: `Failed ${normalizedOptions.datePolicy} date validation.`,
        column: col,
        affectedRowCount: invalidDateCount,
        sampleRowIds: invalidDateRowIds.slice(0, 10),
        meta: { affectedRowIds: invalidDateRowIds },
      });
    }

    if (suspiciousWhitespaceCount > 0) {
      findings.push({
        id: `whitespace:${col}`,
        checkId: "suspicious_whitespace",
        severity: "info",
        title: `Suspicious whitespace in "${col}"`,
        detail: `${suspiciousWhitespaceCount} string value(s) have leading/trailing spaces, line breaks, or repeated spaces.`,
        column: col,
        affectedRowCount: suspiciousWhitespaceCount,
        sampleRowIds: whitespaceRowIds.slice(0, 10),
        meta: { affectedRowIds: whitespaceRowIds },
      });
    }

    if (categoricalVariants.length > 0) {
      const affected = categoricalVariants.reduce(
        (sum, group) => sum + group.variants.reduce((s, v) => s + v.count, 0),
        0,
      );
      findings.push({
        id: `categories:${col}`,
        checkId: "inconsistent_categories",
        severity: "warning",
        title: `Inconsistent casing in "${col}"`,
        detail: categoricalVariants
          .map(
            (g) =>
              `${g.normalizedKey}: ${g.variants
                .map((v) => `"${v.value}" (${v.count})`)
                .join(", ")}`,
          )
          .join(" | "),
        column: col,
        affectedRowCount: affected,
        sampleRowIds: categoricalVariants
          .flatMap((group) => categoryRowIds.get(group.normalizedKey) ?? [])
          .slice(0, 10),
        meta: {
          categoricalVariants,
          affectedRowIds: categoricalVariants.flatMap(
            (group) => categoryRowIds.get(group.normalizedKey) ?? [],
          ),
        },
      });
    }
  }

  // Deterministic 0–100 health score
  let penalty = 0;
  // Scale each penalty by the share of rows the finding affects.
  const weight = (f: QualityFinding) =>
    0.25 + 0.75 * Math.min(1, f.affectedRowCount / Math.max(1, rowCount));
  for (const finding of findings) {
    if (finding.severity === "error") penalty += 15 * weight(finding);
    else if (finding.severity === "warning") penalty += 6 * weight(finding);
    else penalty += 2 * weight(finding);
  }
  const score = Math.max(0, Math.round(100 - penalty));

  return {
    rowCount,
    columnCount: columns.length,
    options: normalizedOptions,
    duplicateRowCount: dupResult.duplicateRowCount,
    duplicateGroups: dupResult.groups,
    columns: columnSummaries,
    findings,
    score,
  };
}
