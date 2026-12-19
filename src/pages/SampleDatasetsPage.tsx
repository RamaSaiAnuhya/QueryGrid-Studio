import { useState } from "react";
import {
  SAMPLE_DATASETS,
  parseSampleDataset,
  type SampleDatasetDefinition,
} from "../data/sampleDatasets";
import type { ParseError, ParsedDataset } from "../lib/parsers/types";

export interface SampleDatasetsPageProps {
  /** Called with the parsed dataset when a sample loads successfully. */
  onLoadSample?: (dataset: ParsedDataset) => void;
  /** Optional callback for structured parse errors. */
  onParseError?: (error: ParseError) => void;
}

function formatByteEstimate(text: string): string {
  const bytes = new Blob([text]).size;
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function estimateRowCount(sample: SampleDatasetDefinition): number {
  const lines = sample.rawContent.trim().split(/\r?\n/);
  if (sample.format === "csv") {
    return Math.max(0, lines.length - 1);
  }
  try {
    const parsed: unknown = JSON.parse(sample.rawContent);
    return Array.isArray(parsed) ? parsed.length : parsed ? 1 : 0;
  } catch {
    return 0;
  }
}

export function SampleDatasetsPage({
  onLoadSample,
  onParseError,
}: SampleDatasetsPageProps) {
  const [error, setError] = useState<ParseError | null>(null);
  const [lastLoadedId, setLastLoadedId] = useState<string | null>(null);

  const handleSelect = (sample: SampleDatasetDefinition) => {
    setError(null);
    const result = parseSampleDataset(sample);

    if (!result.success) {
      setError(result.error);
      onParseError?.(result.error);
      return;
    }

    setLastLoadedId(sample.id);
    onLoadSample?.(result.data);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Sample Datasets</h1>
        <p className="mt-1 text-sm text-muted">
          Choose a pre-built dataset to run through the same parser pipeline as
          uploaded files.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          <p className="font-semibold">
            Failed to load sample ({error.code})
            {error.line !== undefined ? ` · line ${error.line}` : ""}
          </p>
          <p className="mt-0.5">{error.message}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SAMPLE_DATASETS.map((dataset) => {
          const isSelected = lastLoadedId === dataset.id;
          const rowCount = estimateRowCount(dataset);

          return (
            <button
              key={dataset.id}
              type="button"
              onClick={() => handleSelect(dataset)}
              className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                isSelected
                  ? "border-accent bg-accent/5 shadow-sm"
                  : "border-border bg-surface hover:border-accent hover:shadow-sm"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold text-primary transition-colors group-hover:text-accent">
                    {dataset.name}
                  </h2>
                  <span className="shrink-0 rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-semibold uppercase text-accent">
                    {dataset.format}
                  </span>
                </div>

                <p className="mt-2 text-sm text-muted">{dataset.description}</p>

                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {dataset.edgeCases.slice(0, 3).map((edgeCase) => (
                    <li
                      key={edgeCase}
                      className="rounded-md border border-border bg-background px-2 py-0.5 text-[11px] text-muted"
                    >
                      {edgeCase}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
                <span>{rowCount} rows</span>
                <span>{dataset.fileName}</span>
                <span>{formatByteEstimate(dataset.rawContent)}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default SampleDatasetsPage;
