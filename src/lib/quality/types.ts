import type { DatasetRow } from "../parsers/types";

export type QualitySeverity = "info" | "warning" | "error";

export type QualityCheckId =
  | "missing_values"
  | "duplicate_rows"
  | "invalid_dates"
  | "mixed_types"
  | "empty_columns"
  | "suspicious_whitespace"
  | "inconsistent_categories";

export type DateValidationPolicy = "strict_iso" | "lenient_parse" | "off";

export interface QualityCheckOptions {
  /** Date parsing policy used by the invalid-dates check. */
  datePolicy: DateValidationPolicy;
  /** Optional explicit column names treated as date fields. */
  dateColumns?: readonly string[];
  /** Enable leading/trailing/internal whitespace profiling (default: true). */
  checkSuspiciousWhitespace?: boolean;
  /** Enable case/accent-folding category checks (default: true). */
  checkInconsistentCategories?: boolean;
  /** Max unique normalized values for a column to be treated as categorical. */
  maxCategoricalCardinality?: number;
}

export interface QualityFinding {
  id: string;
  checkId: QualityCheckId;
  severity: QualitySeverity;
  title: string;
  detail: string;
  column?: string;
  affectedRowCount: number;
  /** Optional sample row IDs (from attachRowIds) for jumping to rows in the inspector. */
  sampleRowIds?: string[];
  /** Check-specific structured payload (e.g., variant casing counts or duplicate groups). */
  meta?: Record<string, unknown>;
}

export interface ColumnQualitySummary {
  column: string;
  totalRows: number;
  missingCount: number;
  missingRate: number;
  isEmpty: boolean;
  inferredTypes: string[];
  hasMixedTypes: boolean;
  invalidDateCount: number;
  suspiciousWhitespaceCount: number;
  /** Map of folded label -> raw variants with counts, when inconsistent casing exists. */
  categoricalVariants?: Array<{
    normalizedKey: string;
    variants: Array<{ value: string; count: number }>;
  }>;
}

export interface DuplicateGroupSummary {
  signature: string;
  count: number;
  rowIds: string[];
}

export interface DataQualityReport {
  rowCount: number;
  columnCount: number;
  options: Required<
    Pick<
      QualityCheckOptions,
      | "datePolicy"
      | "checkSuspiciousWhitespace"
      | "checkInconsistentCategories"
      | "maxCategoricalCardinality"
    >
  > & { dateColumns: string[] };
  duplicateRowCount: number;
  duplicateGroups: DuplicateGroupSummary[];
  columns: Record<string, ColumnQualitySummary>;
  findings: QualityFinding[];
  /** Quick 0-100 health score for UI summary cards. */
  score: number;
}

export interface RowWithId {
  rowId: string;
  sourceIndex?: number;
  row: DatasetRow;
}
