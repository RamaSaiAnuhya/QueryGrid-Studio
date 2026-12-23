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

  return (
    <div
      aria-label="Dataset summary metrics"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted">
            Total Imported Records
          </span>
          <span className="rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-muted">
            Full dataset
          </span>
        </div>
        <p className="mt-2 font-mono text-2xl font-semibold text-primary">
          {numberFormatter.format(totalRecords)}
        </p>
        <p className="mt-1 text-[11px] text-muted">
          Imported rows before filtering
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted">Total Columns</span>
          <span className="rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-muted">
            Full dataset
          </span>
        </div>
        <p className="mt-2 font-mono text-2xl font-semibold text-primary">
          {numberFormatter.format(totalColumns)}
        </p>
        <p className="mt-1 text-[11px] text-muted">
          Schema fields in active source
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted">
            Matching Records
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide ${
              isFiltered
                ? "border-accent/40 bg-accent/10 text-accent"
                : "border-border bg-background text-muted"
            }`}
          >
            Filtered view
          </span>
        </div>
        <p className="mt-2 font-mono text-2xl font-semibold text-primary">
          {numberFormatter.format(safeMatches)}
        </p>
        <p className="mt-1 text-[11px] text-muted">
          {isFiltered
            ? `Subset of ${numberFormatter.format(denominator)} records`
            : "No active subset reduction"}
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted">Match Rate</span>
          <span
            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide ${
              isFiltered
                ? "border-accent/40 bg-accent/10 text-accent"
                : "border-border bg-background text-muted"
            }`}
          >
            Filtered view
          </span>
        </div>
        <p className="mt-2 font-mono text-2xl font-semibold text-primary">
          {matchRateLabel}
        </p>
        <p className="mt-1 text-[11px] text-muted">
          {numberFormatter.format(safeMatches)} of{" "}
          {numberFormatter.format(denominator)} matching
        </p>
      </div>
    </div>
  );
}

export default DatasetSummaryCards;
