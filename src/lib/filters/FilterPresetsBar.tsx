import { useState } from "react";
import type { FilterExpression } from "../../lib/filters/filterAst";
import {
  countPresetCompatibility,
  deleteFilterPreset,
  hydratePresetExpression,
  loadFilterPresets,
  upsertFilterPreset,
  type PresetHydrationResult,
  type SavedFilterPreset,
} from "../../lib/filters/filterPresets";

export interface FilterPresetsBarProps {
  currentExpression: FilterExpression;
  availableColumns: readonly string[];
  onApplyPreset: (
    result: PresetHydrationResult,
    preset: SavedFilterPreset,
  ) => void;
}

export function FilterPresetsBar({
  currentExpression,
  availableColumns,
  onApplyPreset,
}: FilterPresetsBarProps) {
  const [presets, setPresets] = useState<SavedFilterPreset[]>(() =>
    loadFilterPresets(),
  );
  const [presetName, setPresetName] = useState("");
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [lastWarning, setLastWarning] = useState<string | null>(null);

  const handleSaveNew = () => {
    const next = upsertFilterPreset(presetName, currentExpression, {
      availableColumns,
    });
    setPresets(next);
    setSelectedPresetId(next[0]?.id ?? "");
    setPresetName("");
    setLastWarning(null);
  };

  const handleUpdateSelected = () => {
    if (!selectedPresetId) return;
    const current = presets.find((p) => p.id === selectedPresetId);
    const next = upsertFilterPreset(
      presetName.trim() || current?.name || "Untitled preset",
      currentExpression,
      { presetId: selectedPresetId, availableColumns },
    );
    setPresets(next);
    setPresetName("");
    setLastWarning(null);
  };

  const handleApply = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = presets.find((p) => p.id === presetId);
    if (!preset) return;

    const hydrated = hydratePresetExpression(preset, availableColumns);
    if (hydrated.missingColumns.length > 0) {
      setLastWarning(
        `Disabled ${hydrated.disabledMissingCount} condition(s) referencing missing column(s): ${hydrated.missingColumns.join(", ")}.`,
      );
    } else {
      setLastWarning(null);
    }
    onApplyPreset(hydrated, preset);
  };

  const handleDelete = (presetId: string) => {
    const next = deleteFilterPreset(presetId);
    setPresets(next);
    if (selectedPresetId === presetId) {
      setSelectedPresetId("");
    }
    setLastWarning(null);
  };

  return (
    <div className="space-y-2 rounded-lg border border-border bg-background/50 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="filter-preset-select"
            className="font-medium text-primary"
          >
            Presets
          </label>
          <select
            id="filter-preset-select"
            value={selectedPresetId}
            onChange={(e) => handleApply(e.target.value)}
            className="min-w-48 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <option value="">Load a saved preset...</option>
            {presets.map((preset) => {
              const compat = countPresetCompatibility(preset, availableColumns);
              const compatLabel =
                compat.total > 0
                  ? ` (${compat.matched}/${compat.total} cols)`
                  : "";
              return (
                <option key={preset.id} value={preset.id}>
                  {preset.name} · {preset.combinator}
                  {compatLabel}
                </option>
              );
            })}
          </select>

          {selectedPresetId && (
            <button
              type="button"
              onClick={() => handleDelete(selectedPresetId)}
              className="rounded-md border border-border px-2.5 py-1.5 font-medium text-muted transition-colors hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-400"
            >
              Delete
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="filter-preset-name" className="sr-only">
            Preset name
          </label>
          <input
            id="filter-preset-name"
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset name..."
            className="w-44 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-primary placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
          <button
            type="button"
            onClick={handleSaveNew}
            className="rounded-md bg-accent px-3 py-1.5 font-medium text-white transition-opacity hover:opacity-90"
          >
            Save as Preset
          </button>
          {selectedPresetId && (
            <button
              type="button"
              onClick={handleUpdateSelected}
              className="rounded-md border border-border bg-surface px-2.5 py-1.5 font-medium text-primary transition-colors hover:bg-background"
            >
              Update Selected
            </button>
          )}
        </div>
      </div>

      {lastWarning && (
        <p
          role="status"
          className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-700 dark:text-amber-300"
        >
          {lastWarning}
        </p>
      )}
    </div>
  );
}

export default FilterPresetsBar;
