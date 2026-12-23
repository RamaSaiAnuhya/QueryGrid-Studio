import type { DatasetRow } from "../parsers/types";
import { resolveExportColumns } from "./scope";
import type { ExportColumnScope } from "./types";

export interface JsonExportOptions {
  /** Column scope resolved from Step 9.1 (`"all"` vs `"visible"`). */
  columnScope: ExportColumnScope;
  /** All dataset columns in canonical order. */
  allColumns: readonly string[];
  /** Currently visible columns from schema state. */
  visibleColumns: readonly string[];
  /** Indentation spaces passed to JSON.stringify (default: 2). */
  indent?: number;
  /** Optional metadata wrapper; defaults to a plain JSON array of records. */
  includeEnvelope?: boolean;
  sourceName?: string;
}

function sanitizeJsonValue(
  value: unknown,
  seen: WeakSet<object> = new WeakSet(),
): unknown {
  if (value === null || value === undefined) return null;

  if (typeof value === "boolean" || typeof value === "string") {
    return value;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (value instanceof Date) {
    const ts = value.getTime();
    return Number.isNaN(ts) ? null : value.toISOString();
  }

  if (Array.isArray(value)) {
    if (seen.has(value)) return null;
    seen.add(value);
    const sanitized = value.map((item) => sanitizeJsonValue(item, seen));
    seen.delete(value);
    return sanitized;
  }

  if (typeof value === "object") {
    if (seen.has(value)) return null;
    seen.add(value);
    const record = value as Record<string, unknown>;
    const obj: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      if (key === "__rowId" || key === "rowId" || key === "sourceIndex") {
        continue;
      }
      obj[key] = sanitizeJsonValue(record[key], seen);
    }
    seen.delete(value);
    return obj;
  }

  return String(value);
}

/**
 * Serializes filtered dataset rows into indented, RFC-8259-valid JSON.
 * Does not emit display-formatted strings or internal row-ID wrappers.
 */
export function serializeRowsToJson(
  rows: readonly DatasetRow[],
  options: JsonExportOptions,
): { content: string; columns: string[]; rowCount: number } {
  const columns = resolveExportColumns(
    options.columnScope,
    options.allColumns,
    options.visibleColumns,
  );

  const projectedRows = rows.map((row) => {
    const record: Record<string, unknown> = {};
    for (const col of columns) {
      record[col] = sanitizeJsonValue(row[col]);
    }
    return record;
  });

  const indent = options.indent ?? 2;
  const payload = options.includeEnvelope
    ? {
        sourceName: options.sourceName ?? null,
        columnScope: options.columnScope,
        columns,
        rowCount: projectedRows.length,
        rows: projectedRows,
      }
    : projectedRows;

  const content = `${JSON.stringify(payload, null, indent)}\n`;

  return {
    content,
    columns,
    rowCount: projectedRows.length,
  };
}
