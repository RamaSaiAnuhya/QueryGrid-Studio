import type { ExportColumnScope, ExportFormat } from "../../lib/export/types";

export interface ExportControlsProps {
  filteredRowCount: number;
  totalRowCount: number;
  allColumnCount: number;
  visibleColumnCount: number;
  columnScope: ExportColumnScope;
  onColumnScopeChange: (scope: ExportColumnScope) => void;
  onExport: (format: ExportFormat) => void;
  disabled?: boolean;
}

export function ExportControls({
  filteredRowCount,
  totalRowCount,
  allColumnCount,
  visibleColumnCount,
  columnScope,
  onColumnScopeChange,
  onExport,
  disabled = false,
}: ExportControlsProps) {
  const activeColumnCount =
    columnScope === "all" ? allColumnCount : visibleColumnCount;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs">
      <div className="space-y-1">
        <fieldset className="flex flex-wrap items-center gap-3">
          <legend className="sr-only">Export column scope</legend>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-primary">
            <input
              type="radio"
              name="export-column-scope"
              value="all"
              checked={columnScope === "all"}
              onChange={() => onColumnScopeChange("all")}
              disabled={disabled}
            />
            <span>All columns ({allColumnCount})</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-primary">
            <input
              type="radio"
              name="export-column-scope"
              value="visible"
              checked={columnScope === "visible"}
              onChange={() => onColumnScopeChange("visible")}
              disabled={disabled}
            />
            <span>Visible columns only ({visibleColumnCount})</span>
          </label>
        </fieldset>

        <p className="text-[11px] text-muted">
          Exports {filteredRowCount} of {totalRowCount} dataset rows ·{" "}
          {activeColumnCount} column(s) selected
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || filteredRowCount === 0}
          onClick={() => onExport("csv")}
          className="rounded-md border border-border bg-surface px-3 py-1.5 font-medium text-primary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          Export CSV
        </button>
        <button
          type="button"
          disabled={disabled || filteredRowCount === 0}
          onClick={() => onExport("json")}
          className="rounded-md border border-border bg-surface px-3 py-1.5 font-medium text-primary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          Export JSON
        </button>
      </div>
    </div>
  );
}

export default ExportControls;
