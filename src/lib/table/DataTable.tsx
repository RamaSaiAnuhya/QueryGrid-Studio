import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { SearchX } from "lucide-react";
import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type { DatasetRow } from "../../lib/parsers/types";
import type {
  DateDisplayFormat,
  TableDensity,
} from "../preferences/preferences";
import {
  applyColumnFilters,
  isFilterRuleActive,
  type ColumnFilterRule,
} from "../../lib/table/columnFilters";
import { filterRowsByGlobalSearch } from "../../lib/table/globalSearch";
import { attachRowIds } from "../../lib/table/rowIdentity";
import {
  cycleSortState,
  sortKeyedRows,
  type SortState,
} from "../../lib/table/sortRows";
import {
  VIRTUAL_OVERSCAN,
  getEstimatedRowHeight,
  getNextFocusedRowIndex,
  getVirtualSpacerHeights,
  shouldVirtualizeRows,
} from "./virtualization";
import { TableHeader } from "./TableHeader";
import { TablePagination } from "./TablePagination";
import { TableRow } from "./TableRow";
import { TableSearchBar } from "./TableSearchBar";
import { ActiveFiltersBar } from "./ActiveFiltersBar";
import { btnSecondary } from "../../components/ui/styles";

export interface DataTableProps {
  columns: string[];
  rows: readonly DatasetRow[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  enableSearch?: boolean;
  searchableColumns?: readonly string[];
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  enableColumnFilters?: boolean;
  columnFilters?: Record<string, ColumnFilterRule>;
  onColumnFiltersChange?: (filters: Record<string, ColumnFilterRule>) => void;
  enableSorting?: boolean;
  sortState?: SortState | null;
  onSortChange?: (nextSort: SortState | null) => void;
  locale?: string;
  dateFormat?: DateDisplayFormat;
  density?: TableDensity;
  maxStringLength?: number;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  selectedRowId?: string | null;
  onSelectRow?: (rowId: string) => void;
  hasExternalFilters?: boolean;
  onClearExternalFilters?: () => void;
  emptyMessage?: string;
}

export function DataTable({
  columns,
  rows,
  metadataByColumn,
  enableSearch = true,
  searchableColumns,
  searchQuery: controlledSearchQuery,
  onSearchQueryChange,
  enableColumnFilters = true,
  columnFilters: controlledColumnFilters,
  onColumnFiltersChange,
  enableSorting = true,
  sortState: controlledSortState,
  onSortChange,
  locale,
  dateFormat,
  density = "comfortable",
  maxStringLength,
  page: controlledPage,
  pageSize: controlledPageSize,
  onPageChange,
  onPageSizeChange,
  selectedRowId = null,
  onSelectRow,
  hasExternalFilters = false,
  onClearExternalFilters,
  emptyMessage = "No rows match the current view.",
}: DataTableProps) {
  const [internalPage, setInternalPage] = useState(0);
  const [internalPageSize, setInternalPageSize] = useState(25);
  const [internalQuery, setInternalQuery] = useState("");
  const [internalFilters, setInternalFilters] = useState<
    Record<string, ColumnFilterRule>
  >({});
  const [internalSort, setInternalSort] = useState<SortState | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const page = controlledPage ?? internalPage;
  const pageSize = controlledPageSize ?? internalPageSize;
  const searchQuery = controlledSearchQuery ?? internalQuery;
  const columnFilters = controlledColumnFilters ?? internalFilters;
  const sortState =
    controlledSortState !== undefined ? controlledSortState : internalSort;

  const setPage = useCallback(
    (nextPage: number) => {
      setInternalPage(nextPage);
      onPageChange?.(nextPage);
    },
    [onPageChange],
  );

  const setPageSize = useCallback(
    (nextSize: number) => {
      setInternalPageSize(nextSize);
      onPageSizeChange?.(nextSize);
    },
    [onPageSizeChange],
  );

  const setSortState = useCallback(
    (nextSort: SortState | null) => {
      setInternalSort(nextSort);
      onSortChange?.(nextSort);
      setPage(0);
    },
    [onSortChange, setPage],
  );

  const handleToggleSort = useCallback(
    (column: string) => {
      setSortState(cycleSortState(sortState, column));
    },
    [sortState, setSortState],
  );

  const handleSearchChange = useCallback(
    (nextQuery: string) => {
      setInternalQuery(nextQuery);
      onSearchQueryChange?.(nextQuery);
      setPage(0);
    },
    [onSearchQueryChange, setPage],
  );

  const setColumnFilters = useCallback(
    (nextFilters: Record<string, ColumnFilterRule>) => {
      setInternalFilters(nextFilters);
      onColumnFiltersChange?.(nextFilters);
      setPage(0);
    },
    [onColumnFiltersChange, setPage],
  );

  const handleColumnFilterChange = useCallback(
    (column: string, rule: ColumnFilterRule | null) => {
      const next = { ...columnFilters };
      if (rule === null) {
        delete next[column];
      } else {
        next[column] = rule;
      }
      setColumnFilters(next);
    },
    [columnFilters, setColumnFilters],
  );

  const handleClearAllFilters = useCallback(() => {
    setInternalQuery("");
    onSearchQueryChange?.("");
    setColumnFilters({});
    setPage(0);
  }, [onSearchQueryChange, setColumnFilters, setPage]);

  const keyedRows = useMemo(() => attachRowIds(rows), [rows]);

  const searchResult = useMemo(
    () =>
      filterRowsByGlobalSearch(keyedRows, searchQuery, columns, {
        columns: searchableColumns,
      }),
    [keyedRows, searchQuery, columns, searchableColumns],
  );

  const filteredRows = useMemo(
    () => applyColumnFilters(searchResult.rows, columnFilters),
    [searchResult.rows, columnFilters],
  );

  const sortedRows = useMemo(
    () =>
      sortKeyedRows(filteredRows, sortState, {
        columnType: sortState
          ? metadataByColumn?.[sortState.column]?.inferredType
          : undefined,
        locale,
        nulls: "last",
      }),
    [filteredRows, sortState, metadataByColumn, locale],
  );

  const activeFilterCount = useMemo(
    () => Object.values(columnFilters).filter(isFilterRuleActive).length,
    [columnFilters],
  );

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const clampedPage = Math.min(Math.max(0, page), totalPages - 1);

  const pageRows = useMemo(() => {
    const start = clampedPage * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, clampedPage, pageSize]);

  const isVirtualized = shouldVirtualizeRows(pageRows.length);
  const estimatedRowHeight = getEstimatedRowHeight(density);

  // eslint-disable-next-line react-hooks/incompatible-library
  const rowVirtualizer = useVirtualizer({
    count: isVirtualized ? pageRows.length : 0,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => estimatedRowHeight,
    overscan: VIRTUAL_OVERSCAN,
  });

  // Reset scroll offset when paging or filtering shrinks/changes the current slice.
  useEffect(() => {
    if (isVirtualized && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [clampedPage, pageSize, isVirtualized]);

  useEffect(() => {
    if (isVirtualized) {
      rowVirtualizer.measure();
    }
  }, [density, isVirtualized, rowVirtualizer]);

  const activeTabStopIndex = useMemo(() => {
    if (pageRows.length === 0) return -1;
    if (!selectedRowId) return 0;
    const found = pageRows.findIndex((item) => item.rowId === selectedRowId);
    return found >= 0 ? found : 0;
  }, [pageRows, selectedRowId]);

  const handleNavigateRow = useCallback(
    (currentIndex: number, key: string) => {
      const nextIndex = getNextFocusedRowIndex(
        currentIndex,
        key,
        pageRows.length,
      );
      if (nextIndex === null) return;

      if (isVirtualized) {
        rowVirtualizer.scrollToIndex(nextIndex, { align: "auto" });
      }

      const focusTarget = (attemptsLeft: number) => {
        const container = scrollContainerRef.current;
        if (!container) return;
        const target = container.querySelector<HTMLTableRowElement>(
          `tr[data-row-index="${nextIndex}"]`,
        );
        if (target) {
          target.focus();
          return;
        }
        if (attemptsLeft > 0) {
          window.requestAnimationFrame(() => focusTarget(attemptsLeft - 1));
        }
      };

      window.requestAnimationFrame(() => focusTarget(3));
    },
    [pageRows.length, isVirtualized, rowVirtualizer],
  );

  if (columns.length === 0 && rows.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center">
        <p className="text-[13px] font-medium text-primary">
          This dataset is empty
        </p>
        <p className="mt-1 text-pretty text-[12px] text-muted">
          {emptyMessage}
        </p>
      </div>
    );
  }

  if (columns.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
        No visible columns selected.
      </div>
    );
  }

  const hasSearch = searchQuery.trim().length > 0;
  const hasFilters = activeFilterCount > 0 || hasExternalFilters;
  const hasActiveViewFilters = hasSearch || hasFilters;

  const emptyStateTitle =
    hasSearch && hasFilters
      ? "No rows match your search and filters"
      : hasSearch
        ? `No rows match "${searchQuery.trim()}"`
        : hasFilters
          ? "No rows match the active filters"
          : "This dataset is empty";

  const emptyStateDescription =
    hasSearch && hasFilters
      ? "Try a broader search term or remove one or more active filters."
      : hasSearch
        ? "Check for typos or clear the search query to view all rows."
        : hasFilters
          ? "Adjust or clear the active column, advanced, or quality filters."
          : emptyMessage;

  const emptyResetLabel =
    hasSearch && hasFilters
      ? "Reset search & filters"
      : hasSearch
        ? "Clear search"
        : "Clear filters";

  const virtualItems = isVirtualized ? rowVirtualizer.getVirtualItems() : [];
  const { paddingTop, paddingBottom } = isVirtualized
    ? getVirtualSpacerHeights(virtualItems, rowVirtualizer.getTotalSize())
    : { paddingTop: 0, paddingBottom: 0 };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      {enableSearch && (
        <TableSearchBar
          value={searchQuery}
          onChange={handleSearchChange}
          matchCount={sortedRows.length}
          totalRows={keyedRows.length}
        />
      )}

      <ActiveFiltersBar
        searchQuery={searchQuery}
        columnFilters={columnFilters}
        sortState={sortState}
        onClearSearch={() => handleSearchChange("")}
        onRemoveColumnFilter={(column) =>
          handleColumnFilterChange(column, null)
        }
        onClearColumnFilters={() => setColumnFilters({})}
        onClearAllFilters={handleClearAllFilters}
        onClearSort={() => setSortState(null)}
      />

      <div
        ref={scrollContainerRef}
        data-virtualized={isVirtualized ? "true" : undefined}
        className={`scroll-slim relative overflow-auto ${
          isVirtualized ? "max-h-[65vh]" : ""
        }`}
      >
        <table className="w-full min-w-full border-collapse text-left text-[12px]">
          <TableHeader
            columns={columns}
            metadataByColumn={metadataByColumn}
            enableSorting={enableSorting}
            sortState={sortState}
            onToggleSort={handleToggleSort}
            enableColumnFilters={enableColumnFilters}
            columnFilters={columnFilters}
            onFilterChange={handleColumnFilterChange}
            showRowNumbers
          />
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-4 py-12 text-center"
                >
                  <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-raised text-muted">
                      <SearchX size={16} aria-hidden="true" />
                    </span>
                    <p className="wrap-break-word text-[13px] font-medium text-primary">
                      {emptyStateTitle}
                    </p>
                    <p className="text-pretty text-[12px] text-muted">
                      {emptyStateDescription}
                    </p>
                    {hasActiveViewFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          handleClearAllFilters();
                          onClearExternalFilters?.();
                        }}
                        className={`${btnSecondary} mt-1 h-8 text-xs`}
                      >
                        {emptyResetLabel}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : isVirtualized ? (
              <>
                {paddingTop > 0 && (
                  <tr aria-hidden="true">
                    <td
                      colSpan={columns.length + 1}
                      style={{ height: paddingTop, padding: 0, border: 0 }}
                    />
                  </tr>
                )}
                {virtualItems.map((virtualRow) => {
                  const item = pageRows[virtualRow.index];
                  if (!item) return null;
                  return (
                    <TableRow
                      key={item.rowId}
                      item={item}
                      columns={columns}
                      metadataByColumn={metadataByColumn}
                      locale={locale}
                      dateFormat={dateFormat}
                      density={density}
                      maxStringLength={maxStringLength}
                      isSelected={selectedRowId === item.rowId}
                      onSelectRow={onSelectRow}
                      rowNumber={clampedPage * pageSize + virtualRow.index + 1}
                      rowIndex={virtualRow.index}
                      tabIndex={
                        virtualRow.index === activeTabStopIndex ? 0 : -1
                      }
                      onNavigateRow={handleNavigateRow}
                    />
                  );
                })}
                {paddingBottom > 0 && (
                  <tr aria-hidden="true">
                    <td
                      colSpan={columns.length + 1}
                      style={{ height: paddingBottom, padding: 0, border: 0 }}
                    />
                  </tr>
                )}
              </>
            ) : (
              pageRows.map((item, index) => (
                <TableRow
                  key={item.rowId}
                  item={item}
                  columns={columns}
                  metadataByColumn={metadataByColumn}
                  locale={locale}
                  dateFormat={dateFormat}
                  density={density}
                  maxStringLength={maxStringLength}
                  isSelected={selectedRowId === item.rowId}
                  onSelectRow={onSelectRow}
                  rowNumber={clampedPage * pageSize + index + 1}
                  rowIndex={index}
                  tabIndex={index === activeTabStopIndex ? 0 : -1}
                  onNavigateRow={handleNavigateRow}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <TablePagination
        page={clampedPage}
        pageSize={pageSize}
        totalFilteredRows={sortedRows.length}
        totalUnfilteredRows={keyedRows.length}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />
    </div>
  );
}

export default DataTable;
