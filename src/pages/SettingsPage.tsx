import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "../context/useTheme";
import { PageHeader } from "../components/common/PageHeader";
import {
  focusRing,
  inputBase,
  panel,
  selectBase,
} from "../components/ui/styles";

export function SettingsPage() {
  const { isDark, toggleTheme } = useTheme();
  const [defaultDelimiter, setDefaultDelimiter] = useState(",");
  const [maxPreviewRows, setMaxPreviewRows] = useState(100);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace / Preferences"
        title="Settings"
        description="Appearance and default parsing preferences for this workspace."
      />

      <div className="max-w-3xl space-y-4">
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
                Paper-light or ink-dark. Your choice is saved in this browser;
                the initial value follows your system setting.
              </p>
            </div>

            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex shrink-0 rounded-lg border border-border bg-raised p-0.5"
            >
              <button
                type="button"
                onClick={() => isDark && toggleTheme()}
                aria-pressed={!isDark}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium transition-colors ${focusRing} ${
                  !isDark
                    ? "bg-surface text-primary shadow-sm"
                    : "text-muted hover:text-primary"
                }`}
              >
                <Sun size={14} aria-hidden="true" />
                Light
              </button>
              <button
                type="button"
                onClick={() => !isDark && toggleTheme()}
                aria-pressed={isDark}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium transition-colors ${focusRing} ${
                  isDark
                    ? "bg-surface text-primary shadow-sm"
                    : "text-muted hover:text-primary"
                }`}
              >
                <Moon size={14} aria-hidden="true" />
                Dark
              </button>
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
                  Default delimiter
                </label>
                <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                  Used when parsing pasted tabular text.
                </p>
              </div>
              <select
                id="settings-delimiter"
                value={defaultDelimiter}
                onChange={(e) => setDefaultDelimiter(e.target.value)}
                className={`${selectBase} w-44 shrink-0 font-mono text-[12px]`}
              >
                <option value=",">Comma (,)</option>
                <option value={"\t"}>Tab (\t)</option>
                <option value=";">Semicolon (;)</option>
              </select>
            </div>

            <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <label
                  htmlFor="settings-preview-limit"
                  className="text-[13.5px] font-medium text-primary"
                >
                  Preview row limit
                </label>
                <p className="mt-0.5 max-w-md text-pretty text-[12px] leading-relaxed text-muted">
                  Maximum number of rows rendered in the initial preview — the
                  dataset itself is never truncated.
                </p>
              </div>
              <input
                id="settings-preview-limit"
                type="number"
                min={10}
                max={1000}
                step={10}
                value={maxPreviewRows}
                onChange={(e) => setMaxPreviewRows(Number(e.target.value))}
                className={`${inputBase} w-28 shrink-0 font-mono text-[12px]`}
              />
            </div>
          </div>

          <p className="border-t border-border bg-raised/40 px-4 py-2.5 text-[11px] text-muted sm:px-5">
            Parsing defaults are held for this session on this device.
          </p>
        </section>
      </div>
    </div>
  );
}

export default SettingsPage;
