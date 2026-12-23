import { useMemo, useState } from "react";
import FileUpload from "../components/import/FileUpload";
import PasteDataDialog from "../components/import/PasteDataDialog";
import SchemaPanel from "../components/schema/SchemaPanel";
import { AdvancedFilterPanel } from "../lib/filters/AdvancedFilterPanel";
import {
  TableEngineSwitch,
  type TableEngine,
} from "../lib/table/TableEngineSwitch";
import { useDataset } from "../context/useDataset";
import { calculateDatasetMetadata } from "../lib/data/columnMetadata";
import {
  createEmptyExpression,
  type FilterExpression,
} from "../lib/filters/filterAst";
import {
  evaluateFilterExpression,
  type KeyedRow,
} from "../lib/filters/evaluateFilterAst";
import {
  applyColumnFilters,
  type ColumnFilterRule,
} from "../lib/table/columnFilters";
import type { SortState } from "../lib/table/sortRows";
import { DatasetSummaryCards } from "../components/stats/DatasetSummaryCards";
import { NumericStatsTable } from "../components/stats/NumericStatsTable";
import { calculateDatasetNumericStats } from "../components/stats/numericStats";
import { CategoricalStatsPanel } from "../components/stats/CategoricalStatsPanel";
import type { DatasetRow } from "../lib/parsers/types";
import {
  RowInspectorDrawer,
  type InspectedRowRecord,
} from "../components/inspector/RowInspectorDrawer";
import { attachRowIds } from "../lib/table/rowIdentity";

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
  const [engineByDataset, setEngineByDataset] = useState<
    Record<string, TableEngine>
  >({});
  const [visibilityByDataset, setVisibilityByDataset] = useState<
    Record<string, Record<string, boolean>>
  >({});
  const [filtersByDataset, setFiltersByDataset] = useState<
    Record<string, Record<string, ColumnFilterRule>>
  >({});
  const [astFiltersByDataset, setAstFiltersByDataset] = useState<
    Record<string, FilterExpression>
  >({});
  const [sortByDataset, setSortByDataset] = useState<
    Record<string, SortState | null>
  >({});
  const [selectedRowByDataset, setSelectedRowByDataset] = useState<
    Record<string, string | null>
  >({});

  const datasetKey = activeDataset
    ? `${activeDataset.sourceName}:${activeDataset.rowCount}:${activeDataset.columns.join("|")}`
    : "";

  const tableEngine: TableEngine = activeDataset
    ? (engineByDataset[datasetKey] ?? "custom")
    : "custom";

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
    return filtered.length > 0 ? filtered : activeDataset.columns.slice(0, 1);
  }, [activeDataset, visibility]);

  const columnFilters = useMemo<Record<string, ColumnFilterRule>>(() => {
    if (!activeDataset) return {};
    return filtersByDataset[datasetKey] ?? {};
  }, [activeDataset, datasetKey, filtersByDataset]);

  const filterExpression = useMemo<FilterExpression>(() => {
    if (!activeDataset) return createEmptyExpression("AND");
    return astFiltersByDataset[datasetKey] ?? createEmptyExpression("AND");
  }, [activeDataset, datasetKey, astFiltersByDataset]);

  const sortState = useMemo<SortState | null>(() => {
    if (!activeDataset) return null;
    return sortByDataset[datasetKey] ?? null;
  }, [activeDataset, datasetKey, sortByDataset]);

  const selectedRowId = useMemo<string | null>(() => {
    if (!activeDataset) return null;
    return selectedRowByDataset[datasetKey] ?? null;
  }, [activeDataset, datasetKey, selectedRowByDataset]);

  const metadataByColumn = useMemo(() => {
    if (!activeDataset) return {};
    return calculateDatasetMetadata(activeDataset);
  }, [activeDataset]);

  const keyedRows = useMemo<KeyedRow[]>(() => {
    if (!activeDataset) return [];
    const rowsWithIds = attachRowIds(activeDataset.rows);
    return rowsWithIds.map((entry, index) => ({
      rowId: entry.rowId,
      sourceIndex: entry.sourceIndex ?? index,
      row: entry.row,
    }));
  }, [activeDataset]);

  // 1. Evaluate AST filters over the full dataset first (table applies columnFilters internally).
  const astEvaluation = useMemo(
    () =>
      evaluateFilterExpression(keyedRows, filterExpression, {
        metadataByColumn,
        availableColumns: activeDataset?.columns,
        emptyGroupMatchesAll: true,
      }),
    [keyedRows, filterExpression, metadataByColumn, activeDataset?.columns],
  );

  const astFilteredKeyedRows = useMemo<KeyedRow[]>(
    () => astEvaluation.rows,
    [astEvaluation.rows],
  );

  // 2. Apply legacy column filters on top of AST-filtered rows for unified stats & summary counts.
  const statsFilteredKeyedRows = useMemo<KeyedRow[]>(() => {
    if (!activeDataset) return [];

    if (Object.keys(columnFilters).length === 0) {
      return astFilteredKeyedRows;
    }

    return applyColumnFilters(astFilteredKeyedRows, columnFilters);
  }, [activeDataset, astFilteredKeyedRows, columnFilters]);

  const statsFilteredRows = useMemo<DatasetRow[]>(
    () => statsFilteredKeyedRows.map((entry) => entry.row),
    [statsFilteredKeyedRows],
  );

  const astFilteredRows = useMemo<DatasetRow[]>(
    () => astFilteredKeyedRows.map((entry) => entry.row),
    [astFilteredKeyedRows],
  );

  const hasActiveColumnFilters = Object.keys(columnFilters).length > 0;
  const isFilteredDataset = Boolean(
    activeDataset &&
    (statsFilteredRows.length !== activeDataset.rowCount ||
      hasActiveColumnFilters),
  );

  const numericStats = useMemo(() => {
    if (!activeDataset) return [];
    return calculateDatasetNumericStats(
      statsFilteredRows,
      activeDataset.columns,
      {
        metadataByColumn,
        parseNumericStrings: true,
      },
    );
  }, [activeDataset, statsFilteredRows, metadataByColumn]);

  const leadingZeroColumns = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.columns.filter(
      (col) => metadataByColumn[col]?.typeReport.hasLeadingZeroStrings,
    );
  }, [activeDataset, metadataByColumn]);

  const effectivePreviewMode: PreviewMode =
    hasRawRecords && previewMode === "json" ? "json" : "table";

  // Derive the IDs that are currently visible after AST + legacy column filtering.
  const visibleRowIds = useMemo(() => {
    if (!activeDataset) return new Set<string>();

    const astIds = new Set(astEvaluation.rows.map((entry) => entry.rowId));
    if (Object.keys(columnFilters).length === 0) {
      return astIds;
    }

    const columnFilteredEntries = applyColumnFilters(
      astEvaluation.rows,
      columnFilters,
    );
    return new Set(columnFilteredEntries.map((entry) => entry.rowId));
  }, [activeDataset, astEvaluation.rows, columnFilters]);

  const effectiveSelectedRowId = useMemo(() => {
    if (!activeDataset || selectedRowId === null) return null;
    return visibleRowIds.has(selectedRowId) ? selectedRowId : null;
  }, [activeDataset, selectedRowId, visibleRowIds]);

  const selectedRecord = useMemo<InspectedRowRecord | null>(() => {
    if (!activeDataset || effectiveSelectedRowId === null) return null;
    const match = keyedRows.find(
      (entry) => entry.rowId === effectiveSelectedRowId,
    );
    if (!match) return null;
    return {
      rowId: match.rowId,
      sourceIndex: match.sourceIndex,
      row: match.row,
    };
  }, [activeDataset, keyedRows, effectiveSelectedRowId]);

  const handleCloseInspector = () => {
    if (!activeDataset) return;
    setSelectedRowByDataset((prev) => ({
      ...prev,
      [datasetKey]: null,
    }));
  };

  const handleEngineChange = (nextEngine: TableEngine) => {
    if (!activeDataset) return;
    setEngineByDataset((prev) => ({
      ...prev,
      [datasetKey]: nextEngine,
    }));
  };

  const handleColumnFiltersChange = (
    nextFilters: Record<string, ColumnFilterRule>,
  ) => {
    if (!activeDataset) return;
    setFiltersByDataset((prev) => ({
      ...prev,
      [datasetKey]: nextFilters,
    }));
  };

  const handleExpressionChange = (nextExpression: FilterExpression) => {
    if (!activeDataset) return;
    setAstFiltersByDataset((prev) => ({
      ...prev,
      [datasetKey]: nextExpression,
    }));
  };

  const handleSortChange = (nextSort: SortState | null) => {
    if (!activeDataset) return;
    setSortByDataset((prev) => ({
      ...prev,
      [datasetKey]: nextSort,
    }));
  };

  const handleSelectRow = (rowId: string) => {
    if (!activeDataset) return;
    setSelectedRowByDataset((prev) => ({
      ...prev,
      [datasetKey]: prev[datasetKey] === rowId ? null : rowId,
    }));
  };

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

  const handleColumnVisibilityChange = (next: Record<string, boolean>) => {
    if (!activeDataset) return;
    const hasVisible = activeDataset.columns.some((col) => next[col] !== false);
    if (!hasVisible) return;

    updateCurrentVisibility(() => {
      const normalized: Record<string, boolean> = {};
      for (const col of activeDataset.columns) {
        normalized[col] = next[col] !== false;
      }
      return normalized;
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
    setEngineByDataset((prev) => {
      const next = { ...prev };
      delete next[datasetKey];
      return next;
    });
    setVisibilityByDataset((prev) => {
      const next = { ...prev };
      delete next[datasetKey];
      return next;
    });
    setFiltersByDataset((prev) => {
      const next = { ...prev };
      delete next[datasetKey];
      return next;
    });
    setAstFiltersByDataset((prev) => {
      const next = { ...prev };
      delete next[datasetKey];
      return next;
    });
    setSortByDataset((prev) => {
      const next = { ...prev };
      delete next[datasetKey];
      return next;
    });
    setSelectedRowByDataset((prev) => {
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
          <DatasetSummaryCards
            totalRecords={activeDataset.rowCount}
            totalColumns={activeDataset.columns.length}
            matchingRecords={statsFilteredRows.length}
            evaluatedRecords={activeDataset.rowCount}
          />

          <NumericStatsTable
            stats={numericStats}
            filteredRowCount={statsFilteredRows.length}
            totalRowCount={activeDataset.rowCount}
            isFiltered={isFilteredDataset}
          />

          <CategoricalStatsPanel
            columns={activeDataset.columns}
            rows={statsFilteredRows}
            totalRowCount={activeDataset.rowCount}
            metadataByColumn={metadataByColumn}
          />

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
                  {statsFilteredRows.length} of {activeDataset.rowCount} rows
                  shown · {visibleColumns.length} of{" "}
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
                <div className="space-y-3">
                  <AdvancedFilterPanel
                    columns={activeDataset.columns}
                    metadataByColumn={metadataByColumn}
                    expression={filterExpression}
                    onExpressionChange={handleExpressionChange}
                    legacyColumnFilters={columnFilters}
                    matchedCount={statsFilteredRows.length}
                    totalCount={activeDataset.rowCount}
                    onClearAll={() => handleColumnFiltersChange({})}
                  />

                  <TableEngineSwitch
                    engine={tableEngine}
                    onEngineChange={handleEngineChange}
                    columns={
                      tableEngine === "custom"
                        ? visibleColumns
                        : activeDataset.columns
                    }
                    rows={astFilteredRows}
                    metadataByColumn={metadataByColumn}
                    columnVisibility={visibility}
                    onColumnVisibilityChange={handleColumnVisibilityChange}
                    columnFilters={columnFilters}
                    onColumnFiltersChange={handleColumnFiltersChange}
                    sortState={sortState}
                    onSortChange={handleSortChange}
                    selectedRowId={effectiveSelectedRowId}
                    onSelectRow={handleSelectRow}
                    pageSize={10}
                  />

                  <RowInspectorDrawer
                    record={selectedRecord}
                    onClose={handleCloseInspector}
                  />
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
