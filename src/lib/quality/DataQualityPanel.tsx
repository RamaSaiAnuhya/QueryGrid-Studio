import type {
  DataQualityReport,
  DateValidationPolicy,
  QualityCheckOptions,
  QualityFinding,
  QualitySeverity,
} from "../../lib/quality";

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

const SEVERITY_STYLES: Record<QualitySeverity, string> = {
  error: "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  warning:
    "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  info: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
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

  return (
    <section
      aria-label="Data quality insights"
      className="space-y-4 rounded-xl border border-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-primary">
            Data Quality Insights
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>
              <strong className="font-mono text-primary">
                {report.findings.length}
              </strong>{" "}
              issue(s)
            </span>
            <span>·</span>
            <span className="font-mono text-rose-600 dark:text-rose-400">
              {severityCounts.error} error
            </span>
            <span className="font-mono text-amber-600 dark:text-amber-400">
              {severityCounts.warning} warning
            </span>
            <span className="font-mono text-sky-600 dark:text-sky-400">
              {severityCounts.info} info
            </span>
            <span>·</span>
            <span>
              <strong className="font-mono text-primary">
                {totalAffectedRows}
              </strong>{" "}
              row-finding hit(s)
            </span>
            <span>·</span>
            <span>
              <strong className="font-mono text-primary">
                {report.duplicateRowCount}
              </strong>{" "}
              duplicate row(s)
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 text-muted">
            <span>Date policy</span>
            <select
              value={options.datePolicy}
              onChange={(e) =>
                onChangeOptions({
                  ...options,
                  datePolicy: e.target.value as DateValidationPolicy,
                })
              }
              className="rounded-md border border-border bg-background px-2 py-1 text-primary"
            >
              <option value="strict_iso">Strict ISO</option>
              <option value="lenient_parse">Lenient</option>
              <option value="off">Off</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-muted">
            <input
              type="checkbox"
              checked={options.checkSuspiciousWhitespace ?? true}
              onChange={(e) =>
                onChangeOptions({
                  ...options,
                  checkSuspiciousWhitespace: e.target.checked,
                })
              }
            />
            <span>Whitespace</span>
          </label>

          <label className="flex items-center gap-1.5 text-muted">
            <input
              type="checkbox"
              checked={options.checkInconsistentCategories ?? true}
              onChange={(e) =>
                onChangeOptions({
                  ...options,
                  checkInconsistentCategories: e.target.checked,
                })
              }
            />
            <span>Casing</span>
          </label>
        </div>
      </div>

      {activeFilterLabel && onClearQualityFilter && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-xs">
          <span className="text-primary">
            Table filtered to quality finding:{" "}
            <strong className="font-medium">{activeFilterLabel}</strong>
          </span>
          <button
            type="button"
            onClick={onClearQualityFilter}
            className="rounded border border-border bg-background px-2 py-0.5 font-medium text-primary hover:border-accent"
          >
            Clear filter
          </button>
        </div>
      )}

      {report.duplicateGroups.length > 0 && (
        <div className="space-y-2 rounded-lg border border-border bg-background p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-primary">
              Exact Duplicate Groups (read-only)
            </p>
            {onFilterToRows && (
              <button
                type="button"
                onClick={() => {
                  const allDupIds = Array.from(
                    new Set(report.duplicateGroups.flatMap((g) => g.rowIds)),
                  );
                  onFilterToRows(allDupIds, "All exact duplicate groups");
                }}
                className="rounded border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-primary hover:border-accent"
              >
                Filter table to duplicates
              </button>
            )}
          </div>

          <div className="space-y-2">
            {report.duplicateGroups.map((group) => (
              <div
                key={group.signature}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-border/70 px-2.5 py-1.5 text-xs"
              >
                <span className="text-muted">
                  <strong className="text-primary">{group.count}</strong>{" "}
                  matching rows
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {onFilterToRows && (
                    <button
                      type="button"
                      onClick={() =>
                        onFilterToRows(
                          group.rowIds,
                          `Duplicate group (${group.count} rows)`,
                        )
                      }
                      className="mr-1 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-primary hover:border-accent"
                    >
                      Filter group
                    </button>
                  )}
                  {group.rowIds.map((rowId) => (
                    <button
                      key={rowId}
                      type="button"
                      onClick={() => onInspectRow(rowId)}
                      className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-accent hover:border-accent"
                    >
                      #{rowId}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {report.findings.length === 0 ? (
        <p className="text-xs text-muted">
          No data quality issues detected under the current policy.
        </p>
      ) : (
        <ul className="space-y-2">
          {report.findings.map((finding) => {
            const filterRowIds = getFindingFilterRowIds(finding);
            const examples = getFindingExamples(finding);

            return (
              <li
                key={finding.id}
                className={`rounded-lg border px-3 py-2 text-xs ${SEVERITY_STYLES[finding.severity]}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{finding.title}</span>
                    {finding.column && (
                      <span className="rounded border border-current/25 bg-background/50 px-1.5 py-0.5 font-mono text-[10px]">
                        col: {finding.column}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase">
                    <span>{finding.affectedRowCount} rows</span>
                    <span>·</span>
                    <span>{finding.checkId}</span>
                  </div>
                </div>

                <p className="mt-0.5 opacity-90">{finding.detail}</p>

                {examples.length > 0 && (
                  <p className="mt-1 font-mono text-[11px] opacity-90">
                    Examples:{" "}
                    {examples
                      .slice(0, 4)
                      .map((v) => JSON.stringify(v))
                      .join(", ")}
                  </p>
                )}

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {onFilterToRows && filterRowIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onFilterToRows(filterRowIds, finding.title)
                      }
                      className="rounded border border-current/35 bg-background/70 px-2 py-0.5 text-[10px] font-medium"
                    >
                      Filter table to affected rows ({filterRowIds.length})
                    </button>
                  )}

                  {finding.sampleRowIds?.slice(0, 5).map((rowId) => (
                    <button
                      key={rowId}
                      type="button"
                      onClick={() => onInspectRow(rowId)}
                      className="rounded border border-current/30 bg-background/60 px-1.5 py-0.5 font-mono text-[10px]"
                    >
                      Inspect #{rowId}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default DataQualityPanel;
