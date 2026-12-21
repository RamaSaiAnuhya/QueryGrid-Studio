import {
  formatFilterRuleSummary,
  isFilterRuleActive,
  type ColumnFilterRule,
} from "../../lib/table/columnFilters";
import type { SortState } from "../../lib/table/sortRows";

export interface ActiveFiltersBarProps {
  searchQuery: string;
  columnFilters: Record<string, ColumnFilterRule>;
  sortState?: SortState | null;
  onClearSearch: () => void;
  onRemoveColumnFilter: (column: string) => void;
  onClearColumnFilters: () => void;
  onClearAllFilters: () => void;
  onClearSort?: () => void;
}

export function ActiveFiltersBar({
  searchQuery,
  columnFilters,
  sortState = null,
  onClearSearch,
  onRemoveColumnFilter,
  onClearColumnFilters,
  onClearAllFilters,
  onClearSort,
}: ActiveFiltersBarProps) {
  const trimmedSearch = searchQuery.trim();
  const activeRules = Object.values(columnFilters).filter(isFilterRuleActive);

  const hasSearch = trimmedSearch.length > 0;
  const hasColumnFilters = activeRules.length > 0;
  const hasAnyFilter = hasSearch || hasColumnFilters;
  const hasSort = Boolean(sortState);

  if (!hasAnyFilter && !hasSort) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Active filters and sort"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-accent/5 px-4 py-2 text-xs"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {hasSort && sortState && (
          <span
            title={`Sorted ${sortState.direction === "asc" ? "ascending" : "descending"} by ${sortState.column}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 text-[11px] font-medium text-accent"
          >
            <span>
              Sort: {sortState.column} (
              {sortState.direction === "asc" ? "Ascending" : "Descending"})
            </span>
            {onClearSort && (
              <button
                type="button"
                aria-label={`Clear sort on ${sortState.column}`}
                onClick={onClearSort}
                className="rounded-full px-0.5 leading-none hover:bg-accent/20"
              >
                ×
              </button>
            )}
          </span>
        )}

        {hasSearch && (
          <span
            title={`Global search: ${trimmedSearch}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] text-primary"
          >
            <span className="text-muted">Search:</span>
            <span className="max-w-44 truncate font-medium">
              &ldquo;{trimmedSearch}&rdquo;
            </span>
            <button
              type="button"
              aria-label="Remove global search filter"
              onClick={onClearSearch}
              className="rounded-full px-0.5 leading-none text-muted hover:bg-background hover:text-primary"
            >
              ×
            </button>
          </span>
        )}

        {activeRules.map((rule) => {
          const summary = formatFilterRuleSummary(rule);
          return (
            <span
              key={rule.column}
              title={summary}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] text-primary"
            >
              <span className="max-w-64 truncate">{summary}</span>
              <button
                type="button"
                aria-label={`Remove filter for ${rule.column}`}
                onClick={() => onRemoveColumnFilter(rule.column)}
                className="rounded-full px-0.5 leading-none text-muted hover:bg-background hover:text-primary"
              >
                ×
              </button>
            </span>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {hasColumnFilters && hasSearch && (
          <button
            type="button"
            onClick={onClearColumnFilters}
            className="text-[11px] font-medium text-muted hover:text-primary"
          >
            Clear column filters
          </button>
        )}
        {hasSort && onClearSort && (
          <button
            type="button"
            onClick={onClearSort}
            className="text-[11px] font-medium text-muted hover:text-primary"
          >
            Clear sort
          </button>
        )}
        {hasAnyFilter && (
          <button
            type="button"
            onClick={onClearAllFilters}
            className="text-[11px] font-medium text-accent hover:underline"
          >
            Clear all filters
          </button>
        )}
      </div>
    </div>
  );
}

export default ActiveFiltersBar;
