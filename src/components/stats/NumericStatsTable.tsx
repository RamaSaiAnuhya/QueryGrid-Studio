import type { NumericColumnStats } from "../../components/stats/numericStats";

export interface NumericStatsTableProps {
  stats: readonly NumericColumnStats[];
  /** Number of rows in the filtered set used for these calculations. */
  filteredRowCount: number;
  /** Number of rows in the unfiltered dataset (for context). */
  totalRowCount: number;
  isFiltered?: boolean;
}

const numberFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 4,
});

function formatStat(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return numberFormatter.format(value);
}

export function NumericStatsTable({
  stats,
  filteredRowCount,
  totalRowCount,
  isFiltered: isFilteredProp,
}: NumericStatsTableProps) {
  const isFiltered =
    isFilteredProp !== undefined
      ? isFilteredProp
      : filteredRowCount !== totalRowCount;

  return (
    <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-primary">
            Numeric Column Statistics
          </h2>
          <p className="text-xs text-muted">
            Calculated from the{" "}
            <span className="font-medium text-primary">
              {filteredRowCount.toLocaleString()} filtered{" "}
              {filteredRowCount === 1 ? "row" : "rows"}
            </span>
            {isFiltered
              ? ` (out of ${totalRowCount.toLocaleString()} imported rows).`
              : " (matches full imported dataset)."}{" "}
            Nulls, blanks, and non-finite values are excluded; numeric strings
            are parsed.
          </p>
        </div>

        <span className="rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-accent">
          Filtered scope
        </span>
      </div>

      {stats.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-3 text-xs text-muted">
          No numeric columns detected in the active dataset.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead className="border-b border-border bg-background/70 font-mono text-[11px] text-muted">
              <tr>
                <th className="px-3 py-2.5 font-medium">Column</th>
                <th className="px-3 py-2.5 text-right font-medium">Count</th>
                <th className="px-3 py-2.5 text-right font-medium">Min</th>
                <th className="px-3 py-2.5 text-right font-medium">Max</th>
                <th className="px-3 py-2.5 text-right font-medium">Mean</th>
                <th className="px-3 py-2.5 text-right font-medium">Median</th>
                <th className="px-3 py-2.5 text-right font-medium">Sum</th>
                <th className="px-3 py-2.5 text-right font-medium">Excluded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {stats.map((col) => {
                const excluded = col.missingCount + col.nonFiniteCount;
                return (
                  <tr
                    key={col.columnId}
                    className="transition-colors hover:bg-background/40"
                  >
                    <td className="px-3 py-2 font-mono font-medium text-primary">
                      {col.columnId}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-primary">
                      {col.count.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-primary">
                      {formatStat(col.min)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-primary">
                      {formatStat(col.max)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-primary">
                      {formatStat(col.mean)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-primary">
                      {formatStat(col.median)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-primary">
                      {formatStat(col.sum)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-muted">
                      {excluded > 0 ? excluded.toLocaleString() : "0"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default NumericStatsTable;
