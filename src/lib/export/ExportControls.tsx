import type { ReactNode } from "react";
import { Braces, FileDown } from "lucide-react";
import type { ExportColumnScope, ExportFormat } from "../../lib/export/types";
import { btnSecondary, panel } from "../../components/ui/styles";

export interface ExportControlsProps {
  filteredRowCount: number;
  totalRowCount: number;
  allColumnCount: number;
  visibleColumnCount: number;
  columnScope: ExportColumnScope;
  onColumnScopeChange: (scope: ExportColumnScope) => void;
  onExport: (format: ExportFormat) => void;
  disabled?: boolean;
  /** Optional view-mode control rendered beside the export buttons. */
  viewToggle?: ReactNode;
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
  viewToggle,
}: ExportControlsProps) {
  const activeColumnCount =
    columnScope === "all" ? allColumnCount : visibleColumnCount;

  const noRows = disabled || filteredRowCount === 0;

  const scopeOptions: Array<{ value: ExportColumnScope; label: string }> = [
    { value: "all", label: `All columns (${allColumnCount})` },
    { value: "visible", label: `Visible only (${visibleColumnCount})` },
  ];

  return (
    <div
      className={`${panel} flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-3 py-2.5 sm:px-4`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="eyebrow">Export view</span>

        <fieldset
          className="flex flex-wrap items-center gap-1"
          aria-label="Export column scope"
        >
          <legend className="sr-only">Export column scope</legend>

          {scopeOptions.map((option) => (
            <label
              key={option.value}
              className={`relative inline-flex h-7 cursor-pointer items-center rounded-md border px-2 text-[11px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background ${
                columnScope === option.value
                  ? "border-primary bg-primary text-background"
                  : "border-border bg-surface text-muted hover:border-border-strong hover:text-primary"
              } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
            >
              <input
                type="radio"
                name="export-column-scope"
                value={option.value}
                checked={columnScope === option.value}
                onChange={() => onColumnScopeChange(option.value)}
                disabled={disabled}
                className="sr-only"
              />
              {option.label}
            </label>
          ))}
        </fieldset>

        <p className="font-mono text-[10.5px] text-muted">
          <span className="text-primary">{filteredRowCount}</span> of{" "}
          {totalRowCount} rows ·{" "}
          <span className="text-primary">{activeColumnCount}</span>{" "}
          {activeColumnCount === 1 ? "column" : "columns"}
        </p>
      </div>

      <div className="flex items-center gap-1.5">
        {viewToggle ? (
          <div className="mr-1 flex items-center gap-1.5">
            {viewToggle}
            <span
              aria-hidden="true"
              className="mx-0.5 hidden h-4 w-px bg-border sm:block"
            />
          </div>
        ) : null}

        <button
          type="button"
          disabled={noRows}
          onClick={() => onExport("csv")}
          className={`${btnSecondary} h-8 text-xs`}
        >
          <FileDown size={14} aria-hidden="true" />
          Export CSV
        </button>
        <button
          type="button"
          disabled={noRows}
          onClick={() => onExport("json")}
          className={`${btnSecondary} h-8 text-xs`}
        >
          <Braces size={14} aria-hidden="true" />
          Export JSON
        </button>
      </div>
    </div>
  );
}

export default ExportControls;
