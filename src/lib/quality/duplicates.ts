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

const hasOwn = Object.prototype.hasOwnProperty;

/**
 * Produces a deterministic, key-order-independent canonical representation
 * for nested values without mutating the source row.
 */
export function canonicalizeValue(
  value: unknown,
  seen?: WeakSet<object>,
): string {
  if (value === null) return "null";
  if (value === undefined) return "undef:";

  const type = typeof value;
  if (type === "boolean") return value ? "bool:true" : "bool:false";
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

  const activeSeen = seen ?? new WeakSet<object>();

  if (Array.isArray(value)) {
    if (activeSeen.has(value)) return "cycle:array";
    activeSeen.add(value);
    const items = new Array<string>(value.length);
    for (let i = 0; i < value.length; i++) {
      items[i] = canonicalizeValue(value[i], activeSeen);
    }
    activeSeen.delete(value);
    return `[${items.join(",")}]`;
  }

  if (isPlainObject(value)) {
    if (activeSeen.has(value)) return "cycle:object";
    activeSeen.add(value);
    const keys = Object.keys(value).sort();
    const pairs = new Array<string>(keys.length);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      pairs[i] =
        `${JSON.stringify(key)}:${canonicalizeValue(value[key], activeSeen)}`;
    }
    activeSeen.delete(value);
    return `{${pairs.join(",")}}`;
  }

  return `other:${type}:${String(value)}`;
}

function buildRowSignatureFromSortedKeys(
  row: DatasetRow,
  sortedKeys: readonly string[],
  serializedKeys: readonly string[],
): string {
  let out = "{";
  for (let i = 0; i < sortedKeys.length; i++) {
    if (i > 0) out += ",";
    out += serializedKeys[i];
    out += ":";
    out += canonicalizeValue(row[sortedKeys[i]]);
  }
  out += "}";
  return out;
}

/**
 * Computes the canonical signature for a row using ALL fields by default
 * (never restricted to visible table columns), unless `options.fields` is explicitly given.
 */
export function getRowSignature(
  row: DatasetRow,
  options: DuplicateDetectionOptions = {},
): string {
  const extraExcluded = options.excludeKeys;
  const excluded =
    extraExcluded && extraExcluded.length > 0
      ? new Set([...DEFAULT_EXCLUDED_KEYS, ...extraExcluded])
      : DEFAULT_EXCLUDED_KEYS;

  const sourceKeys = options.fields ?? Object.keys(row);
  const keys: string[] = [];
  for (let i = 0; i < sourceKeys.length; i++) {
    const k = sourceKeys[i];
    if (!excluded.has(k)) keys.push(k);
  }
  keys.sort();

  const serializedKeys = keys.map((k) => JSON.stringify(k));
  return buildRowSignatureFromSortedKeys(row, keys, serializedKeys);
}

/**
 * Detects exact duplicate rows without mutating or deleting any records.
 */
export function detectDuplicateRows(
  rows: readonly RowWithId[],
  options: DuplicateDetectionOptions = {},
): DuplicateDetectionResult {
  const singletons = new Map<string, RowWithId>();
  const duplicateGroups = new Map<string, DuplicateGroup>();
  const extraExcluded = options.excludeKeys;
  const excluded =
    extraExcluded && extraExcluded.length > 0
      ? new Set([...DEFAULT_EXCLUDED_KEYS, ...extraExcluded])
      : DEFAULT_EXCLUDED_KEYS;

  // Fast path: reuse sorted key metadata when consecutive rows share the exact same schema.
  let cachedRawKeys: string[] | null = null;
  let cachedSortedKeys: string[] = [];
  let cachedSerializedKeys: string[] = [];
  let explicitSortedKeys: string[] | null = null;
  let explicitSerializedKeys: string[] | null = null;

  if (options.fields) {
    const filtered: string[] = [];
    for (let i = 0; i < options.fields.length; i++) {
      const k = options.fields[i];
      if (!excluded.has(k)) filtered.push(k);
    }
    filtered.sort();
    explicitSortedKeys = filtered;
    explicitSerializedKeys = filtered.map((k) => JSON.stringify(k));
  }

  for (let i = 0; i < rows.length; i++) {
    const entry = rows[i];
    const row = entry.row;
    let signature: string;

    if (explicitSortedKeys && explicitSerializedKeys) {
      signature = buildRowSignatureFromSortedKeys(
        row,
        explicitSortedKeys,
        explicitSerializedKeys,
      );
    } else {
      let sameShape = cachedRawKeys !== null;
      if (sameShape && cachedRawKeys !== null) {
        let count = 0;
        for (const k in row) {
          if (!hasOwn.call(row, k)) continue;
          if (k !== cachedRawKeys[count]) {
            sameShape = false;
            break;
          }
          count += 1;
        }
        if (count !== cachedRawKeys.length) {
          sameShape = false;
        }
      }

      if (!sameShape) {
        const rawKeys = Object.keys(row);
        const filtered: string[] = [];
        for (let j = 0; j < rawKeys.length; j++) {
          const k = rawKeys[j];
          if (!excluded.has(k)) filtered.push(k);
        }
        filtered.sort();
        cachedRawKeys = rawKeys;
        cachedSortedKeys = filtered;
        cachedSerializedKeys = filtered.map((k) => JSON.stringify(k));
      }

      signature = buildRowSignatureFromSortedKeys(
        row,
        cachedSortedKeys,
        cachedSerializedKeys,
      );
    }

    const existingGroup = duplicateGroups.get(signature);
    if (existingGroup) {
      existingGroup.count += 1;
      existingGroup.rowIds.push(entry.rowId);
      existingGroup.sourceIndices.push(entry.sourceIndex);
      continue;
    }

    const first = singletons.get(signature);
    if (first) {
      singletons.delete(signature);
      duplicateGroups.set(signature, {
        signature,
        count: 2,
        rowIds: [first.rowId, entry.rowId],
        sourceIndices: [first.sourceIndex, entry.sourceIndex],
        sampleRow: first.row,
      });
    } else {
      singletons.set(signature, entry);
    }
  }

  const groups: DuplicateGroup[] = [];
  const rowToGroupSignature: Record<string, string> = {};
  let duplicateRowCount = 0;

  for (const group of duplicateGroups.values()) {
    groups.push(group);
    duplicateRowCount += group.count - 1;
    for (let i = 0; i < group.rowIds.length; i++) {
      rowToGroupSignature[group.rowIds[i]] = group.signature;
    }
  }

  groups.sort((a, b) => b.count - a.count);

  return {
    duplicateRowCount,
    groups,
    rowToGroupSignature,
  };
}
