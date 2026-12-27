import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { focusRing } from "../../components/ui/styles";

export interface TablePaginationProps {
  /** 0-indexed current page. */
  page: number;
  pageSize: number;
  /** Number of rows after search & column filters. */
  totalFilteredRows: number;
  /** Optional unfiltered dataset row count for context. */
  totalUnfilteredRows?: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

const pageButtonClass = `inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-primary transition-colors hover:border-border-strong hover:bg-raised disabled:pointer-events-none disabled:opacity-35 ${focusRing}`;

export function TablePagination({
  page,
  pageSize,
  totalFilteredRows,
  totalUnfilteredRows,
  pageSizeOptions = [10, 25, 50, 100, 250, 500, 1000],
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) {
  const safePageSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalFilteredRows / safePageSize));
  const clampedPage = Math.min(Math.max(0, page), totalPages - 1);

  const startRow = totalFilteredRows === 0 ? 0 : clampedPage * safePageSize + 1;
  const endRow = Math.min(totalFilteredRows, (clampedPage + 1) * safePageSize);

  const isFiltered =
    typeof totalUnfilteredRows === "number" &&
    totalUnfilteredRows !== totalFilteredRows;

  const handlePageSizeSelect = (nextSize: number) => {
    onPageSizeChange(nextSize);
    onPageChange(0);
  };

  const isFirst = clampedPage === 0;
  const isLast = clampedPage >= totalPages - 1;

  return (
    <nav
      aria-label="Table pagination"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border bg-raised/40 px-3 py-2.5 sm:px-4"
    >
      <p className="font-mono text-[11px] text-muted">
        <span className="text-primary">
          {startRow}–{endRow}
        </span>{" "}
        of <span className="text-primary">{totalFilteredRows}</span>{" "}
        {isFiltered
          ? "filtered rows"
          : totalFilteredRows === 1
            ? "row"
            : "rows"}
        {isFiltered && (
          <span className="text-faint"> · {totalUnfilteredRows} total</span>
        )}
      </p>

      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1.5 font-mono text-[11px] text-muted">
          <span>Rows</span>
          <select
            aria-label="Rows per page"
            value={safePageSize}
            onChange={(e) => handlePageSizeSelect(Number(e.target.value))}
            className="h-7 rounded-md border border-border bg-surface px-1.5 font-mono text-[11px] text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="First page"
            disabled={isFirst}
            onClick={() => onPageChange(0)}
            className={pageButtonClass}
          >
            <ChevronsLeft size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Previous page"
            disabled={isFirst}
            onClick={() => onPageChange(clampedPage - 1)}
            className={pageButtonClass}
          >
            <ChevronLeft size={14} aria-hidden="true" />
          </button>

          <span className="min-w-17 px-1 text-center font-mono text-[11px] tabular-nums text-muted">
            <span className="text-primary">{clampedPage + 1}</span> /{" "}
            {totalPages}
          </span>

          <button
            type="button"
            aria-label="Next page"
            disabled={isLast}
            onClick={() => onPageChange(clampedPage + 1)}
            className={pageButtonClass}
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Last page"
            disabled={isLast}
            onClick={() => onPageChange(totalPages - 1)}
            className={pageButtonClass}
          >
            <ChevronsRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  );
}

export default TablePagination;
