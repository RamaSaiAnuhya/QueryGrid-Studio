import { useMemo, useState } from "react";
import { SearchX } from "lucide-react";
import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type { DatasetRow } from "../../lib/parsers/types";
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
  maxStringLength?: number;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  selectedRowId?: string | null;
  onSelectRow?: (rowId: string) => void;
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
  maxStringLength,
  page: controlledPage,
  pageSize: controlledPageSize,
  onPageChange,
  onPageSizeChange,
  selectedRowId = null,
  onSelectRow,
  emptyMessage = "No rows match the current view.",
}: DataTableProps) {
  const [internalPage, setInternalPage] = useState(0);
  const [internalPageSize, setInternalPageSize] = useState(25);
  const [internalQuery, setInternalQuery] = useState("");
  const [internalFilters, setInternalFilters] = useState<
    Record<string, ColumnFilterRule>
  >({});
  const [internalSort, setInternalSort] = useState<SortState | null>(null);

  const page = controlledPage ?? internalPage;
  const pageSize = controlledPageSize ?? internalPageSize;
  const searchQuery = controlledSearchQuery ?? internalQuery;
  const columnFilters = controlledColumnFilters ?? internalFilters;
  const sortState =
    controlledSortState !== undefined ? controlledSortState : internalSort;

  const setPage = (nextPage: number) => {
    setInternalPage(nextPage);
    onPageChange?.(nextPage);
  };

  const setPageSize = (nextSize: number) => {
    setInternalPageSize(nextSize);
    onPageSizeChange?.(nextSize);
  };

  const setSortState = (nextSort: SortState | null) => {
    setInternalSort(nextSort);
    onSortChange?.(nextSort);
    setPage(0);
  };

  const handleToggleSort = (column: string) => {
    setSortState(cycleSortState(sortState, column));
  };

  const handleSearchChange = (nextQuery: string) => {
    setInternalQuery(nextQuery);
    onSearchQueryChange?.(nextQuery);
    setPage(0);
  };

  const setColumnFilters = (nextFilters: Record<string, ColumnFilterRule>) => {
    setInternalFilters(nextFilters);
    onColumnFiltersChange?.(nextFilters);
    setPage(0);
  };

  const handleColumnFilterChange = (
    column: string,
    rule: ColumnFilterRule | null,
  ) => {
    const next = { ...columnFilters };
    if (rule === null) {
      delete next[column];
    } else {
      next[column] = rule;
    }
    setColumnFilters(next);
  };

  const handleClearAllFilters = () => {
    setInternalQuery("");
    onSearchQueryChange?.("");
    setColumnFilters({});
    setPage(0);
  };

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

  if (columns.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
        No visible columns selected.
      </div>
    );
  }

  const hasActiveViewFilters =
    searchQuery.trim().length > 0 || activeFilterCount > 0;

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

      <div className="scroll-slim relative overflow-x-auto">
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
                    {hasActiveViewFilters && (
                      <button
                        type="button"
                        onClick={handleClearAllFilters}
                        className={`${btnSecondary} mt-1 h-8 text-xs`}
                      >
                        Reset search &amp; filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              pageRows.map((item, index) => (
                <TableRow
                  key={item.rowId}
                  item={item}
                  columns={columns}
                  metadataByColumn={metadataByColumn}
                  locale={locale}
                  maxStringLength={maxStringLength}
                  isSelected={selectedRowId === item.rowId}
                  onSelectRow={onSelectRow}
                  rowNumber={clampedPage * pageSize + index + 1}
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
