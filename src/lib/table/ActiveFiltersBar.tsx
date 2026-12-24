import { ArrowDownUp, X } from "lucide-react";
import {
  formatFilterRuleSummary,
  isFilterRuleActive,
  type ColumnFilterRule,
} from "../../lib/table/columnFilters";
import type { SortState } from "../../lib/table/sortRows";
import { focusRing } from "../../components/ui/styles";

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

const chipClass =
  "inline-flex items-center gap-1.5 rounded-full border border-border bg-surface py-0.5 pl-2.5 pr-1 font-mono text-[10.5px] leading-4 text-primary";

const chipRemoveClass = `inline-flex h-4 w-4 items-center justify-center rounded-full text-muted transition-colors hover:bg-raised hover:text-primary ${focusRing}`;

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
      className="animate-fade-in flex flex-wrap items-center justify-between gap-2 border-b border-border bg-raised/60 px-3 py-2 text-xs sm:px-4"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {hasSort && sortState && (
          <span
            title={`Sorted ${sortState.direction === "asc" ? "ascending" : "descending"} by ${sortState.column}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 py-0.5 pl-2.5 pr-1 font-mono text-[10.5px] leading-4 text-accent"
          >
            <ArrowDownUp size={11} aria-hidden="true" />
            <span>
              {sortState.column} {sortState.direction === "asc" ? "↑" : "↓"}
            </span>
            {onClearSort && (
              <button
                type="button"
                aria-label={`Clear sort on ${sortState.column}`}
                onClick={onClearSort}
                className={chipRemoveClass}
              >
                <X size={11} aria-hidden="true" />
              </button>
            )}
          </span>
        )}

        {hasSearch && (
          <span title={`Global search: ${trimmedSearch}`} className={chipClass}>
            <span className="font-sans text-muted">Search</span>
            <span className="max-w-44 truncate font-medium">
              &ldquo;{trimmedSearch}&rdquo;
            </span>
            <button
              type="button"
              aria-label="Remove global search filter"
              onClick={onClearSearch}
              className={chipRemoveClass}
            >
              <X size={11} aria-hidden="true" />
            </button>
          </span>
        )}

        {activeRules.map((rule) => {
          const summary = formatFilterRuleSummary(rule);
          return (
            <span key={rule.column} title={summary} className={chipClass}>
              <span className="max-w-64 truncate">{summary}</span>
              <button
                type="button"
                aria-label={`Remove filter for ${rule.column}`}
                onClick={() => onRemoveColumnFilter(rule.column)}
                className={chipRemoveClass}
              >
                <X size={11} aria-hidden="true" />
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
            className={`rounded text-[11px] font-medium text-muted transition-colors hover:text-primary ${focusRing}`}
          >
            Clear column filters
          </button>
        )}
        {hasSort && onClearSort && (
          <button
            type="button"
            onClick={onClearSort}
            className={`rounded text-[11px] font-medium text-muted transition-colors hover:text-primary ${focusRing}`}
          >
            Clear sort
          </button>
        )}
        {hasAnyFilter && (
          <button
            type="button"
            onClick={onClearAllFilters}
            className={`rounded text-[11px] font-semibold text-accent hover:underline ${focusRing}`}
          >
            Clear all filters
          </button>
        )}
      </div>
    </div>
  );
}

export default ActiveFiltersBar;
