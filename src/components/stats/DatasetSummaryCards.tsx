import { formatMatchPercentage } from "./matchRate";

export interface DatasetSummaryCardsProps {
  /** Total records imported into the active dataset. */
  totalRecords: number;
  /** Total columns in the active dataset schema. */
  totalColumns: number;
  /** Records matching the current filter expression. */
  matchingRecords: number;
  /** Baseline row count used for the filter evaluation (defaults to `totalRecords`). */
  evaluatedRecords?: number;
  /** Explicit filter state from parent (falls back to count comparison). */
  isFiltered?: boolean;
}

const numberFormatter = new Intl.NumberFormat();

export function DatasetSummaryCards({
  totalRecords,
  totalColumns,
  matchingRecords,
  evaluatedRecords,
  isFiltered: isFilteredProp,
}: DatasetSummaryCardsProps) {
  const denominator =
    evaluatedRecords !== undefined && Number.isFinite(evaluatedRecords)
      ? Math.max(0, evaluatedRecords)
      : Math.max(0, totalRecords);
  const safeMatches = Number.isFinite(matchingRecords)
    ? Math.max(0, matchingRecords)
    : 0;
  const isFiltered = isFilteredProp ?? safeMatches !== denominator;
  const matchRateLabel = formatMatchPercentage(safeMatches, denominator);
  const matchPercent =
    denominator > 0
      ? Math.min(100, Math.max(0, (safeMatches / denominator) * 100))
      : 0;

  return (
    <section
      aria-label="Dataset summary metrics"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-4"
    >
      <div className="bg-surface px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">Imported records</p>
          <span className="font-mono text-[9.5px] uppercase tracking-widest text-faint">
            Full
          </span>
        </div>
        <p className="mt-1.5 font-mono text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-primary">
          {numberFormatter.format(totalRecords)}
        </p>
        <p className="mt-1.5 text-[11.5px] text-muted">Rows before filtering</p>
      </div>

      <div className="bg-surface px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">Columns</p>
          <span className="font-mono text-[9.5px] uppercase tracking-widest text-faint">
            Schema
          </span>
        </div>
        <p className="mt-1.5 font-mono text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-primary">
          {numberFormatter.format(totalColumns)}
        </p>
        <p className="mt-1.5 text-[11.5px] text-muted">
          Fields in the active source
        </p>
      </div>

      <div className="bg-surface px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">Matching records</p>
          <span
            className={`font-mono text-[9.5px] uppercase tracking-widest ${
              isFiltered ? "text-accent" : "text-faint"
            }`}
          >
            {isFiltered ? "Filtered" : "Full"}
          </span>
        </div>
        <p
          className={`mt-1.5 font-mono text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums ${
            isFiltered ? "text-accent" : "text-primary"
          }`}
        >
          {numberFormatter.format(safeMatches)}
        </p>
        <p className="mt-1.5 text-[11.5px] text-muted">
          {isFiltered
            ? `Subset of ${numberFormatter.format(denominator)} records`
            : "No filter reduction applied"}
        </p>
      </div>

      <div className="bg-surface px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">Match rate</p>
          <span
            className={`font-mono text-[9.5px] uppercase tracking-widest ${
              isFiltered ? "text-accent" : "text-faint"
            }`}
          >
            {isFiltered ? "Filtered" : "Full"}
          </span>
        </div>
        <p className="mt-1.5 font-mono text-[24px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-primary">
          {matchRateLabel}
        </p>
        <div
          className="mt-2 h-1 w-full overflow-hidden rounded-full bg-raised"
          role="img"
          aria-label={`${matchRateLabel} of records match the current filters`}
        >
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              isFiltered ? "bg-accent" : "bg-success"
            }`}
            style={{ width: `${Math.max(2, matchPercent)}%` }}
          />
        </div>
      </div>
    </section>
  );
}

export default DatasetSummaryCards;
