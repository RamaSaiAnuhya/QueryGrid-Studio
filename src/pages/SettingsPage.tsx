import { useState } from "react";
import {
  AlertTriangle,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { useDataset } from "../context/useDataset";
import type {
  DateDisplayFormat,
  DelimiterPreference,
  PageSizePreference,
  TableDensity,
  ThemeMode,
} from "../context/datasetContextInstance";
import { useToast } from "../context/useToast";
import { ALLOWED_PAGE_SIZES } from "../lib/preferences/preferences";
import { formatCellValue } from "../lib/table/formatCellValue";
import { PageHeader } from "../components/common/PageHeader";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import {
  btnGhost,
  focusRing,
  inputBase,
  panel,
  selectBase,
} from "../components/ui/styles";

const SAMPLE_ISO_DATE = "2025-03-14";

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

const DENSITY_OPTIONS: Array<{ value: TableDensity; label: string }> = [
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
  { value: "spacious", label: "Spacious" },
];

export function SettingsPage() {
  const {
    isDark,
    preferences,
    preferencesWarning,
    activeDataset,
    recentDatasets,
    setThemeMode,
    updatePreferences,
    resetPreferences,
    dismissPreferencesWarning,
    resetWorkspace,
  } = useDataset();
  const { showToast } = useToast();

  const [previewDraft, setPreviewDraft] = useState(
    String(preferences.maxPreviewRows),
  );
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    null | "preferences" | "workspace"
  >(null);

  const previewInputValue =
    previewError !== null ? previewDraft : String(preferences.maxPreviewRows);

  const datePreview = formatCellValue(SAMPLE_ISO_DATE, {
    inferredType: "date",
    dateFormat: preferences.dateDisplayFormat,
  }).text;

  const handlePreviewChange = (raw: string) => {
    setPreviewDraft(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setPreviewError("Enter a whole number between 1 and 100.");
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      setPreviewError("Preview rows must be a whole number from 1 to 100.");
      return;
    }
    setPreviewError(null);
    updatePreferences({ maxPreviewRows: parsed });
  };

  const handlePreviewBlur = () => {
    if (previewError) {
      setPreviewDraft(String(preferences.maxPreviewRows));
      setPreviewError(null);
    }
  };

  const handleConfirm = () => {
    if (confirmAction === "preferences") {
      resetPreferences();
      setPreviewDraft("5");
      setPreviewError(null);
      showToast({
        tone: "success",
        title: "Preferences reset",
        description: "Restored default theme, display, and parsing settings.",
      });
    } else if (confirmAction === "workspace") {
      resetWorkspace();
      setPreviewDraft("5");
      setPreviewError(null);
      showToast({
        tone: "success",
        title: "Workspace reset",
        description:
          "Cleared active dataset, session history, and saved preferences.",
      });
    }
    setConfirmAction(null);
  };

  const hasWorkspaceData = Boolean(activeDataset) || recentDatasets.length > 0;
  const isDefaultPrefs =
    preferences.themeMode === "system" &&
    preferences.defaultDelimiter === "auto" &&
    preferences.maxPreviewRows === 5 &&
    preferences.defaultPageSize === 25 &&
    preferences.dateDisplayFormat === "short" &&
    preferences.tableDensity === "comfortable";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace / Preferences"
        title="Settings"
        description="Appearance, table display, and default parsing preferences for this workspace."
      />

      <div className="max-w-3xl space-y-4">
        {preferencesWarning && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-xs text-warning"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                size={15}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <div className="space-y-0.5">
                <p className="font-semibold">
                  Invalid saved settings recovered
                </p>
                <p>{preferencesWarning}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissPreferencesWarning}
              aria-label="Dismiss saved settings warning"
              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-warning hover:bg-warning/15 ${focusRing}`}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        )}

        <section
          aria-labelledby="settings-appearance"
          className={`${panel} overflow-hidden`}
        >
          <header className="border-b border-border px-4 py-3 sm:px-5">
            <p id="settings-appearance" className="eyebrow">
              Appearance
            </p>
          </header>

          <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <h2 className="text-[13.5px] font-medium text-primary">Theme</h2>
              <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                Paper-light, ink-dark, or follow your system preference
                {preferences.themeMode === "system"
                  ? ` (currently ${isDark ? "dark" : "light"})`
                  : ""}
                . Saved with your workspace preferences.
              </p>
            </div>

            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex shrink-0 rounded-lg border border-border bg-raised p-0.5"
            >
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = preferences.themeMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setThemeMode(option.value)}
                    aria-pressed={active}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors ${focusRing} ${
                      active
                        ? "bg-primary text-background"
                        : "text-muted hover:text-primary"
                    }`}
                  >
                    <Icon size={14} aria-hidden="true" />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="settings-display"
          className={`${panel} overflow-hidden`}
        >
          <header className="border-b border-border px-4 py-3 sm:px-5">
            <p id="settings-display" className="eyebrow">
              Table &amp; display
            </p>
          </header>

          <div className="divide-y divide-border">
            <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <label
                  htmlFor="settings-page-size"
                  className="text-[13.5px] font-medium text-primary"
                >
                  Default page size
                </label>
                <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                  Initial number of rows shown per page when opening a dataset.
                  You can temporarily switch up to 1,000 rows per page inside
                  the table.
                </p>
              </div>
              <select
                id="settings-page-size"
                value={preferences.defaultPageSize}
                onChange={(e) => {
                  const next = Number(e.target.value) as PageSizePreference;
                  updatePreferences({ defaultPageSize: next });
                }}
                className={`${selectBase} w-36 shrink-0 font-mono text-[12px]`}
              >
                {ALLOWED_PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size} rows
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <label
                  htmlFor="settings-date-format"
                  className="text-[13.5px] font-medium text-primary"
                >
                  Date display format
                </label>
                <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                  Controls how ISO date columns render in the preview and data
                  table. Preview:{" "}
                  <span className="font-mono text-primary">{datePreview}</span>
                </p>
              </div>
              <select
                id="settings-date-format"
                value={preferences.dateDisplayFormat}
                onChange={(e) =>
                  updatePreferences({
                    dateDisplayFormat: e.target.value as DateDisplayFormat,
                  })
                }
                className={`${selectBase} w-48 shrink-0 font-mono text-[12px]`}
              >
                <option value="short">Short (Mar 14, 2025)</option>
                <option value="iso">ISO (2025-03-14)</option>
                <option value="long">Long (March 14, 2025)</option>
                <option value="numeric">Numeric (03/14/2025)</option>
              </select>
            </div>

            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <h2 className="text-[13.5px] font-medium text-primary">
                  Table density
                </h2>
                <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                  Row padding and line height for data grids and dashboard
                  previews.
                </p>
              </div>
              <div
                role="group"
                aria-label="Table density"
                className="inline-flex shrink-0 rounded-lg border border-border bg-raised p-0.5"
              >
                {DENSITY_OPTIONS.map((option) => {
                  const active = preferences.tableDensity === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() =>
                        updatePreferences({ tableDensity: option.value })
                      }
                      aria-pressed={active}
                      className={`inline-flex h-8 items-center rounded-md px-2.5 text-[12px] font-medium transition-colors ${focusRing} ${
                        active
                          ? "bg-primary text-background"
                          : "text-muted hover:text-primary"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="settings-parsing"
          className={`${panel} overflow-hidden`}
        >
          <header className="border-b border-border px-4 py-3 sm:px-5">
            <p id="settings-parsing" className="eyebrow">
              Parsing defaults
            </p>
          </header>

          <div className="divide-y divide-border">
            <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <label
                  htmlFor="settings-delimiter"
                  className="text-[13.5px] font-medium text-primary"
                >
                  Default CSV delimiter
                </label>
                <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                  Used for uploaded and pasted delimited text. Auto-detect
                  handles comma, semicolon, and tab files automatically.
                </p>
              </div>
              <select
                id="settings-delimiter"
                value={preferences.defaultDelimiter}
                onChange={(e) =>
                  updatePreferences({
                    defaultDelimiter: e.target.value as DelimiterPreference,
                  })
                }
                className={`${selectBase} w-44 shrink-0 font-mono text-[12px]`}
              >
                <option value="auto">Auto-detect</option>
                <option value=",">Comma (,)</option>
                <option value={"\t"}>Tab (\t)</option>
                <option value=";">Semicolon (;)</option>
              </select>
            </div>

            <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5">
              <div className="min-w-0">
                <label
                  htmlFor="settings-preview-limit"
                  className="text-[13.5px] font-medium text-primary"
                >
                  Dashboard preview rows
                </label>
                <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                  Maximum number of rows rendered in the Dashboard preview table
                  (1–100) — the dataset itself is never truncated.
                </p>
                {previewError && (
                  <p role="alert" className="mt-1 text-[11.5px] text-danger">
                    {previewError}
                  </p>
                )}
              </div>
              <input
                id="settings-preview-limit"
                type="number"
                min={1}
                max={100}
                step={1}
                value={previewInputValue}
                aria-invalid={Boolean(previewError)}
                onChange={(e) => handlePreviewChange(e.target.value)}
                onBlur={handlePreviewBlur}
                className={`${inputBase} w-28 shrink-0 font-mono text-[12px] ${
                  previewError ? "border-danger focus:border-danger" : ""
                }`}
              />
            </div>
          </div>

          <p className="border-t border-border bg-raised/40 px-4 py-2.5 text-[11.5px] text-muted sm:px-5">
            Changes apply immediately and are validated before loading from
            browser storage.
          </p>
        </section>

        <section
          aria-labelledby="settings-reset"
          className={`${panel} overflow-hidden`}
        >
          <header className="border-b border-border px-4 py-3 sm:px-5">
            <p id="settings-reset" className="eyebrow">
              Reset
            </p>
          </header>

          <div className="divide-y divide-border">
            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <h2 className="text-[13.5px] font-medium text-primary">
                  Reset preferences
                </h2>
                <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                  Restore default theme, page size, date format, table density,
                  and parsing options without clearing your loaded dataset.
                </p>
              </div>
              <button
                type="button"
                disabled={isDefaultPrefs}
                onClick={() => setConfirmAction("preferences")}
                className={`${btnGhost} shrink-0 border border-border`}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reset preferences
              </button>
            </div>

            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <h2 className="text-[13.5px] font-medium text-danger">
                  Reset workspace
                </h2>
                <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                  Clears the active dataset, session history, quality options,
                  and saved preferences.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction("workspace")}
                disabled={!hasWorkspaceData && isDefaultPrefs}
                className={`inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-danger/35 bg-danger/10 px-3.5 text-[13px] font-medium text-danger transition-colors hover:bg-danger/15 disabled:cursor-not-allowed disabled:opacity-45 ${focusRing}`}
              >
                <Trash2 size={14} aria-hidden="true" />
                Reset workspace
              </button>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        isOpen={confirmAction !== null}
        title={
          confirmAction === "workspace"
            ? "Reset entire workspace?"
            : "Reset preferences to defaults?"
        }
        description={
          confirmAction === "workspace"
            ? "This will clear your currently loaded dataset, recent dataset history, quality policy, and all saved preferences. This action cannot be undone."
            : "This restores default theme (System), page size (25), date format (Short), table density (Comfortable), delimiter (Auto), and preview rows (5)."
        }
        confirmLabel={
          confirmAction === "workspace"
            ? "Reset workspace"
            : "Reset preferences"
        }
        tone={confirmAction === "workspace" ? "danger" : "default"}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirm}
      />
    </div>
  );
}

export default SettingsPage;
