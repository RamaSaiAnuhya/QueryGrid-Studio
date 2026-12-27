import { isMissingValue } from "../data/columnMetadata";
import {
  isStrictIsoDateString,
  type InferredColumnType,
} from "../data/inferType";
import type { CellValue } from "../parsers/types";
import type { KeyedRow } from "./rowIdentity";

export type SortDirection = "asc" | "desc";

export interface SortState {
  column: string;
  direction: SortDirection;
}

export interface SortRowsOptions {
  /** Column type used to choose numeric/date/string comparison. */
  columnType?: InferredColumnType;
  /** Locale forwarded to Intl.Collator. */
  locale?: string;
  /** Where missing/null values sit relative to non-missing values. */
  nulls?: "first" | "last";
}

const COLLATOR_CACHE = new Map<string, Intl.Collator>();

function getCollator(locale?: string): Intl.Collator {
  const key = locale ?? "default";
  let collator = COLLATOR_CACHE.get(key);
  if (!collator) {
    collator = new Intl.Collator(locale, {
      sensitivity: "base",
      usage: "sort",
    });
    COLLATOR_CACHE.set(key, collator);
  }
  return collator;
}

function toComparableNumber(value: CellValue | undefined): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toComparableTimestamp(value: CellValue | undefined): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!isStrictIsoDateString(trimmed)) return null;

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    return Date.UTC(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
    );
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
}

function compareNonMissingValues(
  a: CellValue,
  b: CellValue,
  columnType: InferredColumnType,
  locale?: string,
): number {
  if (columnType === "number") {
    const numA = toComparableNumber(a);
    const numB = toComparableNumber(b);
    if (numA !== null && numB !== null && numA !== numB) {
      return numA - numB;
    }
  }

  if (columnType === "date") {
    const msA = toComparableTimestamp(a);
    const msB = toComparableTimestamp(b);
    if (msA !== null && msB !== null && msA !== msB) {
      return msA - msB;
    }
  }

  if (typeof a === "boolean" && typeof b === "boolean") {
    if (a === b) return 0;
    return a ? 1 : -1;
  }

  if (typeof a === "number" && typeof b === "number") {
    if (Number.isFinite(a) && Number.isFinite(b) && a !== b) {
      return a - b;
    }
  }

  const textA = typeof a === "object" ? JSON.stringify(a) : String(a);
  const textB = typeof b === "object" ? JSON.stringify(b) : String(b);
  return getCollator(locale).compare(textA, textB);
}

/**
 * Cycles sort state for a column: none -> asc -> desc -> cleared.
 */
export function cycleSortState(
  current: SortState | null,
  column: string,
): SortState | null {
  if (!current || current.column !== column) {
    return { column, direction: "asc" };
  }
  if (current.direction === "asc") {
    return { column, direction: "desc" };
  }
  return null;
}

function safeSerializeSortObject(value: object): string {
  try {
    return JSON.stringify(value);
  } catch {
    return "[Unserializable Object]";
  }
}

/**
 * Returns a new, stably sorted copy of `keyedRows` without mutating inputs.
 */
export function sortKeyedRows(
  keyedRows: readonly KeyedRow[],
  sort: SortState | null,
  options: SortRowsOptions = {},
): KeyedRow[] {
  if (!sort) return [...keyedRows];

  const { column, direction } = sort;
  const { columnType = "string", locale, nulls = "last" } = options;
  const multiplier = direction === "asc" ? 1 : -1;
  const nullWeight = nulls === "last" ? 1 : -1;

  // Precompute normalized values once so object columns never re-stringify inside the comparator.
  const prepared = keyedRows.map((item) => {
    const raw = Object.prototype.hasOwnProperty.call(item.row, column)
      ? item.row[column]
      : undefined;
    const missing = isMissingValue(raw);
    const val: CellValue | undefined =
      !missing && typeof raw === "object" && raw !== null
        ? safeSerializeSortObject(raw)
        : (raw as CellValue | undefined);
    return { item, val, missing };
  });

  prepared.sort((a, b) => {
    if (a.missing && b.missing) {
      return a.item.sourceIndex - b.item.sourceIndex;
    }
    if (a.missing) return nullWeight;
    if (b.missing) return -nullWeight;

    const cmp = compareNonMissingValues(
      a.val as CellValue,
      b.val as CellValue,
      columnType,
      locale,
    );

    if (cmp !== 0) {
      return cmp * multiplier;
    }

    // Stable tie-breaker using original import/source index.
    return a.item.sourceIndex - b.item.sourceIndex;
  });

  return prepared.map((entry) => entry.item);
}
