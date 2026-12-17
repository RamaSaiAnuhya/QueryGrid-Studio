import { useState } from "react";
import { useTheme } from "../context/ThemeContext";

export function SettingsPage() {
  const { isDark, toggleTheme } = useTheme();
  const [defaultDelimiter, setDefaultDelimiter] = useState(",");
  const [maxPreviewRows, setMaxPreviewRows] = useState(100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Settings</h1>
        <p className="mt-1 text-sm text-muted">
          Configure appearance and default dataset parsing preferences.
        </p>
      </div>

      <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
        {/* Theme */}
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <h2 className="text-sm font-semibold text-primary">Dark Mode</h2>
            <p className="text-xs text-muted">
              Switch between light and dark theme across the workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={isDark}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
              isDark
                ? "bg-accent text-white"
                : "border border-border bg-background text-primary hover:border-accent"
            }`}
          >
            {isDark ? "Enabled" : "Disabled"}
          </button>
        </div>

        {/* Default Delimiter */}
        <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-primary">
              Default Delimiter
            </h2>
            <p className="text-xs text-muted">
              Used when parsing pasted tabular text.
            </p>
          </div>
          <select
            value={defaultDelimiter}
            onChange={(e) => setDefaultDelimiter(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-2 text-sm text-primary focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <option value=",">Comma (,)</option>
            <option value="\t">Tab (\t)</option>
            <option value=";">Semicolon (;)</option>
          </select>
        </div>

        {/* Max Preview Rows */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-primary">
              Preview Row Limit
            </h2>
            <p className="text-xs text-muted">
              Maximum number of rows displayed in the initial preview table.
            </p>
          </div>
          <input
            type="number"
            min={10}
            max={1000}
            step={10}
            value={maxPreviewRows}
            onChange={(e) => setMaxPreviewRows(Number(e.target.value))}
            className="w-28 rounded-md border border-border bg-background px-3 py-2 text-sm text-primary focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          />
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;
