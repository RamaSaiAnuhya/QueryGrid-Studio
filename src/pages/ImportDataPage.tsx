import { useMemo, useState } from "react";
import FileUpload from "../components/import/FileUpload";
import PasteDataDialog from "../components/import/PasteDataDialog";
import SchemaPanel from "../components/schema/SchemaPanel";
import { useDataset } from "../context/useDataset";
import { calculateDatasetMetadata } from "../lib/data/columnMetadata";
import type { InferredColumnType } from "../lib/data/inferType";

type PreviewMode = "table" | "json";

const TYPE_BADGE_CLASSES: Record<InferredColumnType, string> = {
  string: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  number: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  boolean: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  date: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  null: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300",
  mixed: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
};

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
  const [visibilityByDataset, setVisibilityByDataset] = useState<
    Record<string, Record<string, boolean>>
  >({});

  const datasetKey = activeDataset
    ? `${activeDataset.sourceName}:${activeDataset.rowCount}:${activeDataset.columns.join("|")}`
    : "";

  const visibility = useMemo<Record<string, boolean>>(() => {
    if (!activeDataset) return {};
    const saved = visibilityByDataset[datasetKey] ?? {};
    const next: Record<string, boolean> = {};
    for (const col of activeDataset.columns) {
      next[col] = saved[col] !== false;
    }
    return next;
  }, [activeDataset, datasetKey, visibilityByDataset]);

  const visibleColumns = useMemo(() => {
    if (!activeDataset) return [];
    const filtered = activeDataset.columns.filter(
      (col) => visibility[col] !== false,
    );
    // Defensive fallback: never leave the table with 0 columns if all were flagged false.
    return filtered.length > 0 ? filtered : activeDataset.columns.slice(0, 1);
  }, [activeDataset, visibility]);

  const metadataByColumn = useMemo(() => {
    if (!activeDataset) return {};
    return calculateDatasetMetadata(activeDataset);
  }, [activeDataset]);

  const leadingZeroColumns = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.columns.filter(
      (col) => metadataByColumn[col]?.typeReport.hasLeadingZeroStrings,
    );
  }, [activeDataset, metadataByColumn]);

  const effectivePreviewMode: PreviewMode =
    hasRawRecords && previewMode === "json" ? "json" : "table";

  const previewRows = activeDataset?.rows.slice(0, 5) ?? [];

  const updateCurrentVisibility = (
    updater: (
      current: Record<string, boolean>,
      cols: string[],
    ) => Record<string, boolean>,
  ) => {
    if (!activeDataset) return;
    setVisibilityByDataset((prev) => {
      const current: Record<string, boolean> = {};
      const saved = prev[datasetKey] ?? {};
      for (const col of activeDataset.columns) {
        current[col] = saved[col] !== false;
      }
      return {
        ...prev,
        [datasetKey]: updater(current, activeDataset.columns),
      };
    });
  };

  const handleToggleColumn = (column: string) => {
    updateCurrentVisibility((current, cols) => {
      const currentlyVisible = current[column] !== false;
      const visibleCount = cols.filter((c) => current[c] !== false).length;
      if (currentlyVisible && visibleCount <= 1) {
        return current;
      }
      return { ...current, [column]: !currentlyVisible };
    });
  };

  const handleShowAll = () => {
    updateCurrentVisibility((_, cols) =>
      Object.fromEntries(cols.map((col) => [col, true])),
    );
  };

  const handleHideAll = () => {
    updateCurrentVisibility((_, cols) => {
      const next: Record<string, boolean> = {};
      cols.forEach((col, idx) => {
        next[col] = idx === 0;
      });
      return next;
    });
  };

  const handleResetDefaults = () => {
    if (!activeDataset) return;
    setVisibilityByDataset((prev) => {
      const next = { ...prev };
      delete next[datasetKey];
      return next;
    });
  };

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
        <>
          <SchemaPanel
            columns={activeDataset.columns}
            metadataByColumn={metadataByColumn}
            visibility={visibility}
            onToggleColumn={handleToggleColumn}
            onShowAll={handleShowAll}
            onHideAll={handleHideAll}
            onResetDefaults={handleResetDefaults}
          />

          <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-primary">
                  Active Dataset: {activeDataset.sourceName}
                </h2>
                <p className="text-xs text-muted">
                  {activeDataset.format.toUpperCase()} ·{" "}
                  {activeDataset.rowCount} rows · {visibleColumns.length} of{" "}
                  {activeDataset.columns.length} columns shown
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

            {leadingZeroColumns.length > 0 && (
              <p className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs text-sky-700 dark:text-sky-300">
                Leading-zero identifiers preserved as strings in:{" "}
                <span className="font-mono font-medium">
                  {leadingZeroColumns.join(", ")}
                </span>
              </p>
            )}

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
              visibleColumns.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="min-w-full divide-y divide-border text-left text-xs">
                    <thead className="bg-background text-muted">
                      <tr>
                        {visibleColumns.map((col) => {
                          const inferredType =
                            metadataByColumn[col]?.inferredType ?? "string";
                          return (
                            <th
                              key={col}
                              className="whitespace-nowrap px-3 py-2 font-semibold"
                            >
                              <div className="flex items-center gap-2">
                                <span>{col}</span>
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${TYPE_BADGE_CLASSES[inferredType]}`}
                                >
                                  {inferredType}
                                </span>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-surface">
                      {previewRows.map((row, rowIdx) => (
                        <tr key={rowIdx}>
                          {visibleColumns.map((col) => (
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
        </>
      )}
    </div>
  );
}

export default ImportDataPage;
