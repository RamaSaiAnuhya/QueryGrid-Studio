import { useEffect, useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown, SearchX } from "lucide-react";
import type { ColumnMetadata } from "../data/columnMetadata";
import type { CellValue, DatasetRow } from "../parsers/types";
import { ActiveFiltersBar } from "../../lib/table/ActiveFiltersBar";
import { CellContent } from "../../lib/table/TableCell";
import { TablePagination } from "../../lib/table/TablePagination";
import { TypeTag } from "../../components/common/TypeTag";
import { isFilterRuleActive, type ColumnFilterRule } from "./columnFilters";
import { filterRowsByGlobalSearch } from "./globalSearch";
import type { SortState } from "./sortRows";
import { TableSearchBar } from "./TableSearchBar";
import {
  createQueryGridSortingFn,
  getTanStackRowId,
  queryGridColumnFilterFn,
} from "./tanstackAdapters";
import { focusRing } from "../../components/ui/styles";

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
            <CellContent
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
      <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
        No visible columns selected.
      </div>
    );
  }

  const hasActiveViewFilters =
    globalFilter.trim().length > 0 ||
    Object.values(filterRules).some(isFilterRuleActive);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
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

      <div className="scroll-slim relative overflow-x-auto">
        <table className="w-full min-w-full border-collapse text-left text-[12px]">
          <thead className="bg-raised">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                <th
                  scope="col"
                  className="w-10 border-b border-border px-2 py-2"
                >
                  <span className="sr-only">Row number</span>
                </th>
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const colId = header.column.id;
                  const type =
                    metadataByColumn?.[colId]?.inferredType ?? "string";
                  const isNumeric = type === "number";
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
                      className="whitespace-nowrap border-b border-border px-3 py-0 font-normal"
                    >
                      {header.isPlaceholder ? null : (
                        <div
                          className={`flex items-center gap-1.5 py-2 ${
                            isNumeric ? "justify-end" : ""
                          }`}
                        >
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className={`group/sort flex items-center gap-1.5 rounded ${focusRing}`}
                          >
                            <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-muted transition-colors group-hover/sort:text-primary">
                              {flexRender(
                                header.column.columnDef.header,
                                header.getContext(),
                              )}
                            </span>
                            <TypeTag type={type} />
                            <span
                              aria-hidden="true"
                              className={`inline-flex ${
                                sorted ? "text-accent" : "text-faint/70"
                              }`}
                            >
                              {sorted === "asc" ? (
                                <ArrowUp size={12} />
                              ) : sorted === "desc" ? (
                                <ArrowDown size={12} />
                              ) : (
                                <ChevronsUpDown
                                  size={12}
                                  className="opacity-0 transition-opacity group-hover/sort:opacity-100"
                                />
                              )}
                            </span>
                          </button>
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleLeafColumns.length + 1}
                  className="px-4 py-12 text-center"
                >
                  <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-raised text-muted">
                      <SearchX size={16} aria-hidden="true" />
                    </span>
                    <p className="text-[13px] font-medium text-primary">
                      {hasActiveViewFilters
                        ? "No rows match this view"
                        : "Nothing to show"}
                    </p>
                    <p className="text-pretty text-[12px] text-muted">
                      {hasActiveViewFilters
                        ? "Try a broader search or remove one of the active column filters."
                        : emptyMessage}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row, rowIndex) => {
                const isSelected = selectedRowId === row.id;
                const rowNumber =
                  clampedPageIndex * pagination.pageSize + rowIndex + 1;
                return (
                  <tr
                    key={row.id}
                    data-row-id={row.id}
                    data-selected={isSelected ? "true" : undefined}
                    tabIndex={onSelectRow ? 0 : undefined}
                    onClick={
                      onSelectRow ? () => onSelectRow(row.id) : undefined
                    }
                    onKeyDown={(event) => {
                      if (!onSelectRow) return;
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onSelectRow(row.id);
                      }
                    }}
                    className={`group/row border-b border-border/60 transition-colors last:border-0 focus-visible:-outline-offset-2 ${
                      onSelectRow ? "cursor-pointer" : ""
                    } ${
                      isSelected
                        ? "bg-mark/25 dark:bg-mark/10"
                        : "hover:bg-raised"
                    }`}
                  >
                    <td
                      aria-hidden="true"
                      className={`w-10 border-r px-2 py-2 text-right align-middle font-mono text-[10.5px] tabular-nums transition-colors ${
                        isSelected
                          ? "border-mark bg-mark font-semibold text-mark-ink"
                          : "border-border/60 text-faint group-hover/row:text-muted"
                      }`}
                    >
                      {rowNumber}
                    </td>
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className="whitespace-nowrap px-3 py-2 font-mono text-[12px] leading-5"
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })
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

export default TanStackDataTable;
