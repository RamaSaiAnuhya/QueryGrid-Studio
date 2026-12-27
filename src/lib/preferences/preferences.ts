export type ThemeMode = "light" | "dark" | "system";
export type DelimiterPreference = "auto" | "," | "\t" | ";";
export type PageSizePreference = 10 | 25 | 50 | 100;
export type DateDisplayFormat = "short" | "iso" | "long" | "numeric";
export type TableDensity = "compact" | "comfortable" | "spacious";

export interface WorkspacePreferences {
  themeMode: ThemeMode;
  defaultDelimiter: DelimiterPreference;
  maxPreviewRows: number;
  defaultPageSize: PageSizePreference;
  dateDisplayFormat: DateDisplayFormat;
  tableDensity: TableDensity;
}

export interface PreferencesLoadResult {
  preferences: WorkspacePreferences;
  hadInvalidData: boolean;
  issues: string[];
  migratedLegacyTheme: boolean;
}

export const PREFS_STORAGE_KEY = "querygrid.preferences.v1";
export const LEGACY_THEME_STORAGE_KEY = "theme";

export const ALLOWED_PAGE_SIZES: readonly PageSizePreference[] = [
  10, 25, 50, 100,
];
export const ALLOWED_DELIMITERS: readonly DelimiterPreference[] = [
  "auto",
  ",",
  "\t",
  ";",
];
export const ALLOWED_DATE_FORMATS: readonly DateDisplayFormat[] = [
  "short",
  "iso",
  "long",
  "numeric",
];
export const ALLOWED_TABLE_DENSITIES: readonly TableDensity[] = [
  "compact",
  "comfortable",
  "spacious",
];
export const ALLOWED_THEME_MODES: readonly ThemeMode[] = [
  "light",
  "dark",
  "system",
];

export const DEFAULT_PREFERENCES: WorkspacePreferences = {
  themeMode: "system",
  defaultDelimiter: "auto",
  maxPreviewRows: 5,
  defaultPageSize: 25,
  dateDisplayFormat: "short",
  tableDensity: "comfortable",
};

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark" || value === "system";
}

export function isValidDelimiter(value: unknown): value is DelimiterPreference {
  return value === "auto" || value === "," || value === "\t" || value === ";";
}

export function isValidPageSize(value: unknown): value is PageSizePreference {
  return (
    typeof value === "number" &&
    ALLOWED_PAGE_SIZES.includes(value as PageSizePreference)
  );
}

export function isValidDateFormat(value: unknown): value is DateDisplayFormat {
  return (
    value === "short" ||
    value === "iso" ||
    value === "long" ||
    value === "numeric"
  );
}

export function isValidTableDensity(value: unknown): value is TableDensity {
  return value === "compact" || value === "comfortable" || value === "spacious";
}

export function clampPreviewRows(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return Math.min(100, Math.max(1, rounded));
}

export function resolveIsDarkTheme(
  mode: ThemeMode,
  systemPrefersDark: boolean,
): boolean {
  return mode === "system" ? systemPrefersDark : mode === "dark";
}

export function validatePreferencesPayload(
  raw: string | null,
  legacyThemeRaw: string | null = null,
): PreferencesLoadResult {
  const issues: string[] = [];
  let migratedLegacyTheme = false;

  const parseLegacyTheme = (): ThemeMode | null => {
    if (legacyThemeRaw === null || legacyThemeRaw === "") return null;
    if (isValidThemeMode(legacyThemeRaw)) {
      migratedLegacyTheme = true;
      return legacyThemeRaw;
    }
    issues.push("themeMode");
    return null;
  };

  if (raw === null || raw.trim() === "") {
    const legacyTheme = parseLegacyTheme();
    return {
      preferences: {
        ...DEFAULT_PREFERENCES,
        themeMode: legacyTheme ?? DEFAULT_PREFERENCES.themeMode,
      },
      hadInvalidData: issues.length > 0,
      issues,
      migratedLegacyTheme,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const legacyTheme = parseLegacyTheme();
    return {
      preferences: {
        ...DEFAULT_PREFERENCES,
        themeMode: legacyTheme ?? DEFAULT_PREFERENCES.themeMode,
      },
      hadInvalidData: true,
      issues: ["Saved preferences JSON was malformed and reset to defaults."],
      migratedLegacyTheme,
    };
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    const legacyTheme = parseLegacyTheme();
    return {
      preferences: {
        ...DEFAULT_PREFERENCES,
        themeMode: legacyTheme ?? DEFAULT_PREFERENCES.themeMode,
      },
      hadInvalidData: true,
      issues: ["Saved preferences had an unexpected format and were reset."],
      migratedLegacyTheme,
    };
  }

  const record = parsed as Record<string, unknown>;

  let themeMode = DEFAULT_PREFERENCES.themeMode;
  if ("themeMode" in record) {
    if (isValidThemeMode(record.themeMode)) {
      themeMode = record.themeMode;
    } else {
      issues.push("themeMode");
    }
  } else {
    const legacyTheme = parseLegacyTheme();
    if (legacyTheme !== null) {
      themeMode = legacyTheme;
    }
  }

  let defaultDelimiter = DEFAULT_PREFERENCES.defaultDelimiter;
  if ("defaultDelimiter" in record) {
    if (isValidDelimiter(record.defaultDelimiter)) {
      defaultDelimiter = record.defaultDelimiter;
    } else {
      issues.push("defaultDelimiter");
    }
  }

  let maxPreviewRows = DEFAULT_PREFERENCES.maxPreviewRows;
  if ("maxPreviewRows" in record) {
    const clamped = clampPreviewRows(record.maxPreviewRows);
    if (clamped !== null) {
      maxPreviewRows = clamped;
      if (clamped !== record.maxPreviewRows) {
        issues.push("maxPreviewRows (clamped to 1–100)");
      }
    } else {
      issues.push("maxPreviewRows");
    }
  }

  let defaultPageSize = DEFAULT_PREFERENCES.defaultPageSize;
  if ("defaultPageSize" in record) {
    if (isValidPageSize(record.defaultPageSize)) {
      defaultPageSize = record.defaultPageSize;
    } else {
      issues.push("defaultPageSize");
    }
  }

  let dateDisplayFormat = DEFAULT_PREFERENCES.dateDisplayFormat;
  if ("dateDisplayFormat" in record) {
    if (isValidDateFormat(record.dateDisplayFormat)) {
      dateDisplayFormat = record.dateDisplayFormat;
    } else {
      issues.push("dateDisplayFormat");
    }
  }

  let tableDensity = DEFAULT_PREFERENCES.tableDensity;
  if ("tableDensity" in record) {
    if (isValidTableDensity(record.tableDensity)) {
      tableDensity = record.tableDensity;
    } else {
      issues.push("tableDensity");
    }
  }

  return {
    preferences: {
      themeMode,
      defaultDelimiter,
      maxPreviewRows,
      defaultPageSize,
      dateDisplayFormat,
      tableDensity,
    },
    hadInvalidData: issues.length > 0,
    issues,
    migratedLegacyTheme,
  };
}

export function loadPreferencesFromStorage(): PreferencesLoadResult {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    const legacyTheme = localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    const result = validatePreferencesPayload(raw, legacyTheme);
    if (result.hadInvalidData || result.migratedLegacyTheme) {
      savePreferencesToStorage(result.preferences);
    }
    if (legacyTheme !== null) {
      localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
    }
    return result;
  } catch {
    return {
      preferences: { ...DEFAULT_PREFERENCES },
      hadInvalidData: false,
      issues: [],
      migratedLegacyTheme: false,
    };
  }
}

export function savePreferencesToStorage(prefs: WorkspacePreferences): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
  } catch {
    /* Ignore storage access/quota errors. */
  }
}

export function getDensityCellPadding(density: TableDensity): string {
  switch (density) {
    case "compact":
      return "px-2.5 py-1 text-[11.5px] leading-4";
    case "spacious":
      return "px-4 py-3 text-[12.5px] leading-6";
    case "comfortable":
    default:
      return "px-3 py-2 text-[12px] leading-5";
  }
}
