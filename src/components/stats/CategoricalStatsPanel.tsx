import { useMemo, useState } from "react";
import type { DatasetRow } from "../../lib/parsers/types";
import {
  calculateCategoricalSummary,
  getCategoricalColumns,
  type CategoricalColumnMetadataLike,
} from "./categoricalStats";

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
    return "";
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
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-primary">
            Categorical Summaries
          </h2>
          <p className="text-xs text-muted">
            Select a string or boolean column to inspect frequency counts over{" "}
            <span className="font-medium text-primary">
              {rows.length.toLocaleString()} filtered{" "}
              {rows.length === 1 ? "row" : "rows"}
            </span>
            {isFiltered
              ? ` (of ${totalRowCount.toLocaleString()} imported).`
              : "."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="categorical-column-select" className="sr-only">
            Select categorical column
          </label>
          <select
            id="categorical-column-select"
            value={effectiveColumnId}
            onChange={(e) => {
              setSelectedColumnId(e.target.value);
              setShowAllValues(false);
            }}
            disabled={categoricalColumns.length === 0}
            className="min-w-52 rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
          >
            <option value="">
              {categoricalColumns.length === 0
                ? "No categorical columns"
                : "Choose a column to inspect..."}
            </option>
            {categoricalColumns.map((col) => (
              <option key={col.columnId} value={col.columnId}>
                {col.columnId} ({col.kind})
              </option>
            ))}
          </select>
        </div>
      </div>

      {!summary ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-3 text-xs text-muted">
          No chart is rendered automatically. Choose a string or boolean column
          above to view its top 5 values, distinct count, and frequencies.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-background/60 p-3">
              <p className="text-[11px] text-muted">Distinct Values</p>
              <p className="mt-1 font-mono text-lg font-semibold text-primary">
                {summary.distinctCount.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-3">
              <p className="text-[11px] text-muted">Most Common</p>
              <p
                className="mt-1 truncate font-mono text-sm font-semibold text-primary"
                title={summary.mostCommonValue ?? "None"}
              >
                {summary.mostCommonValue ?? "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-3">
              <p className="text-[11px] text-muted">Non-Missing</p>
              <p className="mt-1 font-mono text-lg font-semibold text-primary">
                {summary.nonMissingCount.toLocaleString()}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-3">
              <p className="text-[11px] text-muted">Missing / Blank</p>
              <p className="mt-1 font-mono text-lg font-semibold text-muted">
                {summary.missingCount.toLocaleString()}
              </p>
            </div>
          </div>

          {visibleBuckets.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-3 text-xs text-muted">
              All values in this column are missing or blank in the current
              filtered set.
            </p>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-primary">
                  {showAllValues
                    ? `All values (${summary.allValues.length})`
                    : `Top ${Math.min(5, summary.allValues.length)} values`}
                </span>
                {summary.allValues.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllValues((prev) => !prev)}
                    className="rounded-md border border-border bg-background px-2.5 py-1 font-medium text-muted transition-colors hover:text-primary"
                  >
                    {showAllValues
                      ? "Show top 5"
                      : `Show all (${summary.allValues.length})`}
                  </button>
                )}
              </div>

              <div className="space-y-2 rounded-lg border border-border bg-background/40 p-3">
                {visibleBuckets.map((bucket) => (
                  <div key={bucket.value} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-mono text-primary">
                        {bucket.value}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-muted">
                        {bucket.count.toLocaleString()} (
                        {pctFormatter.format(bucket.percentageOfNonMissing)}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-accent transition-all"
                        style={{
                          width: `${Math.max(2, Math.min(100, bucket.percentageOfNonMissing))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default CategoricalStatsPanel;
