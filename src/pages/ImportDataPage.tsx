import { useState } from "react";
import FileUpload from "../components/import/FileUpload";
import PasteDataDialog from "../components/import/PasteDataDialog";
import { useDataset } from "../context/useDataset";

type PreviewMode = "table" | "json";

export function ImportDataPage() {
  const {
    activeDataset,
    hasRawRecords,
    importPhase,
    lastError,
    setDataset,
    recordImportError,
    setImportPhase,
    clearDataset,
  } = useDataset();

  const [isPasteOpen, setIsPasteOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("table");

  const effectivePreviewMode: PreviewMode =
    hasRawRecords && previewMode === "json" ? "json" : "table";

  const previewRows = activeDataset?.rows.slice(0, 5) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary">Import Data</h1>
          <p className="mt-1 text-sm text-muted">
            Upload a .csv or .json file, or paste raw data into the shared
            parser pipeline.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {activeDataset && (
            <button
              type="button"
              onClick={clearDataset}
              className="rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-muted transition-colors hover:bg-background hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Clear Dataset
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsPasteOpen(true)}
            className="rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-primary transition-colors hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Paste Data
          </button>
        </div>
      </div>

      <FileUpload
        onDatasetParsed={setDataset}
        onParseError={recordImportError}
        onPhaseChange={setImportPhase}
      />

      <PasteDataDialog
        isOpen={isPasteOpen}
        onClose={() => setIsPasteOpen(false)}
        onDatasetParsed={setDataset}
        onParseError={recordImportError}
        onPhaseChange={setImportPhase}
      />

      {importPhase === "error" && lastError && activeDataset && (
        <p className="text-xs text-muted">
          Kept previously loaded dataset{" "}
          <span className="font-medium text-primary">
            {activeDataset.sourceName}
          </span>{" "}
          because the latest import failed.
        </p>
      )}

      {activeDataset && (
        <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-primary">
                Active Dataset: {activeDataset.sourceName}
              </h2>
              <p className="text-xs text-muted">
                {activeDataset.format.toUpperCase()} · {activeDataset.rowCount}{" "}
                rows · {activeDataset.columns.length} columns
              </p>
            </div>

            <div className="flex items-center gap-2">
              {hasRawRecords && (
                <div
                  role="group"
                  aria-label="Dataset preview mode"
                  className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewMode("table")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      effectivePreviewMode === "table"
                        ? "bg-surface text-primary shadow-xs"
                        : "text-muted hover:text-primary"
                    }`}
                  >
                    Table
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode("json")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      effectivePreviewMode === "json"
                        ? "bg-surface text-primary shadow-xs"
                        : "text-muted hover:text-primary"
                    }`}
                  >
                    Raw JSON
                  </button>
                </div>
              )}

              {activeDataset.warnings.length > 0 && (
                <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                  {activeDataset.warnings.length} warning(s)
                </span>
              )}
            </div>
          </div>

          {activeDataset.warnings.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-xs text-amber-700 dark:text-amber-300">
              {activeDataset.warnings.map((warning, idx) => (
                <li key={`${activeDataset.sourceName}-${idx}-${warning}`}>
                  {warning}
                </li>
              ))}
            </ul>
          )}

          {effectivePreviewMode === "json" && hasRawRecords ? (
            <pre className="max-h-96 overflow-auto rounded-lg border border-border bg-background p-4 font-mono text-xs text-primary">
              {JSON.stringify(activeDataset.rawRecords?.slice(0, 5), null, 2)}
            </pre>
          ) : (
            activeDataset.columns.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="min-w-full divide-y divide-border text-left text-xs">
                  <thead className="bg-background text-muted">
                    <tr>
                      {activeDataset.columns.map((col) => (
                        <th
                          key={col}
                          className="whitespace-nowrap px-3 py-2 font-semibold"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface">
                    {previewRows.map((row, rowIdx) => (
                      <tr key={rowIdx}>
                        {activeDataset.columns.map((col) => (
                          <td
                            key={col}
                            className="max-w-xs truncate whitespace-nowrap px-3 py-2 font-mono text-primary"
                          >
                            {row[col] === null ? "null" : String(row[col])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </section>
      )}
    </div>
  );
}

export default ImportDataPage;
