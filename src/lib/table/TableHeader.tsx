import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, ChevronsUpDown, ListFilter } from "lucide-react";
import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type { InferredColumnType } from "../../lib/data/inferType";
import {
  isFilterRuleActive,
  type ColumnFilterRule,
} from "../../lib/table/columnFilters";
import type { SortState } from "../../lib/table/sortRows";
import { ColumnFilterPopover } from "./ColumnFilterPopover";
import { TypeTag } from "../../components/common/TypeTag";
import { focusRing } from "../../components/ui/styles";

export interface TableHeaderProps {
  columns: string[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  enableSorting?: boolean;
  sortState?: SortState | null;
  onToggleSort?: (column: string) => void;
  enableColumnFilters?: boolean;
  columnFilters?: Record<string, ColumnFilterRule>;
  onFilterChange?: (column: string, rule: ColumnFilterRule | null) => void;
  /** Renders an empty leading header cell to align with the row-number gutter. */
  showRowNumbers?: boolean;
}

interface OpenFilterState {
  column: string;
  top: number;
  left: number;
}

const POPOVER_WIDTH = 272;
const POPOVER_HEIGHT = 300;
const VIEWPORT_GUTTER = 8;

function getPopoverPosition(trigger: HTMLElement): {
  top: number;
  left: number;
} {
  const rect = trigger.getBoundingClientRect();
  const left = Math.min(
    Math.max(VIEWPORT_GUTTER, rect.left),
    Math.max(
      VIEWPORT_GUTTER,
      window.innerWidth - POPOVER_WIDTH - VIEWPORT_GUTTER,
    ),
  );
  const fitsBelow =
    rect.bottom + POPOVER_HEIGHT + VIEWPORT_GUTTER <= window.innerHeight;
  const fitsAbove = rect.top - POPOVER_HEIGHT - VIEWPORT_GUTTER >= 0;
  const top =
    !fitsBelow && fitsAbove
      ? rect.top - POPOVER_HEIGHT - 6
      : Math.min(
          rect.bottom + 6,
          Math.max(
            VIEWPORT_GUTTER,
            window.innerHeight - POPOVER_HEIGHT - VIEWPORT_GUTTER,
          ),
        );
  return { top, left };
}

export function TableHeader({
  columns,
  metadataByColumn,
  enableSorting = true,
  sortState = null,
  onToggleSort,
  enableColumnFilters = true,
  columnFilters = {},
  onFilterChange,
  showRowNumbers = false,
}: TableHeaderProps) {
  const [openFilter, setOpenFilter] = useState<OpenFilterState | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const handleCloseFilter = useCallback((restoreFocus = false) => {
    setOpenFilter(null);
    if (restoreFocus) {
      const target = triggerRef.current;
      triggerRef.current = null;
      if (target && target.isConnected) {
        window.requestAnimationFrame(() => target.focus());
      }
    }
  }, []);

  useEffect(() => {
    if (!openFilter) return;
    const close = () => handleCloseFilter(false);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [openFilter, handleCloseFilter]);

  return (
    <thead className="sticky top-0 z-10 bg-raised shadow-[0_1px_0_0_var(--color-border)]">
      <tr>
        {showRowNumbers && (
          <th
            scope="col"
            className="w-10 border-b border-border bg-raised px-2 py-2"
          >
            <span className="sr-only">Row number</span>
          </th>
        )}

        {columns.map((col) => {
          const inferredType: InferredColumnType =
            metadataByColumn?.[col]?.inferredType ?? "string";
          const isNumeric = inferredType === "number";
          const isSorted = sortState?.column === col;
          const sortDirection = isSorted ? sortState.direction : null;
          const rule = columnFilters[col];
          const isActiveFilter = rule ? isFilterRuleActive(rule) : false;
          const isOpen = openFilter?.column === col;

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
              className="relative whitespace-nowrap border-b border-border bg-raised px-3 py-0 font-normal"
            >
              <div
                className={`flex items-center gap-1 py-2 ${
                  isNumeric ? "justify-end" : ""
                }`}
              >
                <button
                  type="button"
                  disabled={!enableSorting || !onToggleSort}
                  onClick={() => onToggleSort?.(col)}
                  className={`group/sort flex min-w-0 items-center gap-1.5 rounded text-left disabled:cursor-default ${focusRing}`}
                >
                  <span className="truncate font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-muted transition-colors group-hover/sort:text-primary">
                    {col}
                  </span>

                  <TypeTag type={inferredType} />

                  {enableSorting && onToggleSort && (
                    <span
                      aria-hidden="true"
                      className={`inline-flex transition-opacity ${
                        isSorted ? "text-accent" : "text-faint/70"
                      }`}
                    >
                      {sortDirection === "asc" ? (
                        <ArrowUp size={12} />
                      ) : sortDirection === "desc" ? (
                        <ArrowDown size={12} />
                      ) : (
                        <ChevronsUpDown
                          size={12}
                          className="opacity-55 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/sort:opacity-100"
                        />
                      )}
                    </span>
                  )}
                </button>

                {enableColumnFilters && onFilterChange && (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-label={`Filter ${col}`}
                    data-filter-trigger={col}
                    onMouseDown={(event) => event.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isOpen) {
                        handleCloseFilter(true);
                        return;
                      }
                      triggerRef.current = e.currentTarget;
                      setOpenFilter({
                        column: col,
                        ...getPopoverPosition(e.currentTarget),
                      });
                    }}
                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors ${focusRing} ${
                      isActiveFilter
                        ? "bg-accent/15 text-accent"
                        : "text-faint hover:bg-sunken hover:text-primary"
                    }`}
                  >
                    <ListFilter size={12} aria-hidden="true" />
                    {isActiveFilter && (
                      <span className="sr-only"> (filter active)</span>
                    )}
                  </button>
                )}
              </div>
            </th>
          );
        })}
      </tr>

      {enableColumnFilters &&
        onFilterChange &&
        openFilter &&
        columns.includes(openFilter.column) &&
        createPortal(
          <div
            style={{
              position: "fixed",
              top: openFilter.top,
              left: openFilter.left,
              zIndex: 60,
            }}
          >
            <ColumnFilterPopover
              column={openFilter.column}
              columnType={
                metadataByColumn?.[openFilter.column]?.inferredType ?? "string"
              }
              rule={columnFilters[openFilter.column]}
              onChange={(nextRule) =>
                onFilterChange(openFilter.column, nextRule)
              }
              onClose={() => handleCloseFilter(true)}
            />
          </div>,
          document.body,
        )}
    </thead>
  );
}

export default TableHeader;
