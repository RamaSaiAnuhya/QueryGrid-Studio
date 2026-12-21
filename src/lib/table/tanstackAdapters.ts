import type { FilterFn, SortingFn } from "@tanstack/react-table";
import type { InferredColumnType } from "../data/inferType";
import type { DatasetRow } from "../parsers/types";
import { rowMatchesFilterRule, type ColumnFilterRule } from "./columnFilters";
import { getRowId } from "./rowIdentity";
import { sortKeyedRows, type SortState } from "./sortRows";

export function getTanStackRowId(row: DatasetRow, index: number): string {
  return getRowId(row, index);
}

/**
 * Custom TanStack filterFn that delegates to QueryGrid's type-gated rules
 * (including `between`, `date_between`, `is_empty`, and `mixed`/`null` guards).
 */
export const queryGridColumnFilterFn: FilterFn<DatasetRow> = (
  row,
  columnId,
  filterValue,
) => {
  const rule = filterValue as ColumnFilterRule | undefined;
  if (!rule) return true;

  const normalizedRule: ColumnFilterRule = {
    ...rule,
    column: rule.column || columnId,
  };

  return rowMatchesFilterRule(row.original, normalizedRule);
};

/**
 * Factory for a TanStack sortingFn that reuses QueryGrid's `sortKeyedRows`
 * semantics (ISO dates, numeric columns, Intl.Collator, and `nulls: "last"`).
 */
export function createQueryGridSortingFn(
  columnType: InferredColumnType = "string",
  locale?: string,
): SortingFn<DatasetRow> {
  return (rowA, rowB, columnId) => {
    const sort: SortState = { column: columnId, direction: "asc" };
    const [first] = sortKeyedRows(
      [
        {
          rowId: rowA.id,
          sourceIndex: rowA.index,
          row: rowA.original,
        },
        {
          rowId: rowB.id,
          sourceIndex: rowB.index,
          row: rowB.original,
        },
      ],
      sort,
      { columnType, locale, nulls: "last" },
    );

    return first?.rowId === rowA.id ? -1 : 1;
  };
}
