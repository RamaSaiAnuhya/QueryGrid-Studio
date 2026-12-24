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
import {
  btnPrimary,
  btnSecondary,
  btnSm,
  inputBase,
  selectBase,
} from "../../components/ui/styles";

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
    <div className="space-y-2 rounded-lg border border-border bg-surface p-3 text-xs">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="filter-preset-select" className="eyebrow">
            Presets
          </label>
          <select
            id="filter-preset-select"
            value={selectedPresetId}
            onChange={(e) => handleApply(e.target.value)}
            className={`${selectBase} min-w-47.5 font-mono text-[11.5px]`}
          >
            <option value="">Load a saved preset…</option>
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
              className={`${btnSm} hover:border-danger/50 hover:text-danger`}
            >
              Delete
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label htmlFor="filter-preset-name" className="sr-only">
            Preset name
          </label>
          <input
            id="filter-preset-name"
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset name…"
            className={`${inputBase} w-40`}
          />
          <button
            type="button"
            onClick={handleSaveNew}
            className={`${btnPrimary} h-8 px-3 text-xs`}
          >
            Save preset
          </button>
          {selectedPresetId && (
            <button
              type="button"
              onClick={handleUpdateSelected}
              className={`${btnSecondary} h-8 px-3 text-xs`}
            >
              Update
            </button>
          )}
        </div>
      </div>

      {lastWarning && (
        <p
          role="status"
          className="rounded-md border border-warning/35 bg-warning/10 px-2.5 py-1.5 text-[11px] text-warning"
        >
          {lastWarning}
        </p>
      )}
    </div>
  );
}

export default FilterPresetsBar;
