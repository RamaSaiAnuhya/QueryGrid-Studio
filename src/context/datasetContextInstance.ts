import { createContext } from "react";
import type {
  ImportPhase,
  ParseError,
  ParsedDataset,
} from "../lib/parsers/types";
import type { QualityCheckOptions } from "../lib/quality";
import type {
  DateDisplayFormat,
  DelimiterPreference,
  PageSizePreference,
  TableDensity,
  ThemeMode,
  WorkspacePreferences,
} from "../lib/preferences/preferences";

export type {
  DateDisplayFormat,
  DelimiterPreference,
  PageSizePreference,
  TableDensity,
  ThemeMode,
  WorkspacePreferences,
};

export interface RecentDatasetEntry {
  id: string;
  dataset: ParsedDataset;
  openedAt: string;
}

export interface DatasetContextValue {
  /** Most recently parsed dataset; remains untouched when a later import fails. */
  activeDataset: ParsedDataset | null;
  /** Unique ID assigned per import/load to avoid key collisions across files. */
  activeDatasetId: string | null;
  /** Whether the active dataset includes structured JSON records for nested inspection. */
  hasRawRecords: boolean;
  /** Current import lifecycle phase for UI banners/badges. */
  importPhase: ImportPhase;
  /** Last error from a failed import attempt (does not clear activeDataset). */
  lastError: ParseError | null;
  /** Shared data-quality policy used by both Dashboard and Workbench. */
  qualityOptions: QualityCheckOptions;
  /** Unified workspace preferences (including themeMode) persisted in localStorage. */
  preferences: WorkspacePreferences;
  /** Resolved dark-mode boolean derived from preferences.themeMode and OS setting. */
  isDark: boolean;
  /** Warning message if saved localStorage preferences were invalid and reset. */
  preferencesWarning: string | null;
  /** Real datasets opened during this session (most recent first). */
  recentDatasets: RecentDatasetEntry[];
  /** Commit a newly parsed dataset as the active dataset. */
  setDataset: (dataset: ParsedDataset) => void;
  /** Restore a dataset entry from session history without duplicating it. */
  openRecentDataset: (entryId: string) => void;
  /** Remove all session history entries. */
  clearRecentDatasets: () => void;
  /** Record a parse/import failure without clearing activeDataset. */
  recordImportError: (error: ParseError) => void;
  /** Dismiss the latest import error banner. */
  clearImportError: () => void;
  /** Update the current import phase. */
  setImportPhase: (phase: ImportPhase) => void;
  /** Update shared quality profiler options. */
  setQualityOptions: (next: QualityCheckOptions) => void;
  /** Update persisted workspace preferences (pure state update + storage write). */
  updatePreferences: (patch: Partial<WorkspacePreferences>) => void;
  /** Set theme mode ("light" | "dark" | "system") in unified preferences. */
  setThemeMode: (mode: ThemeMode) => void;
  /** Toggle explicitly between light and dark theme modes. */
  toggleTheme: () => void;
  /** Reset workspace preferences (including themeMode) to defaults. */
  resetPreferences: () => void;
  /** Dismiss the invalid saved preferences notice. */
  dismissPreferencesWarning: () => void;
  /** Explicitly clear the active dataset and reset status. */
  clearDataset: () => void;
  /** Reset the entire workspace (active dataset, history, quality options, and preferences). */
  resetWorkspace: () => void;
}

export const DatasetContext = createContext<DatasetContextValue | undefined>(
  undefined,
);
