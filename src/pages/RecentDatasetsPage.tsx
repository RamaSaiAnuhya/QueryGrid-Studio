import { PageHeader } from "../components/common/PageHeader";
import { btnSecondary, panel } from "../components/ui/styles";

const RECENT_DATASETS = [
  {
    id: "q4-revenue",
    name: "q4_revenue_report.csv",
    format: "CSV",
    rows: "4,320",
    lastOpened: "2 hours ago",
    size: "520 KB",
  },
  {
    id: "customers-export",
    name: "customers_export.json",
    format: "JSON",
    rows: "1,850",
    lastOpened: "Yesterday",
    size: "340 KB",
  },
  {
    id: "region-metrics",
    name: "region_metrics.tsv",
    format: "TSV",
    rows: "940",
    lastOpened: "3 days ago",
    size: "120 KB",
  },
];

export function RecentDatasetsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace / History"
        title="Recent datasets"
        description="Pick up where you left off. Files you open during a session are listed here for quick reference."
      />

      <div className={`${panel} max-w-4xl overflow-hidden`}>
        <div className="hidden grid-cols-[56px_minmax(0,1fr)_100px_80px_130px_84px] items-center gap-4 border-b border-border bg-raised px-4 py-2.5 font-mono text-[10px] font-medium uppercase tracking-widest text-muted sm:grid">
          <span>Format</span>
          <span>File name</span>
          <span className="text-right">Rows</span>
          <span className="text-right">Size</span>
          <span className="text-right">Last opened</span>
          <span className="text-right">Action</span>
        </div>

        <ul className="divide-y divide-border">
          {RECENT_DATASETS.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors hover:bg-raised/60 sm:grid sm:grid-cols-[56px_minmax(0,1fr)_100px_80px_130px_84px]"
            >
              <span className="flex h-9 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-raised font-mono text-[9.5px] font-semibold uppercase tracking-wide text-muted">
                {item.format}
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-[12.5px] font-medium text-primary">
                  {item.name}
                </p>
                <p className="mt-0.5 font-mono text-[10.5px] text-muted sm:hidden">
                  {item.rows} rows · {item.size} · {item.lastOpened}
                </p>
              </div>

              <span className="hidden text-right font-mono text-[11px] tabular-nums text-muted sm:block">
                {item.rows}
              </span>
              <span className="hidden text-right font-mono text-[11px] text-muted sm:block">
                {item.size}
              </span>
              <span className="hidden text-right font-mono text-[11px] text-muted sm:block">
                {item.lastOpened}
              </span>

              <button
                type="button"
                className={`${btnSecondary} h-8 justify-self-end text-xs`}
              >
                Open
              </button>
            </li>
          ))}
        </ul>

        <p className="border-t border-border bg-raised/40 px-4 py-2.5 text-[11px] text-muted">
          This list is kept for reference only — datasets imported in this
          workspace stay in memory for the current session.
        </p>
      </div>
    </div>
  );
}

export default RecentDatasetsPage;
