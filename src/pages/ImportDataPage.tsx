import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ChartColumn,
  ChevronDown,
  ClipboardPaste,
  Columns3,
  ShieldCheck,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import FileUpload from "../components/import/FileUpload";
import PasteDataDialog from "../components/import/PasteDataDialog";
import SchemaPanel from "../components/schema/SchemaPanel";
import { AdvancedFilterPanel } from "../lib/filters/AdvancedFilterPanel";
import { DataTable } from "../lib/table/DataTable";
import { useDataset } from "../context/useDataset";
import { useToast } from "../context/useToast";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import {
  getCachedDatasetMetadata,
  getCachedKeyedRows,
  getCachedQualityReport,
} from "../lib/data/datasetAnalysisCache";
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
import { sortKeyedRows, type SortState } from "../lib/table/sortRows";
import { DatasetSummaryCards } from "../components/stats/DatasetSummaryCards";
import { NumericStatsTable } from "../components/stats/NumericStatsTable";
import { calculateDatasetNumericStats } from "../components/stats/numericStats";
import { CategoricalStatsPanel } from "../components/stats/CategoricalStatsPanel";
import type {
  DatasetRow,
  ParseError,
  ParsedDataset,
} from "../lib/parsers/types";
import {
  RowInspectorDrawer,
  type InspectedRowRecord,
} from "../components/inspector/RowInspectorDrawer";
import { filterRowsByGlobalSearch } from "../lib/table/globalSearch";
import { DataQualityPanel } from "../lib/quality/DataQualityPanel";
import { ExportControls } from "../lib/export/ExportControls";
import {
  exportFilteredDataset,
  type ExportColumnScope,
  type ExportFormat,
} from "../lib/export";
import { PageHeader } from "../components/common/PageHeader";
import {
  btnGhost,
  btnSecondary,
  chip,
  focusRing,
  panel,
} from "../components/ui/styles";

type PreviewMode = "table" | "json";
type WorkbenchTab = "data" | "schema" | "stats" | "quality";

const TAB_IDS: WorkbenchTab[] = ["data", "schema", "stats", "quality"];
const EMPTY_DATASET: ParsedDataset = {
  sourceName: "",
  format: "csv",
  columns: [],
  rows: [],
  rowCount: 0,
  warnings: [],
};

const IMPORT_STEPS = [
  {
    title: "Read",
    detail: "The file is read straight from disk in this tab and BOM-stripped.",
  },
  {
    title: "Parse",
    detail: "CSV rows or JSON records go through the shared parser pipeline.",
  },
  {
    title: "Workbench",
    detail:
      "Profile types, filter rows, inspect records and export the result.",
  },
];

export function ImportDataPage() {
  const {
    activeDataset,
    activeDatasetId,
    hasRawRecords,
    importPhase,
    lastError,
    qualityOptions,
    preferences,
    recentDatasets,
    setDataset,
    recordImportError,
    clearImportError,
    setImportPhase,
    setQualityOptions,
    clearDataset: clearDatasetFromContext,
  } = useDataset();

  const { showToast } = useToast();
  const [isPasteOpen, setIsPasteOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("table");
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("data");
  const [confirmAction, setConfirmAction] = useState<
    null | "clear-dataset" | "reset-defaults"
  >(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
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
  const [searchByDataset, setSearchByDataset] = useState<
    Record<string, string>
  >({});
  const [pageSizeByDataset, setPageSizeByDataset] = useState<
    Record<string, number>
  >({});

  const datasetKey = activeDatasetId ?? "";
  const searchQuery = activeDataset ? (searchByDataset[datasetKey] ?? "") : "";
  const setSearchQuery = useCallback(
    (nextQuery: string) => {
      if (!activeDataset) return;
      setSearchByDataset((prev) => ({ ...prev, [datasetKey]: nextQuery }));
    },
    [activeDataset, datasetKey],
  );
  const activePageSize = activeDataset
    ? (pageSizeByDataset[datasetKey] ?? preferences.defaultPageSize)
    : preferences.defaultPageSize;
  const handlePageSizeChange = useCallback(
    (nextPageSize: number) => {
      if (!activeDataset) return;
      if (!Number.isFinite(nextPageSize) || nextPageSize < 1) return;
      setPageSizeByDataset((prev) => ({
        ...prev,
        [datasetKey]: Math.floor(nextPageSize),
      }));
    },
    [activeDataset, datasetKey],
  );
  const resolvedDelimiter =
    preferences.defaultDelimiter === "auto"
      ? undefined
      : preferences.defaultDelimiter;

  const pruneDatasetState = useCallback((keepIds: ReadonlySet<string>) => {
    const pruneRecord = <T,>(record: Record<string, T>): Record<string, T> => {
      let changed = false;
      const next: Record<string, T> = {};
      for (const key of Object.keys(record)) {
        if (keepIds.has(key)) {
          next[key] = record[key];
        } else {
          changed = true;
        }
      }
      return changed ? next : record;
    };

    setVisibilityByDataset(pruneRecord);
    setFiltersByDataset(pruneRecord);
    setAstFiltersByDataset(pruneRecord);
    setSortByDataset(pruneRecord);
    setSelectedRowByDataset(pruneRecord);
    setSearchByDataset(pruneRecord);
    setPageSizeByDataset(pruneRecord);
  }, []);

  // Allow global "/" shortcut to switch to Data tab and focus search input.
  useEffect(() => {
    const handleFocusSearch = () => {
      if (!activeDataset) return;
      setActiveTab("data");
      setPreviewMode("table");
      window.requestAnimationFrame(() => {
        const input = document.getElementById(
          "table-global-search",
        ) as HTMLInputElement | null;
        input?.focus();
        input?.select();
      });
    };
    window.addEventListener("querygrid:focus-search", handleFocusSearch);
    return () =>
      window.removeEventListener("querygrid:focus-search", handleFocusSearch);
  }, [activeDataset]);

  const handleDatasetImported = (dataset: ParsedDataset) => {
    // Keep only the 9 most recent existing entries; the newly imported one gets added at the front.
    const keepIds = new Set(
      recentDatasets.slice(0, 9).map((entry) => entry.id),
    );
    pruneDatasetState(keepIds);
    setDataset(dataset);
    setExportError(null);
    showToast({
      tone: "success",
      title: `Loaded ${dataset.sourceName}`,
      description: `${dataset.rowCount.toLocaleString()} rows · ${dataset.columns.length} columns`,
    });
  };

  const handleImportFailed = (error: ParseError) => {
    recordImportError(error);
    showToast({
      tone: "error",
      title: "Import failed",
      description: `${error.code}: ${error.message}`,
    });
  };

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
    setActiveTab("data");
  };

  const handleClearQualityFilter = () => {
    setQualityRowIdFilter(null);
    setQualityFilterLabel(null);
    setQualityFilterDatasetKey(null);
  };

  const clearDataset = () => {
    const name = activeDataset?.sourceName;
    handleClearQualityFilter();
    clearDatasetFromContext();
    setExportError(null);
    setActiveTab("data");
    showToast({
      tone: "info",
      title: name ? `Cleared ${name}` : "Dataset cleared",
      description: "Import a new file or paste rows to begin again.",
    });
  };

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
    return getCachedDatasetMetadata(activeDataset);
  }, [activeDataset]);

  const keyedRows = useMemo<KeyedRow[]>(() => {
    if (!activeDataset) return [];
    return getCachedKeyedRows(activeDataset);
  }, [activeDataset]);

  const qualityReport = useMemo(
    () =>
      getCachedQualityReport(activeDataset ?? EMPTY_DATASET, qualityOptions),
    [activeDataset, qualityOptions],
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
      sortKeyedRows(
        filterRowsByGlobalSearch(
          pipelineKeyedRows,
          searchQuery,
          visibleColumns,
          { columns: visibleColumns },
        ).rows,
        sortState,
        {
          columnType: sortState
            ? metadataByColumn[sortState.column]?.inferredType
            : undefined,
          nulls: "last",
        },
      ),
    [
      pipelineKeyedRows,
      searchQuery,
      visibleColumns,
      sortState,
      metadataByColumn,
    ],
  );

  const exportRows = useMemo(
    () => exportKeyedRows.map((entry) => entry.row),
    [exportKeyedRows],
  );

  const hasActiveColumnFilters = Object.keys(columnFilters).length > 0;
  const hasActiveAstFilters = filterExpression.root.nodes.length > 0;
  const hasActiveQualityFilter = effectiveQualityRowIdFilter !== null;
  const hasActiveSearch = searchQuery.trim().length > 0;
  const isFilteredDataset = Boolean(
    activeDataset &&
    (exportRows.length !== activeDataset.rowCount ||
      hasActiveColumnFilters ||
      hasActiveAstFilters ||
      hasActiveQualityFilter ||
      hasActiveSearch),
  );

  const numericStats = useMemo(() => {
    if (!activeDataset || activeTab !== "stats") return [];
    return calculateDatasetNumericStats(exportRows, activeDataset.columns, {
      metadataByColumn,
      parseNumericStrings: true,
    });
  }, [activeDataset, activeTab, exportRows, metadataByColumn]);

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
    return new Set(exportKeyedRows.map((entry) => entry.rowId));
  }, [activeDataset, exportKeyedRows]);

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
    const rawRecord = activeDataset.rawRecords?.[match.sourceIndex];
    return {
      rowId: match.rowId,
      sourceIndex: match.sourceIndex,
      row: (rawRecord as DatasetRow) ?? match.row,
    };
  }, [activeDataset, keyedRows, effectiveSelectedRowId]);

  const [exportColumnScope, setExportColumnScope] =
    useState<ExportColumnScope>("visible");

  const handleExport = async (format: ExportFormat) => {
    if (!activeDataset || isExporting) return;
    setExportError(null);
    setIsExporting(true);

    // Yield one frame so the button loading spinner paints before serialization.
    await new Promise<void>((resolve) => {
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => resolve());
      } else {
        setTimeout(resolve, 0);
      }
    });

    try {
      const result = exportFilteredDataset({
        sourceName: activeDataset.sourceName,
        format,
        columnScope: exportColumnScope,
        rows: exportRows,
        allColumns: activeDataset.columns,
        visibleColumns,
      });
      showToast({
        tone: "success",
        title: `Exported ${format.toUpperCase()}`,
        description: `${result.filename} · ${result.rowCount.toLocaleString()} rows`,
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not generate export file in this browser.";
      setExportError(message);
      showToast({
        tone: "error",
        title: `Export ${format.toUpperCase()} failed`,
        description: message,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleCloseInspector = useCallback(() => {
    if (!activeDataset) return;
    setSelectedRowByDataset((prev) => ({ ...prev, [datasetKey]: null }));
  }, [activeDataset, datasetKey]);

  const handleSelectRow = useCallback(
    (rowId: string) => {
      if (!activeDataset) return;
      setSelectedRowByDataset((prev) => ({
        ...prev,
        [datasetKey]: prev[datasetKey] === rowId ? null : rowId,
      }));
    },
    [activeDataset, datasetKey],
  );

  const handleColumnFiltersChange = useCallback(
    (nextFilters: Record<string, ColumnFilterRule>) => {
      if (!activeDataset) return;
      setFiltersByDataset((prev) => ({ ...prev, [datasetKey]: nextFilters }));
    },
    [activeDataset, datasetKey],
  );

  const handleExpressionChange = useCallback(
    (nextExpression: FilterExpression) => {
      if (!activeDataset) return;
      setAstFiltersByDataset((prev) => ({
        ...prev,
        [datasetKey]: nextExpression,
      }));
    },
    [activeDataset, datasetKey],
  );

  const handleClearAllFilters = useCallback(() => {
    handleColumnFiltersChange({});
    setQualityRowIdFilter(null);
    setQualityFilterLabel(null);
    setQualityFilterDatasetKey(null);
    if (activeDataset) {
      setAstFiltersByDataset((prev) => ({
        ...prev,
        [datasetKey]: createEmptyExpression("AND"),
      }));
    }
  }, [activeDataset, datasetKey, handleColumnFiltersChange]);

  const handleSortChange = useCallback(
    (nextSort: SortState | null) => {
      if (!activeDataset) return;
      setSortByDataset((prev) => ({ ...prev, [datasetKey]: nextSort }));
    },
    [activeDataset, datasetKey],
  );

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

    dropKey(setVisibilityByDataset);
    dropKey(setFiltersByDataset);
    dropKey(setAstFiltersByDataset);
    dropKey(setSortByDataset);
    dropKey(setSelectedRowByDataset);
    dropKey(setSearchByDataset);
    dropKey(setPageSizeByDataset);
    showToast({
      tone: "info",
      title: "Table view reset",
      description: "Restored default columns, sort, search, and filters.",
    });
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    current: WorkbenchTab,
  ) => {
    const index = TAB_IDS.indexOf(current);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % TAB_IDS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TAB_IDS.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TAB_IDS[nextIndex];
    setActiveTab(nextTab);
    window.requestAnimationFrame(() => {
      document.getElementById(`workbench-tab-${nextTab}`)?.focus();
    });
  };

  const tabs: Array<{
    id: WorkbenchTab;
    label: string;
    icon: typeof Table2;
    badge?: string;
    badgeTone?: string;
  }> = [
    { id: "data", label: "Data", icon: Table2 },
    {
      id: "schema",
      label: "Schema",
      icon: Columns3,
      badge: activeDataset ? String(activeDataset.columns.length) : undefined,
    },
    { id: "stats", label: "Statistics", icon: ChartColumn },
    {
      id: "quality",
      label: "Quality",
      icon: ShieldCheck,
      badge: activeDataset ? String(qualityReport.findings.length) : undefined,
      badgeTone: qualityReport.findings.some(
        (finding) => finding.severity === "error",
      )
        ? "bg-danger/15 text-danger"
        : undefined,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Workspace / Import & inspect"
        title={
          activeDataset ? (
            <span className="wrap-break-word">{activeDataset.sourceName}</span>
          ) : (
            "Import data"
          )
        }
        description={
          activeDataset ? (
            <>
              Active dataset · {activeDataset.format.toUpperCase()} ·{" "}
              {activeDataset.rowCount.toLocaleString()} rows ·{" "}
              {activeDataset.columns.length} columns. Drop a new file to replace
              it, or keep working below.
            </>
          ) : (
            "Load a CSV or JSON file, or paste raw rows. Everything is parsed, profiled, filtered and exported locally in this tab."
          )
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setIsPasteOpen(true)}
              className={btnSecondary}
            >
              <ClipboardPaste size={15} aria-hidden="true" />
              Paste data
            </button>
            {activeDataset && (
              <button
                type="button"
                onClick={() => setConfirmAction("clear-dataset")}
                className={btnGhost}
              >
                <Trash2 size={15} aria-hidden="true" />
                Clear dataset
              </button>
            )}
          </>
        }
      />

      {!activeDataset && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <FileUpload
            defaultDelimiter={resolvedDelimiter}
            onDatasetParsed={handleDatasetImported}
            onParseError={handleImportFailed}
            onPhaseChange={setImportPhase}
          />

          <aside className={`${panel} space-y-5 p-4 sm:p-5`}>
            <div>
              <p className="eyebrow">Pipeline</p>
              <ol className="mt-3 space-y-3">
                {IMPORT_STEPS.map((step, index) => (
                  <li key={step.title} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-raised font-mono text-[10px] font-medium text-muted">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-medium text-primary">
                        {step.title}
                      </span>
                      <span className="block text-pretty text-[11.5px] leading-relaxed text-muted">
                        {step.detail}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="border-t border-border pt-4">
              <p className="eyebrow">Accepted files</p>
              <dl className="mt-2 space-y-1.5 font-mono text-[11px]">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="font-medium text-primary">.csv</dt>
                  <dd className="text-muted">comma-separated values</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="font-medium text-primary">.json</dt>
                  <dd className="text-muted">arrays or objects</dd>
                </div>
              </dl>
            </div>

            <div className="border-t border-border pt-4">
              <p className="text-[12px] leading-relaxed text-muted">
                No file handy?{" "}
                <Link
                  to="/sample-datasets"
                  className={`rounded font-medium text-accent hover:underline ${focusRing}`}
                >
                  Open a sample dataset
                </Link>{" "}
                to see the workbench in action.
              </p>
            </div>
          </aside>
        </div>
      )}

      {activeDataset && (
        <>
          <FileUpload
            compact
            defaultDelimiter={resolvedDelimiter}
            onDatasetParsed={handleDatasetImported}
            onParseError={handleImportFailed}
            onPhaseChange={setImportPhase}
          />

          {importPhase === "error" && lastError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-lg border border-warning/35 bg-warning/10 px-3.5 py-2.5 text-xs text-warning"
            >
              <p>
                Kept previously loaded dataset{" "}
                <span className="font-mono font-medium">
                  {activeDataset.sourceName}
                </span>{" "}
                because the latest import failed ({lastError.code}).
              </p>
              <button
                type="button"
                onClick={clearImportError}
                aria-label="Dismiss warning"
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-warning transition-colors hover:bg-warning/15 ${focusRing}`}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          )}

          <DatasetSummaryCards
            totalRecords={activeDataset.rowCount}
            totalColumns={activeDataset.columns.length}
            matchingRecords={exportRows.length}
            evaluatedRecords={activeDataset.rowCount}
            isFiltered={isFilteredDataset}
          />

          <div
            role="tablist"
            aria-label="Dataset views"
            className="scroll-slim -mx-1 flex gap-1 overflow-x-auto border-b border-border px-1"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  id={`workbench-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`workbench-panel-${tab.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, tab.id)}
                  className={`relative inline-flex h-10 shrink-0 items-center gap-2 rounded-t-md px-3 text-[13px] transition-colors ${focusRing} ${
                    isActive
                      ? "font-semibold text-primary"
                      : "font-medium text-muted hover:bg-raised/60 hover:text-primary"
                  }`}
                >
                  <Icon
                    size={15}
                    aria-hidden="true"
                    className={isActive ? "text-accent" : "text-faint"}
                  />
                  {tab.label}
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none ${
                        isActive && !tab.badgeTone
                          ? "bg-mark font-semibold text-mark-ink"
                          : (tab.badgeTone ?? "bg-raised text-muted")
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div
            id="workbench-panel-data"
            role="tabpanel"
            aria-labelledby="workbench-tab-data"
            hidden={activeTab !== "data"}
            className={`space-y-3 ${activeTab !== "data" ? "hidden" : ""}`}
          >
            <ExportControls
              filteredRowCount={exportRows.length}
              totalRowCount={activeDataset.rowCount}
              allColumnCount={activeDataset.columns.length}
              visibleColumnCount={visibleColumns.length}
              columnScope={exportColumnScope}
              onColumnScopeChange={setExportColumnScope}
              onExport={(format) => void handleExport(format)}
              isExporting={isExporting}
              disabled={
                exportColumnScope === "visible" && visibleColumns.length === 0
              }
              viewToggle={
                hasRawRecords ? (
                  <div
                    role="group"
                    aria-label="Dataset preview mode"
                    className="inline-flex rounded-lg border border-border bg-raised p-0.5"
                  >
                    {(
                      [
                        { id: "table", label: "Table" },
                        { id: "json", label: "Raw JSON" },
                      ] as Array<{ id: PreviewMode; label: string }>
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={effectivePreviewMode === mode.id}
                        onClick={() => setPreviewMode(mode.id)}
                        className={`h-7 rounded-md px-2.5 text-[11px] font-medium transition-colors ${focusRing} ${
                          effectivePreviewMode === mode.id
                            ? "bg-surface text-primary shadow-sm"
                            : "text-muted hover:text-primary"
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                ) : undefined
              }
            />

            {hasActiveSearch &&
              exportColumnScope === "all" &&
              visibleColumns.length < activeDataset.columns.length && (
                <p className="font-mono text-[11px] text-muted">
                  Note: active search matches{" "}
                  <span className="text-primary">{visibleColumns.length}</span>{" "}
                  visible {visibleColumns.length === 1 ? "column" : "columns"};
                  all {activeDataset.columns.length} columns will be included in
                  the exported file for matching rows.
                </p>
              )}

            {exportError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 rounded-lg border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    size={14}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0"
                  />
                  <p>
                    <span className="font-semibold">Export failed:</span>{" "}
                    {exportError}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExportError(null)}
                  aria-label="Dismiss export error"
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-danger hover:bg-danger/15 ${focusRing}`}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>
            )}

            {hasActiveQualityFilter && effectiveQualityFilterLabel && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent/30 bg-accent/8 px-3.5 py-2.5">
                <p className="text-xs text-primary">
                  <span className="eyebrow mr-2 text-accent">Scoped</span>
                  Quality filter active:{" "}
                  <span className="font-semibold">
                    {effectiveQualityFilterLabel}
                  </span>{" "}
                  <span className="font-mono text-muted">
                    · {pipelineRows.length} matching rows
                  </span>
                </p>
                <button
                  type="button"
                  onClick={handleClearQualityFilter}
                  className={`rounded px-1.5 py-0.5 text-xs font-semibold text-accent hover:underline ${focusRing}`}
                >
                  Clear quality filter
                </button>
              </div>
            )}

            {leadingZeroColumns.length > 0 && (
              <p className="rounded-lg border border-border bg-raised px-3.5 py-2.5 font-mono text-[11px] text-muted">
                Leading-zero identifiers preserved as strings in:{" "}
                <span className="text-primary">
                  {leadingZeroColumns.join(", ")}
                </span>
              </p>
            )}

            {activeDataset.warnings.length > 0 && (
              <details className="group rounded-lg border border-warning/35 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
                <summary className="flex cursor-pointer list-none items-center gap-2 font-medium marker:hidden">
                  <AlertTriangle size={14} aria-hidden="true" />
                  {activeDataset.warnings.length} parser warning
                  {activeDataset.warnings.length === 1 ? "" : "s"}
                  <ChevronDown
                    size={13}
                    aria-hidden="true"
                    className="ml-auto transition-transform group-open:rotate-180"
                  />
                </summary>
                <ul className="scroll-slim mt-2 max-h-48 list-disc space-y-1 overflow-y-auto pl-5 pr-2 opacity-90">
                  {activeDataset.warnings.slice(0, 100).map((warning, idx) => (
                    <li key={`${activeDataset.sourceName}-${idx}-${warning}`}>
                      {warning}
                    </li>
                  ))}
                  {activeDataset.warnings.length > 100 && (
                    <li className="font-mono text-[11px] opacity-80">
                      +{(activeDataset.warnings.length - 100).toLocaleString()}{" "}
                      more warnings truncated.
                    </li>
                  )}
                </ul>
              </details>
            )}

            {effectivePreviewMode === "json" && hasRawRecords ? (
              <section className={`${panel} overflow-hidden`}>
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                  <div>
                    <p className="eyebrow">Raw JSON</p>
                    <h2 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-primary">
                      First {Math.min(5, activeDataset.rawRecords?.length ?? 0)}{" "}
                      source records
                    </h2>
                  </div>
                  <span className={chip}>unmodified parser output</span>
                </header>
                <pre className="scroll-slim max-h-120 overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-primary">
                  {JSON.stringify(
                    activeDataset.rawRecords?.slice(0, 5),
                    null,
                    2,
                  )}
                </pre>
              </section>
            ) : activeDataset.columns.length === 0 ? (
              <div className={`${panel} p-8 text-center`}>
                <p className="text-[14px] font-semibold text-primary">
                  This dataset is empty
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-pretty text-[12.5px] text-muted">
                  No rows or columns were found in{" "}
                  <span className="font-mono text-primary">
                    {activeDataset.sourceName}
                  </span>
                  . Import another file or paste raw data to inspect records.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPasteOpen(true)}
                    className={btnSecondary}
                  >
                    <ClipboardPaste size={14} aria-hidden="true" />
                    Paste data
                  </button>
                </div>
              </div>
            ) : visibleColumns.length > 0 ? (
              <>
                <AdvancedFilterPanel
                  columns={activeDataset.columns}
                  metadataByColumn={metadataByColumn}
                  expression={filterExpression}
                  onExpressionChange={handleExpressionChange}
                  legacyColumnFilters={columnFilters}
                  hasExternalFilters={hasActiveQualityFilter}
                  matchedCount={pipelineRows.length}
                  totalCount={activeDataset.rowCount}
                  onClearAll={handleClearAllFilters}
                />

                <DataTable
                  key={datasetKey}
                  columns={visibleColumns}
                  rows={pipelineRows}
                  searchQuery={searchQuery}
                  onSearchQueryChange={setSearchQuery}
                  metadataByColumn={metadataByColumn}
                  dateFormat={preferences.dateDisplayFormat}
                  density={preferences.tableDensity}
                  columnFilters={columnFilters}
                  onColumnFiltersChange={handleColumnFiltersChange}
                  sortState={sortState}
                  onSortChange={handleSortChange}
                  selectedRowId={effectiveSelectedRowId}
                  onSelectRow={handleSelectRow}
                  hasExternalFilters={
                    hasActiveAstFilters || hasActiveQualityFilter
                  }
                  onClearExternalFilters={handleClearAllFilters}
                  pageSize={activePageSize}
                  onPageSizeChange={handlePageSizeChange}
                  emptyMessage="This dataset has 0 rows. Import a file with records or paste data to inspect rows."
                />
              </>
            ) : (
              <div className={`${panel} p-6 text-center text-sm text-muted`}>
                No visible columns selected. Restore a column in the Schema tab
                to inspect rows.
              </div>
            )}
          </div>

          <div
            id="workbench-panel-schema"
            role="tabpanel"
            aria-labelledby="workbench-tab-schema"
            hidden={activeTab !== "schema"}
            className={activeTab !== "schema" ? "hidden" : undefined}
          >
            <SchemaPanel
              columns={activeDataset.columns}
              metadataByColumn={metadataByColumn}
              visibility={visibility}
              onToggleColumn={handleToggleColumn}
              onShowAll={handleShowAll}
              onHideAll={handleHideAll}
              onResetDefaults={() => setConfirmAction("reset-defaults")}
            />
          </div>

          <div
            id="workbench-panel-stats"
            role="tabpanel"
            aria-labelledby="workbench-tab-stats"
            hidden={activeTab !== "stats"}
            className={`space-y-4 ${activeTab !== "stats" ? "hidden" : ""}`}
          >
            <NumericStatsTable
              stats={numericStats}
              filteredRowCount={exportRows.length}
              totalRowCount={activeDataset.rowCount}
              isFiltered={isFilteredDataset}
            />
            <CategoricalStatsPanel
              columns={activeDataset.columns}
              rows={exportRows}
              totalRowCount={activeDataset.rowCount}
              metadataByColumn={metadataByColumn}
            />
          </div>

          <div
            id="workbench-panel-quality"
            role="tabpanel"
            aria-labelledby="workbench-tab-quality"
            hidden={activeTab !== "quality"}
            className={activeTab !== "quality" ? "hidden" : undefined}
          >
            <DataQualityPanel
              report={qualityReport}
              options={qualityOptions}
              onChangeOptions={setQualityOptions}
              onInspectRow={handleSelectRow}
              onFilterToRows={handleFilterToQualityRows}
              activeFilterLabel={effectiveQualityFilterLabel}
              onClearQualityFilter={handleClearQualityFilter}
            />
          </div>

          <RowInspectorDrawer
            record={selectedRecord}
            onClose={handleCloseInspector}
          />
        </>
      )}

      <PasteDataDialog
        isOpen={isPasteOpen}
        defaultDelimiter={resolvedDelimiter}
        onClose={() => setIsPasteOpen(false)}
        onDatasetParsed={handleDatasetImported}
        onParseError={handleImportFailed}
        onPhaseChange={setImportPhase}
      />

      <ConfirmDialog
        isOpen={confirmAction !== null}
        title={
          confirmAction === "clear-dataset"
            ? "Clear active dataset?"
            : "Reset table view to defaults?"
        }
        description={
          confirmAction === "clear-dataset"
            ? `Removes ${activeDataset?.sourceName ?? "the active dataset"} from the workbench. You can still reopen it from Recent datasets during this session.`
            : "Clears all active search queries, column/advanced/quality filters, sorting, and column visibility overrides for this dataset."
        }
        confirmLabel={
          confirmAction === "clear-dataset" ? "Clear dataset" : "Reset defaults"
        }
        tone={confirmAction === "clear-dataset" ? "danger" : "default"}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction === "clear-dataset") {
            clearDataset();
          } else if (confirmAction === "reset-defaults") {
            handleResetDefaults();
          }
          setConfirmAction(null);
        }}
      />
    </div>
  );
}

export default ImportDataPage;
