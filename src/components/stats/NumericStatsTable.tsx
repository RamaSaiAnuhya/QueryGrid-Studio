import type { NumericColumnStats } from "../../components/stats/numericStats";
import { chip, panel } from "../ui/styles";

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

function RangeTrack({
  min,
  max,
  median,
  mean,
}: {
  min: number | null;
  max: number | null;
  median: number | null;
  mean: number | null;
}) {
  if (min === null || max === null) {
    return <span className="font-mono text-[11px] text-faint">—</span>;
  }

  const span = max - min;
  const toPct = (value: number | null): number | null => {
    if (value === null || span <= 0) return null;
    return Math.min(100, Math.max(0, ((value - min) / span) * 100));
  };
  const medianPct = toPct(median);
  const meanPct = toPct(mean);

  return (
    <span
      className="relative block h-1.5 w-28 rounded-full bg-raised"
      role="img"
      aria-label={`Range from ${formatStat(min)} to ${formatStat(max)}; median ${formatStat(median)}, mean ${formatStat(mean)}`}
      title={`min ${formatStat(min)} · max ${formatStat(max)} · median ${formatStat(median)} · mean ${formatStat(mean)}`}
    >
      <span className="absolute inset-y-0 left-0 right-0 rounded-full bg-accent/25" />
      {span <= 0 ? (
        <span className="absolute left-1/2 top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-primary" />
      ) : (
        medianPct !== null && (
          <span
            className="absolute top-1/2 h-3 w-0.5 -translate-y-1/2 bg-primary"
            style={{ left: `${medianPct}%` }}
          />
        )
      )}
      {meanPct !== null && (
        <span
          className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-mark-ink/40 bg-mark"
          style={{ left: `${meanPct}%` }}
        />
      )}
    </span>
  );
}

const thClass =
  "whitespace-nowrap px-3 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted";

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
    <section className={`${panel} overflow-hidden`}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <p className="eyebrow">Statistics / numeric</p>
          <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-primary">
            Numeric distribution
          </h2>
          <p className="mt-0.5 max-w-2xl text-[12px] leading-relaxed text-muted">
            Computed over{" "}
            <span className="font-mono text-primary">
              {filteredRowCount.toLocaleString()} filtered{" "}
              {filteredRowCount === 1 ? "row" : "rows"}
            </span>
            {isFiltered
              ? ` of ${totalRowCount.toLocaleString()} imported.`
              : " — the full imported dataset."}{" "}
            Nulls, blanks and non-finite values are excluded; numeric strings
            are parsed.
          </p>
        </div>

        <span className={chip}>
          {isFiltered ? "Filtered scope" : "Full dataset"}
        </span>
      </header>

      {stats.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs text-muted sm:px-5">
          No numeric columns detected in the active dataset.
        </p>
      ) : (
        <>
          <div className="scroll-slim overflow-x-auto">
            <table className="w-full min-w-max border-collapse text-left text-[12px]">
              <thead className="bg-raised">
                <tr className="border-b border-border">
                  <th scope="col" className={`${thClass} pl-4 sm:pl-5`}>
                    Column
                  </th>
                  <th scope="col" className={thClass}>
                    Spread
                  </th>
                  <th scope="col" className={`${thClass} text-right`}>
                    Count
                  </th>
                  <th scope="col" className={`${thClass} text-right`}>
                    Min
                  </th>
                  <th scope="col" className={`${thClass} text-right`}>
                    Median
                  </th>
                  <th scope="col" className={`${thClass} text-right`}>
                    Mean
                  </th>
                  <th scope="col" className={`${thClass} text-right`}>
                    Max
                  </th>
                  <th scope="col" className={`${thClass} text-right`}>
                    Sum
                  </th>
                  <th
                    scope="col"
                    className={`${thClass} pr-4 text-right sm:pr-5`}
                  >
                    Excluded
                  </th>
                </tr>
              </thead>
              <tbody>
                {stats.map((col) => {
                  const excluded = col.missingCount + col.nonFiniteCount;
                  return (
                    <tr
                      key={col.columnId}
                      className="border-b border-border/70 transition-colors last:border-0 hover:bg-raised/60"
                    >
                      <td className="whitespace-nowrap py-2.5 pl-4 pr-3 font-mono text-[12px] font-medium text-primary sm:pl-5">
                        {col.columnId}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <RangeTrack
                          min={col.min}
                          max={col.max}
                          median={col.median}
                          mean={col.mean}
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-primary">
                        {col.count.toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-primary">
                        {formatStat(col.min)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-primary">
                        {formatStat(col.median)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-primary">
                        {formatStat(col.mean)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-primary">
                        {formatStat(col.max)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-primary">
                        {formatStat(col.sum)}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pl-3 pr-4 text-right font-mono text-[11.5px] tabular-nums text-muted sm:pr-5">
                        {excluded > 0 ? excluded.toLocaleString() : "0"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border bg-raised/40 px-4 py-2 font-mono text-[10px] text-muted sm:px-5">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-1.5 w-5 rounded-full bg-accent/25"
              />
              min → max
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="h-3 w-0.5 bg-primary" />
              median
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2 w-2 rotate-45 border border-mark-ink/40 bg-mark"
              />
              mean
            </span>
          </div>
        </>
      )}
    </section>
  );
}

export default NumericStatsTable;
