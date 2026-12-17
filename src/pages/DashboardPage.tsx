import { Link } from "react-router-dom";
import StatCard from "../components/common/StatCard";

const DEMO_STATS = [
  {
    label: "Total records",
    value: "12,480",
    helperText: "Rows loaded in preview",
    badge: "Demo",
  },
  {
    label: "Total columns",
    value: 11,
    helperText: "Detected schema fields",
    badge: "Demo",
  },
  {
    label: "Missing values",
    value: "342",
    helperText: "Null or empty cells",
    badge: "Demo",
  },
  {
    label: "Duplicate rows",
    value: 18,
    helperText: "Exact row matches",
    badge: "Demo",
  },
];

const DEMO_PREVIEW_ROWS = [
  {
    id: "ORD-10421",
    date: "2026-12-01",
    region: "North",
    category: "Electronics",
    units: 4,
    revenue: "$1,280.00",
    status: "Completed",
  },
  {
    id: "ORD-10422",
    date: "2026-12-02",
    region: "South",
    category: "Home Office",
    units: 2,
    revenue: "$460.00",
    status: "Completed",
  },
  {
    id: "ORD-10423",
    date: "2026-12-03",
    region: "West",
    category: "Accessories",
    units: 7,
    revenue: "$215.50",
    status: "Pending",
  },
  {
    id: "ORD-10424",
    date: "2026-12-04",
    region: "East",
    category: "Electronics",
    units: 1,
    revenue: "$899.00",
    status: "Completed",
  },
  {
    id: "ORD-10425",
    date: "2026-12-05",
    region: "North",
    category: "Furniture",
    units: 3,
    revenue: "—",
    status: "Missing value",
  },
];

const SUPPORTED_FORMATS = [
  { ext: ".CSV", label: "Comma-separated values" },
  { ext: ".JSON", label: "JSON arrays / objects" },
  { ext: ".TSV", label: "Tab-separated values" },
];

export function DashboardPage() {
  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="rounded-xl border border-border bg-surface p-6 transition-colors sm:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              Welcome to QueryGrid Studio
            </h1>
            <p className="max-w-2xl text-sm text-muted sm:text-base">
              Import your own files, paste raw structured data, or explore a
              sample dataset to start querying immediately.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/import"
              className="inline-flex items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              Import Data
            </Link>
            <Link
              to="/sample-datasets"
              className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium text-primary transition-colors hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              Browse Samples
            </Link>
          </div>
        </div>
      </section>

      {/* Dataset Summary Cards */}
      <section aria-label="Dataset summary metrics" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-primary">
            Dataset Overview
          </h2>
          <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent">
            Demo Data
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {DEMO_STATS.map((stat) => (
            <StatCard
              key={stat.label}
              label={stat.label}
              value={stat.value}
              helperText={stat.helperText}
              badge={stat.badge}
            />
          ))}
        </div>
      </section>

      {/* Demo Data Preview Table */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface transition-colors">
        <div className="flex flex-col gap-2 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-primary">
              Data Preview
            </h2>
            <p className="text-xs text-muted">
              Showing 5 of 12,480 placeholder rows — clearly labelled demo data
              for workspace layout.
            </p>
          </div>

          <span className="w-fit rounded-md border border-border bg-background px-2.5 py-1 font-mono text-xs text-muted">
            demo_sales_2026.csv
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-170 text-left text-sm">
            <thead className="border-b border-border bg-background/60 text-xs uppercase text-muted">
              <tr>
                <th className="px-5 py-3 font-medium">Order ID</th>
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Region</th>
                <th className="px-5 py-3 font-medium">Category</th>
                <th className="px-5 py-3 text-right font-medium">Units</th>
                <th className="px-5 py-3 text-right font-medium">Revenue</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {DEMO_PREVIEW_ROWS.map((row) => (
                <tr
                  key={row.id}
                  className="transition-colors hover:bg-background/50"
                >
                  <td className="px-5 py-3.5 font-mono text-xs font-medium text-primary">
                    {row.id}
                  </td>
                  <td className="px-5 py-3.5 text-muted">{row.date}</td>
                  <td className="px-5 py-3.5 text-primary">{row.region}</td>
                  <td className="px-5 py-3.5 text-muted">{row.category}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-primary">
                    {row.units}
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-primary">
                    {row.revenue}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        row.status === "Missing value"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : row.status === "Pending"
                            ? "bg-background text-muted"
                            : "bg-accent/10 text-accent"
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Supported Formats Summary */}
      <section className="rounded-xl border border-border bg-surface p-6 transition-colors">
        <h2 className="text-base font-semibold text-primary">
          Supported File Formats
        </h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {SUPPORTED_FORMATS.map((fmt) => (
            <div
              key={fmt.ext}
              className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
            >
              <span className="font-mono font-semibold text-accent">
                {fmt.ext}
              </span>
              <span className="text-muted">{fmt.label}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default DashboardPage;
