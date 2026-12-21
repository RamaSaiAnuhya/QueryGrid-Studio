import type { DatasetRow } from "../parsers/types";

export interface KeyedRow {
  rowId: string;
  sourceIndex: number;
  row: DatasetRow;
}

const ROW_ID_CACHE = new WeakMap<DatasetRow, string>();
let fallbackSeq = 0;

/**
 * Returns a stable internal row ID for a DatasetRow reference without mutating it.
 * Falls back to a monotonic counter only if a row object was never seen before.
 */
export function getRowId(row: DatasetRow, fallbackIndex?: number): string {
  const cached = ROW_ID_CACHE.get(row);
  if (cached) return cached;

  fallbackSeq += 1;
  const id =
    fallbackIndex !== undefined
      ? `qg_row_${fallbackIndex}_${fallbackSeq}`
      : `qg_row_${fallbackSeq}`;
  ROW_ID_CACHE.set(row, id);
  return id;
}

/**
 * Attaches stable internal row IDs to a dataset's rows in source order.
 * Call once per dataset/import so sorting and filtering preserve identity.
 */
export function attachRowIds(rows: readonly DatasetRow[]): KeyedRow[] {
  return rows.map((row, index) => {
    const existing = ROW_ID_CACHE.get(row);
    const rowId = existing ?? `qg_row_${index}`;
    if (!existing) {
      ROW_ID_CACHE.set(row, rowId);
    }
    return {
      rowId,
      sourceIndex: index,
      row,
    };
  });
}
