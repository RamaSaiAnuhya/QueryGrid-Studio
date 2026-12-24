import { useState } from "react";
import { AlertTriangle, ArrowRight } from "lucide-react";
import {
  SAMPLE_DATASETS,
  parseSampleDataset,
  type SampleDatasetDefinition,
} from "../data/sampleDatasets";
import type { ParseError, ParsedDataset } from "../lib/parsers/types";
import { PageHeader } from "../components/common/PageHeader";
import {
  estimateRowCount,
  formatByteEstimate,
} from "../components/samples/sampleMeta";
import { focusRing } from "../components/ui/styles";

export interface SampleDatasetsPageProps {
  /** Called with the parsed dataset when a sample loads successfully. */
  onLoadSample?: (dataset: ParsedDataset) => void;
  /** Optional callback for structured parse errors. */
  onParseError?: (error: ParseError) => void;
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
      <PageHeader
        eyebrow="Workspace / Samples"
        title="Sample datasets"
        description="Deliberately messy files to exercise the workbench: duplicates, mixed date formats, blanks, nested JSON. Each one runs through the same parser as your own uploads."
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
        >
          <AlertTriangle
            size={15}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <div className="min-w-0">
            <p className="font-semibold">
              Failed to load sample
              <span className="font-mono font-normal"> · {error.code}</span>
              {error.line !== undefined ? ` · line ${error.line}` : ""}
            </p>
            <p className="mt-0.5 opacity-90">{error.message}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {SAMPLE_DATASETS.map((dataset) => {
          const isSelected = lastLoadedId === dataset.id;
          const rowCount = estimateRowCount(dataset);

          return (
            <button
              key={dataset.id}
              type="button"
              onClick={() => handleSelect(dataset)}
              aria-label={`Load sample ${dataset.name} (${dataset.format.toUpperCase()}, ${rowCount} rows)`}
              className={`group flex flex-col overflow-hidden rounded-xl border bg-surface text-left transition-colors ${focusRing} ${
                isSelected
                  ? "border-accent ring-1 ring-accent/30"
                  : "border-border hover:border-border-strong"
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border bg-raised/60 px-4 py-2.5">
                <span className="truncate font-mono text-[10.5px] text-muted">
                  {dataset.fileName}
                </span>
                <span className="shrink-0 rounded-sm border border-border bg-surface px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-widest text-primary">
                  {dataset.format}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-primary transition-colors group-hover:text-accent">
                  {dataset.name}
                </h2>
                <p className="mt-1.5 text-pretty text-[13px] leading-relaxed text-muted">
                  {dataset.description}
                </p>

                <div className="mt-4">
                  <p className="eyebrow">What it exercises</p>
                  <ul className="mt-2 space-y-1.5">
                    {dataset.edgeCases.map((edgeCase) => (
                      <li
                        key={edgeCase}
                        className="flex gap-2 text-[12px] leading-snug text-muted"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1 w-1 shrink-0 rounded-[1px] bg-accent"
                        />
                        {edgeCase}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-2.5">
                <span className="font-mono text-[10.5px] text-muted">
                  {rowCount} rows · {formatByteEstimate(dataset.rawContent)}
                </span>
                <span className="inline-flex items-center gap-1 text-[12px] font-medium text-primary transition-colors group-hover:text-accent">
                  {isSelected ? "Loaded — open workbench" : "Load sample"}
                  <ArrowRight
                    size={13}
                    aria-hidden="true"
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default SampleDatasetsPage;
