import type { DatasetRow, SupportedFormat } from "../parsers/types";

export interface ColumnProfile {
  name: string;
  /** 0-based position in the final ordered column list. */
  index: number;
  /** Number of rows/records where this key was present as an own property. */
  presentCount: number;
  /** Number of rows/records where this key was absent or undefined. */
  missingCount: number;
  /** Number of rows/records where the normalized cell value is null. */
  nullCount: number;
  /** True when at least one record had a nested object/array in rawRecords. */
  hasNestedValue: boolean;
}

export interface CollectedColumnsResult {
  columns: string[];
  profiles: ColumnProfile[];
}

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNestedJsonValue(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return true;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Collects a deterministic, ordered union of top-level column names and
 * presence stats for CSV/TSV or JSON object arrays.
 */
export function collectColumns(options: {
  format: SupportedFormat;
  columns?: string[];
  rows: DatasetRow[];
  rawRecords?: Record<string, unknown>[];
}): CollectedColumnsResult {
  const { format, columns: explicitColumns, rows, rawRecords } = options;

  const orderedNames: string[] = [];
  const seen = new Set<string>();

  const addColumn = (name: string) => {
    if (!seen.has(name)) {
      seen.add(name);
      orderedNames.push(name);
    }
  };

  if (format === "json" && rawRecords && rawRecords.length > 0) {
    // 1–3. Inspect each record and build a consistent first-seen union of top-level keys
    for (const record of rawRecords) {
      if (!isRecordObject(record)) continue;
      for (const key of Object.keys(record)) {
        addColumn(key);
      }
    }
  }

  // Preserve explicit/deduplicated headers (CSV/TSV) or any extra normalized columns
  for (const col of explicitColumns ?? []) {
    addColumn(col);
  }
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      addColumn(key);
    }
  }

  const totalRows = Math.max(rows.length, rawRecords?.length ?? 0);

  const profiles: ColumnProfile[] = orderedNames.map((name, index) => {
    let presentCount = 0;
    let nullCount = 0;
    let hasNestedValue = false;

    for (let i = 0; i < totalRows; i++) {
      const row = rows[i];
      const rawRecord = rawRecords?.[i];

      const hasRawKey =
        rawRecord !== undefined &&
        Object.prototype.hasOwnProperty.call(rawRecord, name) &&
        rawRecord[name] !== undefined;

      const hasRowKey =
        row !== undefined &&
        Object.prototype.hasOwnProperty.call(row, name) &&
        row[name] !== undefined;

      if (format === "json" && rawRecords) {
        if (hasRawKey) {
          presentCount += 1;
          if (isNestedJsonValue(rawRecord[name])) {
            hasNestedValue = true;
          }
        }
      } else if (hasRowKey) {
        presentCount += 1;
      }

      if (row === undefined || !hasRowKey || row[name] === null) {
        nullCount += 1;
      }
    }

    return {
      name,
      index,
      presentCount,
      missingCount: Math.max(0, totalRows - presentCount),
      nullCount,
      hasNestedValue,
    };
  });

  return { columns: orderedNames, profiles };
}
