import { ShieldCheck } from "lucide-react";
import type {
  DataQualityReport,
  DateValidationPolicy,
  QualityCheckOptions,
  QualityFinding,
  QualitySeverity,
} from "../../lib/quality";
import { btnSm, btnXs, panel, selectBase } from "../../components/ui/styles";

export interface DataQualityPanelProps {
  report: DataQualityReport;
  options: QualityCheckOptions;
  onChangeOptions: (next: QualityCheckOptions) => void;
  onInspectRow: (rowId: string) => void;
  /** Optional: scope the main table view to all rows affected by a finding. */
  onFilterToRows?: (rowIds: string[], findingTitle: string) => void;
  activeFilterLabel?: string | null;
  onClearQualityFilter?: () => void;
}

const SEVERITY_META: Record<
  QualitySeverity,
  { label: string; dot: string; text: string }
> = {
  error: { label: "Error", dot: "bg-danger", text: "text-danger" },
  warning: { label: "Warning", dot: "bg-warning", text: "text-warning" },
  info: { label: "Info", dot: "bg-info", text: "text-info" },
};

function getFindingFilterRowIds(finding: QualityFinding): string[] {
  const metaIds = finding.meta?.affectedRowIds;
  if (Array.isArray(metaIds) && metaIds.every((id) => typeof id === "string")) {
    return metaIds;
  }

  if (finding.checkId === "duplicate_rows") {
    const groups = finding.meta?.groups;
    if (Array.isArray(groups)) {
      const ids = groups.flatMap((group) => {
        if (
          typeof group === "object" &&
          group !== null &&
          Array.isArray((group as { rowIds?: unknown }).rowIds)
        ) {
          return (group as { rowIds: unknown[] }).rowIds.filter(
            (id): id is string => typeof id === "string",
          );
        }
        return [];
      });
      if (ids.length > 0) return Array.from(new Set(ids));
    }
  }

  return finding.sampleRowIds ?? [];
}

function getFindingExamples(finding: QualityFinding): string[] {
  const direct = (finding as QualityFinding & { sampleValues?: unknown })
    .sampleValues;
  if (Array.isArray(direct)) {
    return direct.map((v) => String(v));
  }

  const metaExamples = finding.meta?.sampleValues;
  if (Array.isArray(metaExamples)) {
    return metaExamples.map((v) => String(v));
  }

  const variants = finding.meta?.categoricalVariants;
  if (Array.isArray(variants)) {
    const values: string[] = [];
    for (const entry of variants) {
      if (
        typeof entry === "object" &&
        entry !== null &&
        Array.isArray((entry as { variants?: unknown }).variants)
      ) {
        for (const v of (entry as { variants: Array<{ value?: unknown }> })
          .variants) {
          if (v.value !== undefined) values.push(String(v.value));
        }
      }
    }
    return values;
  }

  return [];
}

export function DataQualityPanel({
  report,
  options,
  onChangeOptions,
  onInspectRow,
  onFilterToRows,
  activeFilterLabel,
  onClearQualityFilter,
}: DataQualityPanelProps) {
  const severityCounts = report.findings.reduce<
    Record<QualitySeverity, number>
  >(
    (acc, finding) => {
      acc[finding.severity] += 1;
      return acc;
    },
    { error: 0, warning: 0, info: 0 },
  );

  const totalAffectedRows = report.findings.reduce(
    (sum, finding) => sum + finding.affectedRowCount,
    0,
  );

  const scoreToneClass =
    report.score >= 80
      ? "bg-success"
      : report.score >= 50
        ? "bg-warning"
        : "bg-danger";

  return (
    <section
      aria-label="Data quality insights"
      className={`${panel} overflow-hidden`}
    >
      <header className="flex flex-col gap-5 border-b border-border p-4 sm:p-5 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
          <div>
            <p className="eyebrow">Health score</p>
            <p className="mt-1.5 font-mono text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-primary">
              {report.score}
              <span className="text-[13px] font-normal tracking-normal text-faint">
                /100
              </span>
            </p>
            <div
              className="mt-2 h-1.5 w-32 overflow-hidden rounded-full bg-raised"
              role="img"
              aria-label={`Quality score ${report.score} out of 100`}
            >
              <div
                className={`h-full rounded-full ${scoreToneClass}`}
                style={{
                  width:
                    report.score > 0
                      ? `${Math.max(2, Math.min(100, report.score))}%`
                      : "0%",
                }}
              />
            </div>
          </div>

          <div className="min-w-0 space-y-2">
            <div>
              <p className="eyebrow">Findings</p>
              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-[11px]">
                <span className="text-primary">
                  <strong className="text-[16px] font-semibold">
                    {report.findings.length}
                  </strong>{" "}
                  {report.findings.length === 1 ? "issue" : "issues"}
                </span>
                {(Object.keys(SEVERITY_META) as QualitySeverity[]).map(
                  (severity) => (
                    <span
                      key={severity}
                      className={`inline-flex items-center gap-1.5 ${SEVERITY_META[severity].text}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-[1px] ${SEVERITY_META[severity].dot}`}
                      />
                      {severityCounts[severity]} {severity}
                    </span>
                  ),
                )}
              </p>
            </div>
            <p className="font-mono text-[11px] text-muted">
              <span
                title="Sum of affected rows across all findings; a single row can appear in multiple findings"
                className="cursor-help underline decoration-dotted underline-offset-2"
              >
                <span className="text-primary">{totalAffectedRows}</span> total
                issue hits
              </span>{" "}
              <span className="text-faint">·</span>{" "}
              <span className="text-primary">{report.duplicateRowCount}</span>{" "}
              duplicate rows <span className="text-faint">·</span>{" "}
              <span className="text-primary">
                {report.duplicateGroups.length}
              </span>{" "}
              exact {report.duplicateGroups.length === 1 ? "group" : "groups"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <label className="flex items-center gap-2 text-muted">
            <span className="eyebrow">Date policy</span>
            <select
              value={options.datePolicy}
              onChange={(e) =>
                onChangeOptions({
                  ...options,
                  datePolicy: e.target.value as DateValidationPolicy,
                })
              }
              className={`${selectBase} h-7 font-mono text-[11px]`}
            >
              <option value="strict_iso">Strict ISO</option>
              <option value="lenient_parse">Lenient</option>
              <option value="off">Off</option>
            </select>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-muted">
            <input
              type="checkbox"
              checked={options.checkSuspiciousWhitespace ?? true}
              onChange={(e) =>
                onChangeOptions({
                  ...options,
                  checkSuspiciousWhitespace: e.target.checked,
                })
              }
              className="h-3.5 w-3.5 rounded border-border accent-accent"
            />
            <span>Whitespace</span>
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 text-muted">
            <input
              type="checkbox"
              checked={options.checkInconsistentCategories ?? true}
              onChange={(e) =>
                onChangeOptions({
                  ...options,
                  checkInconsistentCategories: e.target.checked,
                })
              }
              className="h-3.5 w-3.5 rounded border-border accent-accent"
            />
            <span>Casing</span>
          </label>
        </div>
      </header>

      {activeFilterLabel && onClearQualityFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-accent/25 bg-accent/8 px-4 py-2.5 text-xs sm:px-5">
          <span className="text-primary">
            <span className="eyebrow mr-2 text-accent">Scoped</span>
            Table filtered to quality finding:{" "}
            <strong className="font-medium">{activeFilterLabel}</strong>
          </span>
          <button
            type="button"
            onClick={onClearQualityFilter}
            className={btnSm}
          >
            Clear filter
          </button>
        </div>
      )}

      {report.duplicateGroups.length > 0 && (
        <div className="border-b border-border px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Exact duplicates</p>
              <h3 className="mt-0.5 text-[13px] font-semibold text-primary">
                Duplicate groups{" "}
                <span className="font-normal text-muted">(read-only)</span>
              </h3>
            </div>
            {onFilterToRows && (
              <button
                type="button"
                onClick={() => {
                  const allDupIds = Array.from(
                    new Set(report.duplicateGroups.flatMap((g) => g.rowIds)),
                  );
                  onFilterToRows(allDupIds, "All exact duplicate groups");
                }}
                className={btnSm}
              >
                Filter table to duplicates
              </button>
            )}
          </div>

          <div className="scroll-slim mt-3 max-h-72 overflow-y-auto border-y border-border">
            <ul className="divide-y divide-border">
              {report.duplicateGroups.slice(0, 25).map((group) => {
                const visibleRowIds = group.rowIds.slice(0, 10);
                const hiddenRowIdCount =
                  group.rowIds.length - visibleRowIds.length;
                return (
                  <li
                    key={group.signature}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 pr-1"
                  >
                    <span className="text-xs text-muted">
                      <strong className="font-mono text-primary">
                        {group.count.toLocaleString()}
                      </strong>{" "}
                      matching rows
                    </span>
                    <span className="flex flex-wrap items-center gap-1">
                      {onFilterToRows && (
                        <button
                          type="button"
                          onClick={() =>
                            onFilterToRows(
                              group.rowIds,
                              `Duplicate group (${group.count.toLocaleString()} rows)`,
                            )
                          }
                          className={`${btnXs} mr-1 hover:border-accent hover:text-accent`}
                        >
                          Filter group
                        </button>
                      )}
                      {visibleRowIds.map((rowId) => (
                        <button
                          key={rowId}
                          type="button"
                          onClick={() => onInspectRow(rowId)}
                          className={`${btnXs} hover:border-accent hover:text-accent`}
                        >
                          #{rowId}
                        </button>
                      ))}
                      {hiddenRowIdCount > 0 && (
                        <span className="px-1 font-mono text-[10.5px] text-faint">
                          +{hiddenRowIdCount.toLocaleString()} more
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          {report.duplicateGroups.length > 25 && (
            <p className="mt-2 font-mono text-[11px] text-muted">
              Showing first 25 of{" "}
              {report.duplicateGroups.length.toLocaleString()} duplicate groups.
              Use “Filter table to duplicates” to view all matching rows.
            </p>
          )}
        </div>
      )}

      <div className="p-4 sm:p-5">
        {report.findings.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-success/30 bg-success/10 px-3.5 py-3 text-xs text-success">
            <ShieldCheck size={16} aria-hidden="true" className="shrink-0" />
            No data quality issues detected under the current policy.
          </div>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {report.findings.map((finding) => {
              const filterRowIds = getFindingFilterRowIds(finding);
              const examples = getFindingExamples(finding);
              const severity = SEVERITY_META[finding.severity];

              return (
                <li key={finding.id} className="py-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-[1px] ${severity.dot}`}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[13px] font-medium text-primary">
                            {finding.title}
                          </span>
                          <span
                            className={`font-mono text-[9.5px] font-medium uppercase tracking-widest ${severity.text}`}
                          >
                            {severity.label}
                          </span>
                          {finding.column && (
                            <span className="rounded border border-border bg-raised px-1.5 py-0.5 font-mono text-[10px] text-muted">
                              col: {finding.column}
                            </span>
                          )}
                        </div>

                        <p className="mt-1 text-pretty text-[12px] leading-relaxed text-muted">
                          {finding.detail}
                        </p>

                        {examples.length > 0 && (
                          <p className="mt-1.5 font-mono text-[11px] text-muted">
                            <span className="text-faint">Examples · </span>
                            {examples
                              .slice(0, 4)
                              .map((v) => JSON.stringify(v))
                              .join(", ")}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {onFilterToRows && filterRowIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onFilterToRows(filterRowIds, finding.title)
                              }
                              className={`${btnSm} hover:border-accent hover:text-accent`}
                            >
                              Filter to {filterRowIds.length} affected{" "}
                              {filterRowIds.length === 1 ? "row" : "rows"}
                            </button>
                          )}

                          {finding.sampleRowIds?.slice(0, 5).map((rowId) => (
                            <button
                              key={rowId}
                              type="button"
                              onClick={() => onInspectRow(rowId)}
                              className={btnXs}
                            >
                              Inspect #{rowId}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono">
                      <p className="text-[16px] font-semibold leading-none tabular-nums text-primary">
                        {finding.affectedRowCount.toLocaleString()}
                      </p>
                      <p className="mt-1 text-[9.5px] uppercase tracking-widest text-faint">
                        {finding.affectedRowCount === 1 ? "row" : "rows"}
                      </p>
                      <p className="mt-1 text-[9.5px] uppercase tracking-[0.08em] text-faint">
                        {finding.checkId}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export default DataQualityPanel;
