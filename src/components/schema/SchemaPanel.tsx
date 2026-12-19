import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type { InferredColumnType } from "../../lib/data/inferType";

export interface SchemaPanelProps {
  columns: string[];
  metadataByColumn: Record<string, ColumnMetadata>;
  visibility: Record<string, boolean>;
  onToggleColumn: (column: string) => void;
  onShowAll: () => void;
  onHideAll: () => void;
  onResetDefaults: () => void;
}

const TYPE_BADGE_CLASSES: Record<InferredColumnType, string> = {
  string: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  number: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  boolean: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  date: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  null: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300",
  mixed: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

export function SchemaPanel({
  columns,
  metadataByColumn,
  visibility,
  onToggleColumn,
  onShowAll,
  onHideAll,
  onResetDefaults,
}: SchemaPanelProps) {
  if (columns.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">
        No columns available to inspect.
      </div>
    );
  }

  const visibleCount = columns.filter(
    (col) => visibility[col] !== false,
  ).length;
  const allVisible = visibleCount === columns.length;
  const noneVisible = visibleCount === 0;

  return (
    <section
      aria-label="Dataset schema"
      className="space-y-3 rounded-xl border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-primary">
            Schema &amp; Columns
          </h3>
          <p className="text-xs text-muted">
            {visibleCount} of {columns.length} columns visible
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={allVisible}
            onClick={onShowAll}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            Show all
          </button>
          <button
            type="button"
            disabled={visibleCount <= 1}
            onClick={onHideAll}
            title={
              visibleCount <= 1
                ? "At least one column must stay visible"
                : "Hide all columns except primary fallback"
            }
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            Hide all
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-primary"
          >
            Reset to defaults
          </button>
        </div>
      </div>

      {noneVisible && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200"
        >
          <span>
            All columns are hidden. Restore visibility to inspect rows.
          </span>
          <button
            type="button"
            onClick={onShowAll}
            className="rounded-md bg-amber-600 px-2.5 py-1 font-medium text-white hover:bg-amber-700"
          >
            Restore all columns
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="min-w-full divide-y divide-border text-left text-xs">
          <thead className="bg-background text-muted">
            <tr>
              <th className="px-3 py-2 font-semibold">Column</th>
              <th className="px-3 py-2 font-semibold">Type</th>
              <th className="px-3 py-2 font-semibold">Missing</th>
              <th className="px-3 py-2 font-semibold">Distinct</th>
              <th className="px-3 py-2 font-semibold">Samples</th>
              <th className="px-3 py-2 text-right font-semibold">Visible</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {columns.map((column) => {
              const meta = metadataByColumn[column];
              const isVisible = visibility[column] !== false;
              const isLastVisibleColumn = isVisible && visibleCount === 1;
              const inferredType: InferredColumnType =
                meta?.inferredType ?? "string";

              return (
                <tr key={column} className={isVisible ? "" : "opacity-60"}>
                  <td className="whitespace-nowrap px-3 py-2 font-mono font-medium text-primary">
                    {column}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${TYPE_BADGE_CLASSES[inferredType]}`}
                    >
                      {inferredType}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-muted">
                    {meta ? `${meta.missingCount} / ${meta.totalRows}` : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-muted">
                    {meta ? meta.distinctCount : "—"}
                  </td>
                  <td className="max-w-xs truncate whitespace-nowrap px-3 py-2 font-mono text-muted">
                    {meta && meta.sampleValues.length > 0
                      ? meta.sampleValues
                          .slice(0, 3)
                          .map((v) => String(v))
                          .join(", ")
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={isVisible}
                        disabled={isLastVisibleColumn}
                        onChange={() => onToggleColumn(column)}
                        aria-label={`Toggle visibility for ${column}`}
                        className="h-4 w-4 rounded border-border accent-accent disabled:cursor-not-allowed"
                      />
                      <span className="text-[11px] text-muted">
                        {isLastVisibleColumn
                          ? "Locked"
                          : isVisible
                            ? "Shown"
                            : "Hidden"}
                      </span>
                    </label>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default SchemaPanel;
