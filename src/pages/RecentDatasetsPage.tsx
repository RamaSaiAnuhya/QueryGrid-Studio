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
      <div>
        <h1 className="text-2xl font-bold text-primary">Recent Datasets</h1>
        <p className="mt-1 text-sm text-muted">
          Quickly reopen files you worked with recently.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-150 text-left text-sm">
            <thead className="border-b border-border bg-background/60 text-xs uppercase text-muted">
              <tr>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Format</th>
                <th className="px-5 py-3 font-medium">Rows</th>
                <th className="px-5 py-3 font-medium">Size</th>
                <th className="px-5 py-3 font-medium">Last Opened</th>
                <th className="px-5 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {RECENT_DATASETS.map((item) => (
                <tr
                  key={item.id}
                  className="transition-colors hover:bg-background/50"
                >
                  <td className="px-5 py-3.5 font-medium text-primary">
                    {item.name}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded-md bg-accent/10 px-2 py-0.5 font-mono text-xs font-semibold text-accent">
                      {item.format}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-muted">{item.rows}</td>
                  <td className="px-5 py-3.5 text-muted">{item.size}</td>
                  <td className="px-5 py-3.5 text-muted">{item.lastOpened}</td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default RecentDatasetsPage;
