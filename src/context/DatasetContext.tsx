import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  ImportPhase,
  ParseError,
  ParsedDataset,
} from "../lib/parsers/types";
import type { QualityCheckOptions } from "../lib/quality";
import {
  DEFAULT_PREFERENCES,
  clampPreviewRows,
  isValidDateFormat,
  isValidDelimiter,
  isValidPageSize,
  isValidTableDensity,
  isValidThemeMode,
  loadPreferencesFromStorage,
  resolveIsDarkTheme,
  savePreferencesToStorage,
  type ThemeMode,
  type WorkspacePreferences,
} from "../lib/preferences/preferences";
import {
  DatasetContext,
  type RecentDatasetEntry,
} from "./datasetContextInstance";

const MAX_RECENT_DATASETS = 10;

const DEFAULT_QUALITY_OPTIONS: QualityCheckOptions = {
  datePolicy: "strict_iso",
  checkSuspiciousWhitespace: true,
  checkInconsistentCategories: true,
  maxCategoricalCardinality: 25,
};

function getSystemPrefersDark(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function buildPreferencesWarning(issues: string[]): string | null {
  if (issues.length === 0) return null;
  if (issues.length === 1 && issues[0].startsWith("Saved preferences")) {
    return issues[0];
  }
  return `Some saved preferences were invalid and reset to defaults: ${issues.join(", ")}.`;
}

export function DatasetProvider({ children }: { children: ReactNode }) {
  const datasetSeqRef = useRef(0);
  const [initialPrefs] = useState(() => loadPreferencesFromStorage());
  const [activeDataset, setActiveDataset] = useState<ParsedDataset | null>(
    null,
  );
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);
  const [importPhase, setImportPhase] = useState<ImportPhase>("idle");
  const [lastError, setLastError] = useState<ParseError | null>(null);
  const [qualityOptions, setQualityOptions] = useState<QualityCheckOptions>(
    DEFAULT_QUALITY_OPTIONS,
  );
  const [preferences, setPreferences] = useState<WorkspacePreferences>(
    initialPrefs.preferences,
  );
  const preferencesRef = useRef<WorkspacePreferences>(initialPrefs.preferences);
  const [systemPrefersDark, setSystemPrefersDark] =
    useState<boolean>(getSystemPrefersDark);
  const systemPrefersDarkRef = useRef<boolean>(systemPrefersDark);
  const [preferencesWarning, setPreferencesWarning] = useState<string | null>(
    () =>
      initialPrefs.hadInvalidData
        ? buildPreferencesWarning(initialPrefs.issues)
        : null,
  );
  const [recentDatasets, setRecentDatasets] = useState<RecentDatasetEntry[]>(
    [],
  );
  const recentDatasetsRef = useRef<RecentDatasetEntry[]>(recentDatasets);

  useEffect(() => {
    recentDatasetsRef.current = recentDatasets;
  }, [recentDatasets]);

  const isDark = resolveIsDarkTheme(preferences.themeMode, systemPrefersDark);
  const hasRawRecords = Boolean(activeDataset?.rawRecords?.length);

  // Listen to OS color-scheme changes for "system" theme mode.
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      systemPrefersDarkRef.current = event.matches;
      setSystemPrefersDark(event.matches);
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  // Sync root .dark class and data-theme attribute whenever resolved theme changes.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    root.dataset.theme = isDark ? "dark" : "light";
  }, [isDark]);

  const setDataset = useCallback((dataset: ParsedDataset) => {
    datasetSeqRef.current += 1;
    const id = `ds_${datasetSeqRef.current}_${Date.now()}`;
    const entry: RecentDatasetEntry = {
      id,
      dataset,
      openedAt: new Date().toISOString(),
    };
    setActiveDataset(dataset);
    setActiveDatasetId(id);
    setLastError(null);
    setImportPhase("success");
    const nextRecent = [entry, ...recentDatasetsRef.current].slice(
      0,
      MAX_RECENT_DATASETS,
    );
    recentDatasetsRef.current = nextRecent;
    setRecentDatasets(nextRecent);
  }, []);

  const openRecentDataset = useCallback((entryId: string) => {
    const target = recentDatasetsRef.current.find(
      (entry) => entry.id === entryId,
    );
    if (!target) return;
    const updated: RecentDatasetEntry = {
      ...target,
      openedAt: new Date().toISOString(),
    };
    setActiveDataset(updated.dataset);
    setActiveDatasetId(updated.id);
    setLastError(null);
    setImportPhase("success");
    const nextRecent = [
      updated,
      ...recentDatasetsRef.current.filter((entry) => entry.id !== entryId),
    ];
    recentDatasetsRef.current = nextRecent;
    setRecentDatasets(nextRecent);
  }, []);

  const clearRecentDatasets = useCallback(() => {
    setRecentDatasets([]);
  }, []);

  const recordImportError = useCallback((error: ParseError) => {
    setLastError(error);
    setImportPhase("error");
  }, []);

  const clearImportError = useCallback(() => {
    setLastError(null);
    setImportPhase((prev) =>
      prev === "error" ? (activeDataset ? "success" : "idle") : prev,
    );
  }, [activeDataset]);

  // Compute next state and persist outside setPreferences so the state setter stays pure.
  const updatePreferences = useCallback(
    (patch: Partial<WorkspacePreferences>) => {
      const prev = preferencesRef.current;
      const clampedPreview =
        "maxPreviewRows" in patch
          ? clampPreviewRows(patch.maxPreviewRows)
          : null;
      const next: WorkspacePreferences = {
        themeMode: isValidThemeMode(patch.themeMode)
          ? patch.themeMode
          : prev.themeMode,
        defaultDelimiter: isValidDelimiter(patch.defaultDelimiter)
          ? patch.defaultDelimiter
          : prev.defaultDelimiter,
        maxPreviewRows: clampedPreview ?? prev.maxPreviewRows,
        defaultPageSize: isValidPageSize(patch.defaultPageSize)
          ? patch.defaultPageSize
          : prev.defaultPageSize,
        dateDisplayFormat: isValidDateFormat(patch.dateDisplayFormat)
          ? patch.dateDisplayFormat
          : prev.dateDisplayFormat,
        tableDensity: isValidTableDensity(patch.tableDensity)
          ? patch.tableDensity
          : prev.tableDensity,
      };
      preferencesRef.current = next;
      setPreferences(next);
      savePreferencesToStorage(next);
    },
    [],
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      if (!isValidThemeMode(mode)) return;
      updatePreferences({ themeMode: mode });
    },
    [updatePreferences],
  );

  const toggleTheme = useCallback(() => {
    const currentDark = resolveIsDarkTheme(
      preferencesRef.current.themeMode,
      systemPrefersDarkRef.current,
    );
    updatePreferences({ themeMode: currentDark ? "light" : "dark" });
  }, [updatePreferences]);

  const resetPreferences = useCallback(() => {
    const next = { ...DEFAULT_PREFERENCES };
    preferencesRef.current = next;
    setPreferences(next);
    setPreferencesWarning(null);
    savePreferencesToStorage(next);
  }, []);

  const dismissPreferencesWarning = useCallback(() => {
    setPreferencesWarning(null);
  }, []);

  const clearDataset = useCallback(() => {
    setActiveDataset(null);
    setActiveDatasetId(null);
    setLastError(null);
    setImportPhase("idle");
  }, []);

  const resetWorkspace = useCallback(() => {
    setActiveDataset(null);
    setActiveDatasetId(null);
    setLastError(null);
    setImportPhase("idle");
    setRecentDatasets([]);
    setQualityOptions(DEFAULT_QUALITY_OPTIONS);
    const nextPrefs = { ...DEFAULT_PREFERENCES };
    preferencesRef.current = nextPrefs;
    setPreferences(nextPrefs);
    setPreferencesWarning(null);
    savePreferencesToStorage(nextPrefs);
  }, []);

  return (
    <DatasetContext.Provider
      value={{
        activeDataset,
        activeDatasetId,
        hasRawRecords,
        importPhase,
        lastError,
        qualityOptions,
        preferences,
        isDark,
        preferencesWarning,
        recentDatasets,
        setDataset,
        openRecentDataset,
        clearRecentDatasets,
        recordImportError,
        clearImportError,
        setImportPhase,
        setQualityOptions,
        updatePreferences,
        setThemeMode,
        toggleTheme,
        resetPreferences,
        dismissPreferencesWarning,
        clearDataset,
        resetWorkspace,
      }}
    >
      {children}
    </DatasetContext.Provider>
  );
}
