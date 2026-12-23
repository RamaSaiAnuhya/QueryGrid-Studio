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
import { filterRowsByGlobalSearch } from "../lib/table/globalSearch";
import { DataQualityPanel } from "../lib/quality/DataQualityPanel";
import {
  profileDatasetQuality,
  type QualityCheckOptions,
} from "../lib/quality";
import { ExportControls } from "../lib/export/ExportControls";
import {
  exportFilteredDataset,
  type ExportColumnScope,
  type ExportFormat,
} from "../lib/export";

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
    clearDataset: clearDatasetFromContext,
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
  const [searchQuery, setSearchQuery] = useState("");

  const datasetKey = activeDataset
    ? `${activeDataset.sourceName}:${activeDataset.rowCount}:${activeDataset.columns.join("|")}`
    : "";

  const [qualityOptions, setQualityOptions] = useState<QualityCheckOptions>({
    datePolicy: "strict_iso",
    checkSuspiciousWhitespace: true,
    checkInconsistentCategories: true,
    maxCategoricalCardinality: 25,
  });

  const [qualityRowIdFilter, setQualityRowIdFilter] =
    useState<Set<string> | null>(null);
  const [qualityFilterLabel, setQualityFilterLabel] = useState<string | null>(
    null,
  );
  const [qualityFilterDatasetKey, setQualityFilterDatasetKey] = useState<
    string | null
  >(null);

  const effectiveQualityRowIdFilter =
    activeDataset && qualityFilterDatasetKey === datasetKey
      ? qualityRowIdFilter
      : null;

  const effectiveQualityFilterLabel =
    activeDataset && qualityFilterDatasetKey === datasetKey
      ? qualityFilterLabel
      : null;

  const handleFilterToQualityRows = (
    rowIds: string[],
    findingTitle: string,
  ) => {
    if (!activeDataset) return;
    setQualityRowIdFilter(new Set(rowIds));
    setQualityFilterLabel(findingTitle);
    setQualityFilterDatasetKey(datasetKey);
  };

  const handleClearQualityFilter = () => {
    setQualityRowIdFilter(null);
    setQualityFilterLabel(null);
    setQualityFilterDatasetKey(null);
  };

  const clearDataset = () => {
    handleClearQualityFilter();
    clearDatasetFromContext();
  };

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
    if (!activeDataset) {
      return createEmptyExpression("AND");
    }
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

  const qualityReport = useMemo(
    () => profileDatasetQuality(keyedRows, qualityOptions),
    [keyedRows, qualityOptions],
  );

  const astEvaluation = useMemo(
    () =>
      evaluateFilterExpression(keyedRows, filterExpression, {
        metadataByColumn,
        availableColumns: activeDataset?.columns,
        emptyGroupMatchesAll: true,
      }),
    [keyedRows, filterExpression, metadataByColumn, activeDataset?.columns],
  );

  const columnFilteredKeyedRows = useMemo<KeyedRow[]>(() => {
    if (!activeDataset) return [];
    if (Object.keys(columnFilters).length === 0) {
      return astEvaluation.rows;
    }
    return applyColumnFilters(astEvaluation.rows, columnFilters);
  }, [activeDataset, astEvaluation.rows, columnFilters]);

  const pipelineKeyedRows = useMemo<KeyedRow[]>(() => {
    if (!activeDataset) return [];
    if (effectiveQualityRowIdFilter === null) {
      return columnFilteredKeyedRows;
    }
    return columnFilteredKeyedRows.filter((entry) =>
      effectiveQualityRowIdFilter.has(entry.rowId),
    );
  }, [activeDataset, columnFilteredKeyedRows, effectiveQualityRowIdFilter]);

  const pipelineRows = useMemo<DatasetRow[]>(
    () => pipelineKeyedRows.map((entry) => entry.row),
    [pipelineKeyedRows],
  );

  // Keep export scope aligned with the table's global search. Search uses
  // the same visible columns as the table and is applied after dataset filters.
  const exportKeyedRows = useMemo(
    () =>
      filterRowsByGlobalSearch(pipelineKeyedRows, searchQuery, visibleColumns, {
        columns: visibleColumns,
      }).rows,
    [pipelineKeyedRows, searchQuery, visibleColumns],
  );

  const exportRows = useMemo(
    () => exportKeyedRows.map((entry) => entry.row),
    [exportKeyedRows],
  );

  const hasActiveColumnFilters = Object.keys(columnFilters).length > 0;
  const hasActiveQualityFilter = effectiveQualityRowIdFilter !== null;
  const isFilteredDataset = Boolean(
    activeDataset &&
    (pipelineRows.length !== activeDataset.rowCount ||
      hasActiveColumnFilters ||
      hasActiveQualityFilter),
  );

  const numericStats = useMemo(() => {
    if (!activeDataset) return [];
    return calculateDatasetNumericStats(pipelineRows, activeDataset.columns, {
      metadataByColumn,
      parseNumericStrings: true,
    });
  }, [activeDataset, pipelineRows, metadataByColumn]);

  const leadingZeroColumns = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.columns.filter(
      (col) => metadataByColumn[col]?.typeReport.hasLeadingZeroStrings,
    );
  }, [activeDataset, metadataByColumn]);

  const effectivePreviewMode: PreviewMode =
    hasRawRecords && previewMode === "json" ? "json" : "table";

  const visibleRowIds = useMemo(() => {
    if (!activeDataset) return new Set<string>();
    return new Set(pipelineKeyedRows.map((entry) => entry.rowId));
  }, [activeDataset, pipelineKeyedRows]);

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

  const [exportColumnScope, setExportColumnScope] =
    useState<ExportColumnScope>("visible");

  const handleExport = (format: ExportFormat) => {
    if (!activeDataset) return;

    exportFilteredDataset({
      sourceName: activeDataset.sourceName,
      format,
      columnScope: exportColumnScope,
      rows: exportRows,
      allColumns: activeDataset.columns,
      visibleColumns,
    });
  };

  const handleCloseInspector = () => {
    if (!activeDataset) return;
    setSelectedRowByDataset((prev) => ({ ...prev, [datasetKey]: null }));
  };

  const handleSelectRow = (rowId: string) => {
    if (!activeDataset) return;
    setSelectedRowByDataset((prev) => ({
      ...prev,
      [datasetKey]: prev[datasetKey] === rowId ? null : rowId,
    }));
  };

  const handleEngineChange = (nextEngine: TableEngine) => {
    if (!activeDataset) return;
    setEngineByDataset((prev) => ({ ...prev, [datasetKey]: nextEngine }));
  };

  const handleColumnFiltersChange = (
    nextFilters: Record<string, ColumnFilterRule>,
  ) => {
    if (!activeDataset) return;
    setFiltersByDataset((prev) => ({ ...prev, [datasetKey]: nextFilters }));
  };

  const handleExpressionChange = (nextExpression: FilterExpression) => {
    if (!activeDataset) return;
    setAstFiltersByDataset((prev) => ({
      ...prev,
      [datasetKey]: nextExpression,
    }));
  };

  const handleClearAllFilters = () => {
    handleColumnFiltersChange({});
    handleClearQualityFilter();
    if (activeDataset) {
      setAstFiltersByDataset((prev) => ({
        ...prev,
        [datasetKey]: createEmptyExpression("AND"),
      }));
    }
  };

  const handleSortChange = (nextSort: SortState | null) => {
    if (!activeDataset) return;
    setSortByDataset((prev) => ({ ...prev, [datasetKey]: nextSort }));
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
      if (currentlyVisible && visibleCount <= 1) return current;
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
    handleClearQualityFilter();

    const dropKey = <T,>(
      setter: React.Dispatch<React.SetStateAction<Record<string, T>>>,
    ) =>
      setter((prev) => {
        const next = { ...prev };
        delete next[datasetKey];
        return next;
      });

    dropKey(setEngineByDataset);
    dropKey(setVisibilityByDataset);
    dropKey(setFiltersByDataset);
    dropKey(setAstFiltersByDataset);
    dropKey(setSortByDataset);
    dropKey(setSelectedRowByDataset);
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
            matchingRecords={pipelineRows.length}
            evaluatedRecords={activeDataset.rowCount}
          />

          <NumericStatsTable
            stats={numericStats}
            filteredRowCount={pipelineRows.length}
            totalRowCount={activeDataset.rowCount}
            isFiltered={isFilteredDataset}
          />

          <CategoricalStatsPanel
            columns={activeDataset.columns}
            rows={pipelineRows}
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

          <DataQualityPanel
            report={qualityReport}
            options={qualityOptions}
            onChangeOptions={setQualityOptions}
            onInspectRow={handleSelectRow}
            onFilterToRows={handleFilterToQualityRows}
            activeFilterLabel={effectiveQualityFilterLabel}
            onClearQualityFilter={handleClearQualityFilter}
          />

          {/* DATASET PREVIEW */}
          <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-primary">
                  Active Dataset: {activeDataset.sourceName}
                </h2>
                <p className="text-xs text-muted">
                  {activeDataset.format.toUpperCase()} · {pipelineRows.length}{" "}
                  of {activeDataset.rowCount} rows shown ·{" "}
                  {visibleColumns.length} of {activeDataset.columns.length}{" "}
                  columns shown
                </p>
              </div>

              <ExportControls
                filteredRowCount={exportRows.length}
                totalRowCount={activeDataset.rowCount}
                allColumnCount={activeDataset.columns.length}
                visibleColumnCount={visibleColumns.length}
                columnScope={exportColumnScope}
                onColumnScopeChange={setExportColumnScope}
                onExport={handleExport}
              />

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

            {hasActiveQualityFilter && effectiveQualityFilterLabel && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3.5 py-2">
                <p className="text-xs text-sky-700 dark:text-sky-300">
                  Quality filter active:{" "}
                  <span className="font-semibold">
                    {effectiveQualityFilterLabel}
                  </span>{" "}
                  · {pipelineRows.length} matching rows
                </p>
                <button
                  type="button"
                  onClick={handleClearQualityFilter}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-sky-300"
                >
                  Clear Quality Filter
                </button>
              </div>
            )}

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
                    matchedCount={pipelineRows.length}
                    totalCount={activeDataset.rowCount}
                    onClearAll={handleClearAllFilters}
                  />

                  <TableEngineSwitch
                    engine={tableEngine}
                    onEngineChange={handleEngineChange}
                    columns={
                      tableEngine === "custom"
                        ? visibleColumns
                        : activeDataset.columns
                    }
                    rows={pipelineRows}
                    searchQuery={searchQuery}
                    onSearchQueryChange={setSearchQuery}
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
