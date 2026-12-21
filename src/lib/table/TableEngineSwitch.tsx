import type { ComponentProps } from "react";
import type { ColumnFilterRule } from "../../lib/table/columnFilters";
import type { SortState } from "../../lib/table/sortRows";
import { DataTable } from "./DataTable";
import { TanStackDataTable } from "./TanStackDataTable";

export type TableEngine = "custom" | "tanstack";

export interface TableEngineSwitchProps extends Omit<
  ComponentProps<typeof DataTable>,
  "columns"
> {
  engine: TableEngine;
  onEngineChange?: (engine: TableEngine) => void;
  columns: ComponentProps<typeof DataTable>["columns"];
  columnVisibility?: Record<string, boolean>;
  onColumnVisibilityChange?: (visibility: Record<string, boolean>) => void;
  columnFilters?: Record<string, ColumnFilterRule>;
  onColumnFiltersChange?: (filters: Record<string, ColumnFilterRule>) => void;
  sortState?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;
  selectedRowId?: string | null;
  onSelectRow?: (rowId: string) => void;
}

export function TableEngineSwitch({
  engine,
  onEngineChange,
  columnVisibility,
  onColumnVisibilityChange,
  selectedRowId,
  onSelectRow,
  ...tableProps
}: TableEngineSwitchProps) {
  return (
    <div className="space-y-2.5">
      {onEngineChange && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <span className="text-muted">Table engine:</span>
          <div
            role="group"
            aria-label="Table engine selector"
            className="inline-flex rounded-lg border border-border bg-background p-0.5"
          >
            <button
              type="button"
              onClick={() => onEngineChange("custom")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                engine === "custom"
                  ? "bg-surface text-primary shadow-xs"
                  : "text-muted hover:text-primary"
              }`}
            >
              Custom
            </button>
            <button
              type="button"
              onClick={() => onEngineChange("tanstack")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                engine === "tanstack"
                  ? "bg-surface text-primary shadow-xs"
                  : "text-muted hover:text-primary"
              }`}
            >
              TanStack
            </button>
          </div>
        </div>
      )}

      {engine === "tanstack" ? (
        <TanStackDataTable
          {...tableProps}
          columnVisibility={columnVisibility}
          onColumnVisibilityChange={onColumnVisibilityChange}
          selectedRowId={selectedRowId}
          onSelectRow={onSelectRow}
        />
      ) : (
        <DataTable {...tableProps} />
      )}
    </div>
  );
}

export default TableEngineSwitch;
