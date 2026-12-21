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

export function TablePagination({
  page,
  pageSize,
  totalFilteredRows,
  totalUnfilteredRows,
  pageSizeOptions = [10, 25, 50, 100],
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

  return (
    <nav
      aria-label="Table pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/50 px-4 py-3 text-xs text-muted"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span>
          Showing <strong className="text-primary">{startRow}</strong>–
          <strong className="text-primary">{endRow}</strong> of{" "}
          <strong className="text-primary">{totalFilteredRows}</strong>{" "}
          {isFiltered ? "filtered" : "total"} rows
          {isFiltered && (
            <span className="text-muted/80">
              {" "}
              ({totalUnfilteredRows} total)
            </span>
          )}
        </span>

        <label className="flex items-center gap-1.5">
          <span>Rows per page</span>
          <select
            aria-label="Rows per page"
            value={safePageSize}
            onChange={(e) => handlePageSizeSelect(Number(e.target.value))}
            className="rounded-md border border-border bg-surface px-2 py-1 text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={clampedPage === 0}
          onClick={() => onPageChange(0)}
          className="rounded-md border border-border bg-surface px-2.5 py-1 font-medium text-primary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          First
        </button>
        <button
          type="button"
          disabled={clampedPage === 0}
          onClick={() => onPageChange(clampedPage - 1)}
          className="rounded-md border border-border bg-surface px-2.5 py-1 font-medium text-primary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          Previous
        </button>
        <span className="px-2 font-mono text-primary">
          Page {clampedPage + 1} of {totalPages}
        </span>
        <button
          type="button"
          disabled={clampedPage >= totalPages - 1}
          onClick={() => onPageChange(clampedPage + 1)}
          className="rounded-md border border-border bg-surface px-2.5 py-1 font-medium text-primary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
        </button>
        <button
          type="button"
          disabled={clampedPage >= totalPages - 1}
          onClick={() => onPageChange(totalPages - 1)}
          className="rounded-md border border-border bg-surface px-2.5 py-1 font-medium text-primary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          Last
        </button>
      </div>
    </nav>
  );
}

export default TablePagination;
