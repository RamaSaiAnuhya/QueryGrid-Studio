import type { DatasetRow } from "../parsers/types";
import type { RowWithId } from "./types";

export interface DuplicateDetectionOptions {
  /** Optional explicit subset of fields to compare. Defaults to ALL row fields (including hidden columns). */
  fields?: readonly string[];
  /** Internal/metadata keys to exclude from exact row comparison. */
  excludeKeys?: readonly string[];
}

export interface DuplicateGroup {
  /** Canonical SHA-like/FNV signature used for grouping. */
  signature: string;
  /** Number of rows sharing this exact signature. */
  count: number;
  /** Row IDs from attachRowIds (`qg_row_...`) in encounter order. */
  rowIds: string[];
  /** Original 0-based source indexes when available. */
  sourceIndices: Array<number | undefined>;
  /** Representative row snapshot for previewing in the UI. */
  sampleRow: DatasetRow;
}

export interface DuplicateDetectionResult {
  /** Total extra rows beyond the first occurrence in each group. */
  duplicateRowCount: number;
  /** Groups with 2 or more matching rows, sorted by descending count. */
  groups: DuplicateGroup[];
  /** Quick lookup from `rowId` -> group signature for badges/highlighting. */
  rowToGroupSignature: Record<string, string>;
}

const DEFAULT_EXCLUDED_KEYS = new Set(["__rowId", "rowId", "sourceIndex"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Produces a deterministic, key-order-independent canonical representation
 * for nested values without mutating the source row.
 */
export function canonicalizeValue(
  value: unknown,
  seen: WeakSet<object> = new WeakSet(),
): string {
  if (value === null) return "null";
  if (value === undefined) return "undef:";

  const type = typeof value;
  if (type === "boolean") return `bool:${String(value)}`;
  if (type === "number") {
    if (Number.isNaN(value)) return "num:NaN";
    if (Object.is(value, -0)) return "num:-0";
    return `num:${String(value)}`;
  }
  if (type === "bigint") return `bigint:${value.toString()}`;
  if (type === "string") return `str:${JSON.stringify(value)}`;

  if (value instanceof Date) {
    const ts = value.getTime();
    return Number.isNaN(ts) ? "date:Invalid" : `date:${value.toISOString()}`;
  }

  if (Array.isArray(value)) {
    if (seen.has(value)) return "cycle:array";
    seen.add(value);
    const items = value.map((item) => canonicalizeValue(item, seen));
    seen.delete(value);
    return `[${items.join(",")}]`;
  }

  if (isPlainObject(value)) {
    if (seen.has(value)) return "cycle:object";
    seen.add(value);
    const keys = Object.keys(value).sort();
    const pairs = keys.map(
      (key) => `${JSON.stringify(key)}:${canonicalizeValue(value[key], seen)}`,
    );
    seen.delete(value);
    return `{${pairs.join(",")}}`;
  }

  return `other:${type}:${String(value)}`;
}

/**
 * Computes the canonical signature for a row using ALL fields by default
 * (never restricted to visible table columns), unless `options.fields` is explicitly given.
 */
export function getRowSignature(
  row: DatasetRow,
  options: DuplicateDetectionOptions = {},
): string {
  const excluded = new Set([
    ...DEFAULT_EXCLUDED_KEYS,
    ...(options.excludeKeys ?? []),
  ]);

  const keys = options.fields
    ? [...options.fields].filter((k) => !excluded.has(k)).sort()
    : Object.keys(row)
        .filter((k) => !excluded.has(k))
        .sort();

  const projected: Record<string, unknown> = {};
  for (const key of keys) {
    projected[key] = row[key];
  }

  return canonicalizeValue(projected);
}

/**
 * Detects exact duplicate rows without mutating or deleting any records.
 */
export function detectDuplicateRows(
  rows: readonly RowWithId[],
  options: DuplicateDetectionOptions = {},
): DuplicateDetectionResult {
  const buckets = new Map<string, DuplicateGroup>();

  for (const entry of rows) {
    const signature = getRowSignature(entry.row, options);
    const existing = buckets.get(signature);

    if (existing) {
      existing.count += 1;
      existing.rowIds.push(entry.rowId);
      existing.sourceIndices.push(entry.sourceIndex);
    } else {
      buckets.set(signature, {
        signature,
        count: 1,
        rowIds: [entry.rowId],
        sourceIndices: [entry.sourceIndex],
        sampleRow: entry.row,
      });
    }
  }

  const groups: DuplicateGroup[] = [];
  const rowToGroupSignature: Record<string, string> = {};
  let duplicateRowCount = 0;

  for (const group of buckets.values()) {
    if (group.count < 2) continue;
    groups.push(group);
    duplicateRowCount += group.count - 1;
    for (const rowId of group.rowIds) {
      rowToGroupSignature[rowId] = group.signature;
    }
  }

  groups.sort((a, b) => b.count - a.count);

  return {
    duplicateRowCount,
    groups,
    rowToGroupSignature,
  };
}
