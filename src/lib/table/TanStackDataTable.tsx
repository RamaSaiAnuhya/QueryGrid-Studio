import { useEffect, useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Cell,
  type ColumnDef,
  type ColumnFiltersState,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import type { ColumnMetadata } from "../data/columnMetadata";
import type { CellValue, DatasetRow } from "../parsers/types";
import { ActiveFiltersBar } from "../../lib/table/ActiveFiltersBar";
import { TableCell } from "../../lib/table/TableCell";
import { TablePagination } from "../../lib/table/TablePagination";
import { isFilterRuleActive, type ColumnFilterRule } from "./columnFilters";
import { filterRowsByGlobalSearch } from "./globalSearch";
import type { SortState } from "./sortRows";
import { TableSearchBar } from "./TableSearchBar";
import {
  createQueryGridSortingFn,
  getTanStackRowId,
  queryGridColumnFilterFn,
} from "./tanstackAdapters";

type ColumnVisibilityMap = Record<string, boolean>;

export interface TanStackDataTableProps {
  columns: string[];
  rows: readonly DatasetRow[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  /** Optional externally controlled column visibility map. */
  columnVisibility?: Record<string, boolean>;
  onColumnVisibilityChange?: (visibility: Record<string, boolean>) => void;
  /** Optional externally controlled global search query. */
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  /** Optional externally controlled column filters. */
  columnFilters?: Record<string, ColumnFilterRule>;
  onColumnFiltersChange?: (filters: Record<string, ColumnFilterRule>) => void;
  /** Optional externally controlled single-column sort state. */
  sortState?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;
  locale?: string;
  maxStringLength?: number;
  pageSize?: number;
  selectedRowId?: string | null;
  onSelectRow?: (rowId: string) => void;
  emptyMessage?: string;
}

export function TanStackDataTable({
  columns,
  rows,
  metadataByColumn,
  columnVisibility: controlledVisibility,
  onColumnVisibilityChange,
  searchQuery: controlledSearchQuery,
  onSearchQueryChange,
  columnFilters: controlledFilters,
  onColumnFiltersChange,
  sortState: controlledSort,
  onSortChange,
  locale,
  maxStringLength,
  pageSize: initialPageSize = 25,
  selectedRowId = null,
  onSelectRow,
  emptyMessage = "No rows match the current view.",
}: TanStackDataTableProps) {
  const [internalVisibility, setInternalVisibility] =
    useState<ColumnVisibilityMap>({});
  const [internalFilters, setInternalFilters] = useState<
    Record<string, ColumnFilterRule>
  >({});
  const [internalSort, setInternalSort] = useState<SortState | null>(null);
  const [internalGlobalFilter, setInternalGlobalFilter] = useState("");
  const globalFilter = controlledSearchQuery ?? internalGlobalFilter;

  const setGlobalFilter = (nextQuery: string) => {
    setInternalGlobalFilter(nextQuery);
    onSearchQueryChange?.(nextQuery);
  };
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialPageSize,
  });

  const visibilityMap = controlledVisibility ?? internalVisibility;
  const filterRules = controlledFilters ?? internalFilters;
  const sortState =
    controlledSort !== undefined ? controlledSort : internalSort;

  const tanstackVisibility = useMemo<ColumnVisibilityMap>(() => {
    const next: ColumnVisibilityMap = {};
    for (const col of columns) {
      next[col] = visibilityMap[col] !== false;
    }
    return next;
  }, [columns, visibilityMap]);

  const tanstackColumnFilters = useMemo<ColumnFiltersState>(() => {
    return Object.values(filterRules)
      .filter(isFilterRuleActive)
      .map((rule) => ({
        id: rule.column,
        value: rule,
      }));
  }, [filterRules]);

  const tanstackSorting = useMemo<SortingState>(() => {
    if (!sortState) return [];
    return [{ id: sortState.column, desc: sortState.direction === "desc" }];
  }, [sortState]);

  const columnDefs = useMemo<ColumnDef<DatasetRow>[]>(
    () =>
      columns.map((col) => {
        const inferredType = metadataByColumn?.[col]?.inferredType ?? "string";
        return {
          id: col,
          accessorFn: (row) => row[col],
          header: col,
          filterFn: queryGridColumnFilterFn,
          sortingFn: createQueryGridSortingFn(inferredType, locale),
          cell: ({ getValue }) => (
            <TableCell
              value={getValue<CellValue | undefined>()}
              inferredType={inferredType}
              locale={locale}
              maxStringLength={maxStringLength}
            />
          ),
        };
      }),
    [columns, metadataByColumn, locale, maxStringLength],
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows as DatasetRow[],
    columns: columnDefs,
    getRowId: getTanStackRowId,
    state: {
      columnVisibility: tanstackVisibility,
      columnFilters: tanstackColumnFilters,
      globalFilter,
      sorting: tanstackSorting,
      pagination,
    },
    onColumnVisibilityChange: (updater) => {
      const resolved =
        typeof updater === "function" ? updater(tanstackVisibility) : updater;
      setInternalVisibility(resolved);
      onColumnVisibilityChange?.(resolved);
    },
    onColumnFiltersChange: (updater) => {
      const resolved =
        typeof updater === "function"
          ? updater(tanstackColumnFilters)
          : updater;
      const nextRules: Record<string, ColumnFilterRule> = {};
      for (const entry of resolved) {
        const rule = entry.value as ColumnFilterRule | undefined;
        if (rule) nextRules[entry.id] = rule;
      }
      setInternalFilters(nextRules);
      onColumnFiltersChange?.(nextRules);
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    },
    onGlobalFilterChange: (updater) => {
      const next =
        typeof updater === "function" ? updater(globalFilter) : updater;
      setGlobalFilter(next);
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    },
    onSortingChange: (updater) => {
      const resolved =
        typeof updater === "function" ? updater(tanstackSorting) : updater;
      const primary = resolved[0];
      const nextSort: SortState | null = primary
        ? { column: primary.id, direction: primary.desc ? "desc" : "asc" }
        : null;
      setInternalSort(nextSort);
      onSortChange?.(nextSort);
      setPagination((prev) => ({ ...prev, pageIndex: 0 }));
    },
    onPaginationChange: setPagination,
    globalFilterFn: (row, _columnId, filterValue) => {
      const query = String(filterValue ?? "");
      if (!query.trim()) return true;
      const visibleIds = row.getVisibleCells().map((cell) => cell.column.id);
      const result = filterRowsByGlobalSearch(
        [{ rowId: row.id, sourceIndex: row.index, row: row.original }],
        query,
        columns,
        { columns: visibleIds },
      );
      return result.matchCount > 0;
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const visibleLeafColumns = table.getVisibleLeafColumns();
  const filteredRowCount = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const clampedPageIndex = Math.min(
    Math.max(0, pagination.pageIndex),
    pageCount - 1,
  );

  useEffect(() => {
    if (clampedPageIndex !== pagination.pageIndex) {
      setPagination((prev) => ({ ...prev, pageIndex: clampedPageIndex }));
    }
  }, [clampedPageIndex, pagination.pageIndex]);

  const handleRemoveColumnFilter = (column: string) => {
    const next = { ...filterRules };
    delete next[column];
    setInternalFilters(next);
    onColumnFiltersChange?.(next);
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  };

  const handleClearColumnFilters = () => {
    setInternalFilters({});
    onColumnFiltersChange?.({});
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  };

  const handleClearAllFilters = () => {
    setGlobalFilter("");
    handleClearColumnFilters();
  };

  const handleClearSort = () => {
    setInternalSort(null);
    onSortChange?.(null);
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  };

  if (visibleLeafColumns.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface p-6 text-center text-sm text-muted">
        No visible columns selected.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <TableSearchBar
        value={globalFilter}
        onChange={(next) => {
          setGlobalFilter(next);
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        matchCount={filteredRowCount}
        totalRows={rows.length}
      />

      <ActiveFiltersBar
        searchQuery={globalFilter}
        columnFilters={filterRules}
        sortState={sortState}
        onClearSearch={() => {
          setGlobalFilter("");
          setPagination((prev) => ({ ...prev, pageIndex: 0 }));
        }}
        onRemoveColumnFilter={handleRemoveColumnFilter}
        onClearColumnFilters={handleClearColumnFilters}
        onClearAllFilters={handleClearAllFilters}
        onClearSort={handleClearSort}
      />

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-background text-muted">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : "none"
                      }
                      className="whitespace-nowrap px-3 py-2 font-semibold"
                    >
                      {header.isPlaceholder ? null : (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="flex items-center gap-1.5 text-left hover:text-primary"
                        >
                          <span>
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                          </span>
                          <span
                            aria-hidden="true"
                            className="font-mono text-[11px]"
                          >
                            {sorted === "asc"
                              ? "↑"
                              : sorted === "desc"
                                ? "↓"
                                : "↕"}
                          </span>
                        </button>
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody className="divide-y divide-border bg-surface">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleLeafColumns.length}
                  className="px-4 py-8 text-center text-sm text-muted"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  data-row-id={row.id}
                  onClick={onSelectRow ? () => onSelectRow(row.id) : undefined}
                  className={`transition-colors ${
                    onSelectRow ? "cursor-pointer" : ""
                  } ${
                    selectedRowId === row.id
                      ? "bg-accent/10"
                      : "hover:bg-background/60"
                  }`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <FragmentOrCell key={cell.id} cell={cell} />
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <TablePagination
        page={clampedPageIndex}
        pageSize={pagination.pageSize}
        totalFilteredRows={filteredRowCount}
        totalUnfilteredRows={rows.length}
        onPageChange={(nextPage) => table.setPageIndex(nextPage)}
        onPageSizeChange={(nextSize) => table.setPageSize(nextSize)}
      />
    </div>
  );
}

function FragmentOrCell({ cell }: { cell: Cell<DatasetRow, unknown> }) {
  return (
    <td className="whitespace-nowrap px-3 py-2 font-mono text-primary">
      {flexRender(cell.column.columnDef.cell, cell.getContext())}
    </td>
  );
}

export default TanStackDataTable;
