import { useState } from "react";
import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type { InferredColumnType } from "../../lib/data/inferType";
import {
  isFilterRuleActive,
  type ColumnFilterRule,
} from "../../lib/table/columnFilters";
import type { SortState } from "../../lib/table/sortRows";
import { ColumnFilterPopover } from "./ColumnFilterPopover";

export interface TableHeaderProps {
  columns: string[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  enableSorting?: boolean;
  sortState?: SortState | null;
  onToggleSort?: (column: string) => void;
  enableColumnFilters?: boolean;
  columnFilters?: Record<string, ColumnFilterRule>;
  onFilterChange?: (column: string, rule: ColumnFilterRule | null) => void;
}

const TYPE_BADGE_CLASSES: Record<InferredColumnType, string> = {
  string: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  number: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  boolean: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  date: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  null: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300",
  mixed: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

export function TableHeader({
  columns,
  metadataByColumn,
  enableSorting = true,
  sortState = null,
  onToggleSort,
  enableColumnFilters = true,
  columnFilters = {},
  onFilterChange,
}: TableHeaderProps) {
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);

  return (
    <thead className="bg-background text-muted">
      <tr>
        {columns.map((col) => {
          const inferredType: InferredColumnType =
            metadataByColumn?.[col]?.inferredType ?? "string";
          const isSorted = sortState?.column === col;
          const sortDirection = isSorted ? sortState.direction : null;
          const rule = columnFilters[col];
          const isActiveFilter = rule ? isFilterRuleActive(rule) : false;
          const isOpen = openFilterColumn === col;

          return (
            <th
              key={col}
              scope="col"
              aria-sort={
                sortDirection === "asc"
                  ? "ascending"
                  : sortDirection === "desc"
                    ? "descending"
                    : "none"
              }
              className="relative whitespace-nowrap px-3 py-2 font-semibold"
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={!enableSorting || !onToggleSort}
                  onClick={() => onToggleSort?.(col)}
                  className="flex items-center gap-2 text-left transition-colors hover:text-primary disabled:cursor-default"
                >
                  <span>{col}</span>
                  {metadataByColumn?.[col] && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${TYPE_BADGE_CLASSES[inferredType]}`}
                    >
                      {inferredType}
                    </span>
                  )}
                  {enableSorting && onToggleSort && (
                    <span
                      aria-hidden="true"
                      className={`font-mono text-[11px] ${
                        isSorted ? "text-accent" : "text-muted/60"
                      }`}
                    >
                      {sortDirection === "asc"
                        ? "↑"
                        : sortDirection === "desc"
                          ? "↓"
                          : "↕"}
                    </span>
                  )}
                </button>

                {enableColumnFilters && onFilterChange && (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-label={`Filter ${col}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenFilterColumn((prev) =>
                        prev === col ? null : col,
                      );
                    }}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                      isActiveFilter
                        ? "bg-accent/15 text-accent ring-1 ring-accent/40"
                        : "text-muted hover:bg-surface hover:text-primary"
                    }`}
                  >
                    {isActiveFilter ? "Filtered" : "Filter"}
                  </button>
                )}
              </div>

              {enableColumnFilters && onFilterChange && isOpen && (
                <div className="absolute left-2 top-full z-20">
                  <ColumnFilterPopover
                    column={col}
                    columnType={inferredType}
                    rule={rule}
                    onChange={(nextRule) => onFilterChange(col, nextRule)}
                    onClose={() => setOpenFilterColumn(null)}
                  />
                </div>
              )}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}

export default TableHeader;
