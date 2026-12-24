import { useMemo, useState } from "react";
import type { DatasetRow } from "../../lib/parsers/types";
import {
  calculateCategoricalSummary,
  getCategoricalColumns,
  type CategoricalColumnMetadataLike,
} from "./categoricalStats";
import { TypeTag } from "../common/TypeTag";
import { btnSm, chip, focusRing, panel } from "../ui/styles";

export interface CategoricalStatsPanelProps {
  columns: readonly string[];
  rows: readonly DatasetRow[];
  totalRowCount: number;
  metadataByColumn?: Record<string, CategoricalColumnMetadataLike | undefined>;
}

const pctFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 1,
});

export function CategoricalStatsPanel({
  columns,
  rows,
  totalRowCount,
  metadataByColumn,
}: CategoricalStatsPanelProps) {
  const categoricalColumns = useMemo(
    () => getCategoricalColumns(columns, rows, metadataByColumn),
    [columns, rows, metadataByColumn],
  );

  const [selectedColumnId, setSelectedColumnId] = useState<string>("");
  const [showAllValues, setShowAllValues] = useState(false);

  const effectiveColumnId = useMemo(() => {
    if (
      selectedColumnId &&
      categoricalColumns.some((c) => c.columnId === selectedColumnId)
    ) {
      return selectedColumnId;
    }
    return categoricalColumns[0]?.columnId ?? "";
  }, [selectedColumnId, categoricalColumns]);

  const summary = useMemo(() => {
    if (!effectiveColumnId) return null;
    return calculateCategoricalSummary(rows, effectiveColumnId, {
      metadataByColumn,
      topN: 5,
    });
  }, [rows, effectiveColumnId, metadataByColumn]);

  const visibleBuckets = summary
    ? showAllValues
      ? summary.allValues
      : summary.topValues
    : [];

  const isFiltered = rows.length !== totalRowCount;

  return (
    <section className={`${panel} overflow-hidden`}>
      <header className="space-y-4 border-b border-border px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">Statistics / categorical</p>
            <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-primary">
              Frequency breakdown
            </h2>
            <p className="mt-0.5 max-w-2xl text-[12px] leading-relaxed text-muted">
              Pick a string or boolean column to inspect value frequency over{" "}
              <span className="font-mono text-primary">
                {rows.length.toLocaleString()} filtered{" "}
                {rows.length === 1 ? "row" : "rows"}
              </span>
              {isFiltered
                ? ` of ${totalRowCount.toLocaleString()} imported`
                : ""}
              .
            </p>
          </div>
          <span className={chip}>
            {rows.length.toLocaleString()} {rows.length === 1 ? "row" : "rows"}{" "}
            in scope
          </span>
        </div>

        {categoricalColumns.length > 0 && (
          <div
            role="group"
            aria-label="Categorical column"
            className="flex flex-wrap gap-1.5"
          >
            {categoricalColumns.map((col) => {
              const active = col.columnId === effectiveColumnId;
              return (
                <button
                  key={col.columnId}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSelectedColumnId(col.columnId);
                    setShowAllValues(false);
                  }}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 font-mono text-[11px] transition-colors ${focusRing} ${
                    active
                      ? "border-mark-ink/20 bg-mark font-semibold text-mark-ink"
                      : "border-border bg-surface text-muted hover:border-border-strong hover:text-primary"
                  }`}
                >
                  <TypeTag
                    type={col.kind === "boolean" ? "boolean" : "string"}
                    className={active ? "opacity-80" : ""}
                  />
                  {col.columnId}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {categoricalColumns.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs text-muted sm:px-5">
          No categorical columns detected in this dataset.
        </p>
      ) : !summary ? (
        <p className="px-4 py-6 text-center text-xs text-muted sm:px-5">
          Choose a column above to inspect its value frequencies.
        </p>
      ) : (
        <div className="space-y-5 p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
            <div className="bg-surface px-3 py-2.5">
              <p className="eyebrow">Distinct values</p>
              <p className="mt-1 font-mono text-[20px] font-semibold leading-none tabular-nums text-primary">
                {summary.distinctCount.toLocaleString()}
              </p>
            </div>
            <div className="bg-surface px-3 py-2.5">
              <p className="eyebrow">Most common</p>
              <p
                className="mt-1 truncate font-mono text-[13px] font-semibold leading-5 text-primary"
                title={summary.mostCommonValue ?? "None"}
              >
                {summary.mostCommonValue ?? "—"}
              </p>
            </div>
            <div className="bg-surface px-3 py-2.5">
              <p className="eyebrow">Non-missing</p>
              <p className="mt-1 font-mono text-[20px] font-semibold leading-none tabular-nums text-primary">
                {summary.nonMissingCount.toLocaleString()}
              </p>
            </div>
            <div className="bg-surface px-3 py-2.5">
              <p className="eyebrow">Missing / blank</p>
              <p
                className={`mt-1 font-mono text-[20px] font-semibold leading-none tabular-nums ${
                  summary.missingCount > 0 ? "text-warning" : "text-primary"
                }`}
              >
                {summary.missingCount.toLocaleString()}
              </p>
            </div>
          </div>

          {visibleBuckets.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-4 text-center text-xs text-muted">
              All values in this column are missing or blank in the current
              filtered set.
            </p>
          ) : (
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow">
                  {showAllValues
                    ? `All values (${summary.allValues.length})`
                    : `Top ${Math.min(5, summary.allValues.length)} values`}
                </p>
                {summary.allValues.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllValues((prev) => !prev)}
                    className={btnSm}
                  >
                    {showAllValues
                      ? "Show top 5"
                      : `Show all ${summary.allValues.length}`}
                  </button>
                )}
              </div>

              <ul className="mt-3 space-y-3">
                {visibleBuckets.map((bucket) => (
                  <li key={bucket.value}>
                    <div className="flex items-baseline justify-between gap-3 font-mono text-[11.5px]">
                      <span
                        className="truncate text-primary"
                        title={bucket.value}
                      >
                        {bucket.value}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted">
                        <span className="text-primary">
                          {bucket.count.toLocaleString()}
                        </span>{" "}
                        · {pctFormatter.format(bucket.percentageOfNonMissing)}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-raised">
                      <div
                        className="h-full rounded-sm bg-accent transition-[width] duration-300"
                        style={{
                          width: `${Math.max(2, Math.min(100, bucket.percentageOfNonMissing))}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default CategoricalStatsPanel;
