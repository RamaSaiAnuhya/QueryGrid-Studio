import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type { InferredColumnType } from "../../lib/data/inferType";
import { TypeTag } from "../common/TypeTag";
import { btnSm, focusRing, panel } from "../ui/styles";

export interface SchemaPanelProps {
  columns: string[];
  metadataByColumn: Record<string, ColumnMetadata>;
  visibility: Record<string, boolean>;
  onToggleColumn: (column: string) => void;
  onShowAll: () => void;
  onHideAll: () => void;
  onResetDefaults: () => void;
}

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
      <div className={`${panel} p-4 text-sm text-muted`}>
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
    <section aria-label="Dataset schema" className={`${panel} overflow-hidden`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <p className="eyebrow">Schema &amp; visibility</p>
          <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-primary">
            Columns in the table
          </h2>
          <p className="mt-0.5 text-[12px] text-muted">
            <span className="font-mono text-primary">{visibleCount}</span> of{" "}
            {columns.length} columns visible — hidden columns stay in the
            dataset for filters and exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={allVisible}
            onClick={onShowAll}
            className={btnSm}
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
                : "Hide all columns except the first"
            }
            className={btnSm}
          >
            Hide all
          </button>
          <button
            type="button"
            onClick={onResetDefaults}
            className={`${btnSm} border-transparent bg-transparent text-muted hover:border-border`}
          >
            Reset defaults
          </button>
        </div>
      </header>

      {noneVisible && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2.5 text-xs text-warning sm:px-5"
        >
          <span>
            All columns are hidden. Restore visibility to inspect rows.
          </span>
          <button
            type="button"
            onClick={onShowAll}
            className={`${btnSm} border-warning/40 text-warning hover:border-warning hover:text-warning`}
          >
            Restore all columns
          </button>
        </div>
      )}

      <div className="scroll-slim overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-left text-[12px]">
          <thead className="bg-raised">
            <tr className="border-b border-border">
              <th
                scope="col"
                className="px-4 py-2.5 font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
              >
                Column
              </th>
              <th
                scope="col"
                className="px-3 py-2.5 font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
              >
                Type
              </th>
              <th
                scope="col"
                className="px-3 py-2.5 font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
              >
                Missing
              </th>
              <th
                scope="col"
                className="px-3 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
              >
                Distinct
              </th>
              <th
                scope="col"
                className="px-3 py-2.5 font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
              >
                Sample values
              </th>
              <th
                scope="col"
                className="px-4 py-2.5 text-right font-mono text-[10px] font-medium uppercase tracking-widest text-muted"
              >
                In table
              </th>
            </tr>
          </thead>
          <tbody>
            {columns.map((column) => {
              const meta = metadataByColumn[column];
              const isVisible = visibility[column] !== false;
              const isLastVisibleColumn = isVisible && visibleCount === 1;
              const inferredType: InferredColumnType =
                meta?.inferredType ?? "string";
              const missingPct =
                meta && meta.totalRows > 0
                  ? (meta.missingCount / meta.totalRows) * 100
                  : 0;

              return (
                <tr
                  key={column}
                  className={`border-b border-border/70 transition-colors last:border-0 ${
                    isVisible ? "hover:bg-raised/60" : "bg-raised/30"
                  }`}
                >
                  <td
                    className={`whitespace-nowrap px-4 py-2.5 font-mono text-[12px] font-medium ${
                      isVisible
                        ? "text-primary"
                        : "text-muted line-through decoration-border-strong"
                    }`}
                  >
                    {column}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <TypeTag type={inferredType} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span className="inline-flex items-center gap-2">
                      <span className="font-mono text-[11.5px] tabular-nums text-muted">
                        {meta
                          ? `${meta.missingCount} / ${meta.totalRows}`
                          : "—"}
                      </span>
                      {meta && meta.missingCount > 0 && (
                        <span
                          aria-hidden="true"
                          className="h-1 w-12 overflow-hidden rounded-full bg-raised"
                        >
                          <span
                            className="block h-full rounded-full bg-warning"
                            style={{
                              width: `${Math.max(2, Math.min(100, missingPct))}%`,
                            }}
                          />
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-muted">
                    {meta ? meta.distinctCount : "—"}
                  </td>
                  <td className="max-w-75 truncate whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-muted">
                    {meta && meta.sampleValues.length > 0
                      ? meta.sampleValues
                          .slice(0, 3)
                          .map((v) => String(v))
                          .join(" · ")
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isVisible}
                      aria-label={`${isVisible ? "Hide" : "Show"} column ${column} in the table`}
                      disabled={isLastVisibleColumn}
                      title={
                        isLastVisibleColumn
                          ? "At least one column must remain visible"
                          : undefined
                      }
                      onClick={() => onToggleColumn(column)}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focusRing} ${
                        isVisible
                          ? "border-accent bg-accent"
                          : "border-border-strong bg-sunken"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-3.5 w-3.5 rounded-full shadow-sm transition-transform duration-150 ${
                          isVisible
                            ? "translate-x-4.5 bg-accent-ink"
                            : "translate-x-0.5 bg-surface"
                        }`}
                      />
                    </button>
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
