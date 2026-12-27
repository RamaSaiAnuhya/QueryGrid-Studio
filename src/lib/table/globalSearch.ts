import type { CellValue, DatasetRow } from "../parsers/types";
import type { KeyedRow } from "./rowIdentity";

export interface GlobalSearchOptions {
  /** Columns to search; defaults to all provided columns. */
  columns?: readonly string[];
}

export interface GlobalSearchResult {
  rows: KeyedRow[];
  totalRows: number;
  matchCount: number;
  normalizedQuery: string;
}

function primitiveToSearchText(value: CellValue | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.toLowerCase();
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value).toLowerCase() : null;
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  // Skip nested objects/arrays on hot keystrokes to avoid expensive JSON.stringify.
  return null;
}

export function rowMatchesGlobalSearch(
  row: DatasetRow,
  columns: readonly string[],
  normalizedQuery: string,
): boolean {
  if (!normalizedQuery || columns.length === 0) return true;
  for (let i = 0; i < columns.length; i++) {
    const col = columns[i];
    if (!Object.prototype.hasOwnProperty.call(row, col)) continue;
    const text = primitiveToSearchText(row[col]);
    if (text !== null && text.includes(normalizedQuery)) {
      return true;
    }
  }
  return false;
}

function rowMatchesQuery(
  row: DatasetRow,
  columns: readonly string[],
  query: string,
): boolean {
  return rowMatchesGlobalSearch(row, columns, query);
}

/**
 * Case-insensitive global search across top-level primitive fields.
 * Never mutates source rows or triggers JSON.stringify on nested values.
 */
export function filterRowsByGlobalSearch(
  keyedRows: readonly KeyedRow[],
  query: string,
  allColumns: readonly string[],
  options: GlobalSearchOptions = {},
): GlobalSearchResult {
  const normalizedQuery = query.trim().toLowerCase();
  const targetColumns =
    options.columns && options.columns.length > 0
      ? options.columns
      : allColumns;

  if (!normalizedQuery || targetColumns.length === 0) {
    return {
      rows: [...keyedRows],
      totalRows: keyedRows.length,
      matchCount: keyedRows.length,
      normalizedQuery,
    };
  }

  const matched = keyedRows.filter((item) =>
    rowMatchesQuery(item.row, targetColumns, normalizedQuery),
  );

  return {
    rows: matched,
    totalRows: keyedRows.length,
    matchCount: matched.length,
    normalizedQuery,
  };
}

/**
 * Recommended debounce delay (ms) scaled lightly for larger datasets.
 */
export function getSearchDebounceMs(rowCount: number): number {
  if (rowCount >= 25_000) return 300;
  if (rowCount >= 5_000) return 200;
  return 120;
}
