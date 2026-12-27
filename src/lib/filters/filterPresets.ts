import {
  createGroupNode,
  isFilterGroup,
  type FilterCombinator,
  type FilterExpression,
  type FilterGroupNode,
  type FilterNode,
} from "./filterAst";
import { validateCondition } from "./validateCondition";

const STORAGE_KEY = "querygrid.filterPresets.v1";

export interface SavedFilterPreset {
  id: string;
  name: string;
  combinator: FilterCombinator;
  expression: FilterExpression;
  /** Optional column-name hint for UI badges; never used to block reuse. */
  columnHints?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PresetHydrationResult {
  expression: FilterExpression;
  missingColumns: string[];
  totalConditions: number;
  disabledMissingCount: number;
}

function createPresetId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `preset_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `preset_${Math.random().toString(36).slice(2, 10)}`;
}

function collectColumnIds(node: FilterNode, out: Set<string>): void {
  if (node.kind === "condition") {
    if (node.columnId.trim()) out.add(node.columnId);
    return;
  }
  for (const child of node.nodes) {
    collectColumnIds(child, out);
  }
}

function hydrateNode(
  node: FilterNode,
  availableSet: ReadonlySet<string>,
  missingSet: Set<string>,
  stats: { totalConditions: number; disabledMissingCount: number },
): FilterNode {
  if (node.kind === "condition") {
    stats.totalConditions += 1;
    const exists = availableSet.has(node.columnId);
    if (!exists) {
      if (node.columnId.trim()) missingSet.add(node.columnId);
      const wasEnabled = node.enabled !== false;
      if (wasEnabled) stats.disabledMissingCount += 1;
      return {
        ...node,
        enabled: false,
      };
    }
    return { ...node };
  }

  return {
    ...node,
    nodes: node.nodes.map((child) =>
      hydrateNode(child, availableSet, missingSet, stats),
    ),
  };
}

export function hydratePresetExpression(
  preset: SavedFilterPreset,
  availableColumns: readonly string[],
): PresetHydrationResult {
  const availableSet = new Set(availableColumns);
  const missingSet = new Set<string>();
  const stats = { totalConditions: 0, disabledMissingCount: 0 };

  const root = hydrateNode(
    preset.expression.root,
    availableSet,
    missingSet,
    stats,
  );

  const normalizedRoot: FilterGroupNode = isFilterGroup(root)
    ? { ...root, combinator: preset.combinator }
    : createGroupNode(preset.combinator, [root]);

  return {
    expression: {
      version: 1,
      root: normalizedRoot,
    },
    missingColumns: Array.from(missingSet),
    totalConditions: stats.totalConditions,
    disabledMissingCount: stats.disabledMissingCount,
  };
}

const MAX_FILTER_DEPTH = 16;

function isValidConditionNode(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const node = value as Record<string, unknown>;
  if (node.kind !== "condition") return false;
  if (typeof node.id !== "string" || typeof node.columnId !== "string") {
    return false;
  }
  if (typeof node.operator !== "string") return false;
  if (node.enabled !== undefined && typeof node.enabled !== "boolean") {
    return false;
  }
  if (
    node.caseSensitive !== undefined &&
    typeof node.caseSensitive !== "boolean"
  ) {
    return false;
  }
  return true;
}

function isValidFilterGroup(value: unknown, depth: number): boolean {
  if (depth > MAX_FILTER_DEPTH) return false;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const node = value as Record<string, unknown>;
  if (node.kind !== "group") return false;
  if (typeof node.id !== "string") return false;
  if (node.combinator !== "AND" && node.combinator !== "OR") return false;
  if (node.enabled !== undefined && typeof node.enabled !== "boolean") {
    return false;
  }
  if (!Array.isArray(node.nodes)) return false;
  return node.nodes.every((child) => isValidFilterNode(child, depth + 1));
}

function isValidFilterNode(value: unknown, depth: number): boolean {
  if (depth > MAX_FILTER_DEPTH) return false;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const kind = (value as Record<string, unknown>).kind;
  if (kind === "condition") return isValidConditionNode(value);
  if (kind === "group") return isValidFilterGroup(value, depth);
  return false;
}

function isValidFilterExpression(value: unknown): value is FilterExpression {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const expr = value as Record<string, unknown>;
  if (expr.version !== 1) return false;
  return isValidFilterGroup(expr.root, 0);
}

function isValidSavedPreset(value: unknown): value is SavedFilterPreset {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.id !== "string" ||
    !candidate.id.trim() ||
    typeof candidate.name !== "string" ||
    (candidate.combinator !== "AND" && candidate.combinator !== "OR")
  ) {
    return false;
  }
  if (
    candidate.columnHints !== undefined &&
    (!Array.isArray(candidate.columnHints) ||
      !candidate.columnHints.every((col) => typeof col === "string"))
  ) {
    return false;
  }
  return isValidFilterExpression(candidate.expression);
}

export function loadFilterPresets(): SavedFilterPreset[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(isValidSavedPreset);
  } catch {
    return [];
  }
}

export function saveFilterPresets(presets: readonly SavedFilterPreset[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Ignore quota or storage-disabled errors; presets remain in memory.
  }
}

export function upsertFilterPreset(
  name: string,
  expression: FilterExpression,
  options?: { presetId?: string; availableColumns?: readonly string[] },
): SavedFilterPreset[] {
  const trimmedName = name.trim() || "Untitled preset";
  const now = new Date().toISOString();
  const existing = loadFilterPresets();

  const colSet = new Set<string>();
  collectColumnIds(expression.root, colSet);

  const combinator = expression.root.combinator;

  if (options?.presetId) {
    const next = existing.map((preset) =>
      preset.id === options.presetId
        ? {
            ...preset,
            name: trimmedName,
            combinator,
            expression,
            columnHints: Array.from(colSet),
            updatedAt: now,
          }
        : preset,
    );
    saveFilterPresets(next);
    return next;
  }

  const created: SavedFilterPreset = {
    id: createPresetId(),
    name: trimmedName,
    combinator,
    expression,
    columnHints: Array.from(colSet),
    createdAt: now,
    updatedAt: now,
  };

  const next = [created, ...existing];
  saveFilterPresets(next);
  return next;
}

export function deleteFilterPreset(presetId: string): SavedFilterPreset[] {
  const next = loadFilterPresets().filter((preset) => preset.id !== presetId);
  saveFilterPresets(next);
  return next;
}

export function countPresetCompatibility(
  preset: SavedFilterPreset,
  availableColumns: readonly string[],
): { matched: number; total: number } {
  const cols = new Set<string>();
  collectColumnIds(preset.expression.root, cols);
  const available = new Set(availableColumns);
  const list = Array.from(cols);
  const matched = list.filter((col) => available.has(col)).length;
  return { matched, total: list.length };
}

export function hasAnyInvalidConditions(
  expression: FilterExpression,
  availableColumns: readonly string[],
): boolean {
  const check = (node: FilterNode): boolean => {
    if (node.kind === "condition") {
      if (node.enabled === false) return false;
      return validateCondition(node, { availableColumns }).status === "invalid";
    }
    return node.nodes.some(check);
  };
  return check(expression.root);
}
