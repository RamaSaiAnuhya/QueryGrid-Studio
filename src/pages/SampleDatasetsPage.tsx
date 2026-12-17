export interface SampleDataset {
  id: string;
  name: string;
  description: string;
  format: "CSV" | "JSON" | "TSV";
  rows: string;
  columns: number;
  size: string;
}

interface SampleDatasetsPageProps {
  onSelectSample?: (dataset: SampleDataset) => void;
}

const SAMPLE_DATASETS: SampleDataset[] = [
  {
    id: "sales-2026",
    name: "E-Commerce Sales 2026",
    description:
      "Monthly orders, revenue, product categories, and regional fulfillment metrics.",
    format: "CSV",
    rows: "12,480",
    columns: 11,
    size: "1.4 MB",
  },
  {
    id: "user-analytics",
    name: "Web Traffic & Sessions",
    description:
      "Anonymized visitor sessions, referral sources, bounce rates, and conversion funnels.",
    format: "JSON",
    rows: "8,920",
    columns: 9,
    size: "980 KB",
  },
  {
    id: "inventory-log",
    name: "Warehouse Inventory",
    description:
      "SKU stock levels, reorder thresholds, supplier lead times, and unit costs.",
    format: "TSV",
    rows: "3,250",
    columns: 8,
    size: "410 KB",
  },
];

export function SampleDatasetsPage({
  onSelectSample,
}: SampleDatasetsPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Sample Datasets</h1>
        <p className="mt-1 text-sm text-muted">
          Choose a pre-built dataset to explore QueryGrid Studio right away.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SAMPLE_DATASETS.map((dataset) => (
          <button
            key={dataset.id}
            type="button"
            onClick={() => onSelectSample?.(dataset)}
            className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 text-left transition-all hover:border-accent hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-primary transition-colors group-hover:text-accent">
                  {dataset.name}
                </h2>
                <span className="shrink-0 rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent">
                  {dataset.format}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted">{dataset.description}</p>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
              <span>{dataset.rows} rows</span>
              <span>{dataset.columns} cols</span>
              <span>{dataset.size}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export default SampleDatasetsPage;
