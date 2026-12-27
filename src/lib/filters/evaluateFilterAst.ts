import { isStrictIsoDateString } from "../data/inferType";
import type { ColumnMetadata } from "../data/columnMetadata";
import type { InferredColumnType } from "../data/inferType";
import type { CellValue, DatasetRow } from "../parsers/types";
import type {
  AdvancedFilterOperator,
  FilterConditionNode,
  FilterExpression,
  FilterGroupNode,
  FilterNode,
  FilterScalarValue,
} from "./filterAst";
import { validateCondition } from "./validateCondition";

export interface KeyedRow {
  rowId: string;
  sourceIndex: number;
  row: DatasetRow;
}

export interface EvaluateFilterOptions {
  metadataByColumn?: Record<string, ColumnMetadata>;
  /** Column names from the active dataset. When provided, missing columns are skipped. */
  availableColumns?: readonly string[];
  /** Controls empty-group semantics. Defaults to `true` (vacuous truth). */
  emptyGroupMatchesAll?: boolean;
}

export interface FilterEvaluationResult {
  rows: KeyedRow[];
  matchedCount: number;
  totalCount: number;
}

type GroupEvaluation =
  | { kind: "match"; value: boolean }
  | { kind: "empty" }
  | { kind: "unresolved" };

function isEmptyCell(value: CellValue | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  return false;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function toEpochMs(value: unknown): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (!isStrictIsoDateString(trimmed)) return null;
    const ms = Date.parse(trimmed);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toUtcCalendarDayKey(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (dateOnlyMatch) {
      const [, y, m, d] = dateOnlyMatch;
      const ms = Date.UTC(Number(y), Number(m) - 1, Number(d));
      const check = new Date(ms);
      if (
        check.getUTCFullYear() === Number(y) &&
        check.getUTCMonth() === Number(m) - 1 &&
        check.getUTCDate() === Number(d)
      ) {
        return `${y}-${m}-${d}`;
      }
      return null;
    }
  }

  const ms = toEpochMs(value);
  if (ms === null) return null;

  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function toBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1" || normalized === "yes") {
      return true;
    }
    if (normalized === "false" || normalized === "0" || normalized === "no") {
      return false;
    }
  }
  return null;
}

function compareRange(
  candidate: number,
  boundA: number,
  boundB: number,
): boolean {
  const min = Math.min(boundA, boundB);
  const max = Math.max(boundA, boundB);
  return candidate >= min && candidate <= max;
}

function isConditionExecutableForEval(
  condition: FilterConditionNode,
  options: EvaluateFilterOptions,
): boolean {
  return validateCondition(condition, {
    availableColumns: options.availableColumns,
  }).executable;
}

export function evaluateCondition(
  row: DatasetRow,
  condition: FilterConditionNode,
  inferredType: InferredColumnType = "string",
  options: EvaluateFilterOptions = {},
): boolean {
  if (!isConditionExecutableForEval(condition, options)) {
    return true;
  }

  const rawValue = row[condition.columnId];
  const operator: AdvancedFilterOperator = condition.operator;

  if (operator === "is_empty") {
    return isEmptyCell(rawValue);
  }
  if (operator === "is_not_empty") {
    return !isEmptyCell(rawValue);
  }

  if (operator === "is_true") {
    return toBoolean(rawValue) === true;
  }
  if (operator === "is_false") {
    return toBoolean(rawValue) === false;
  }

  const target = condition.value as FilterScalarValue;
  const targetSecondary = condition.secondaryValue as FilterScalarValue;

  if (
    operator === "eq" ||
    operator === "gt" ||
    operator === "gte" ||
    operator === "lt" ||
    operator === "lte" ||
    operator === "between"
  ) {
    const left = toFiniteNumber(rawValue);
    const right = toFiniteNumber(target);
    if (left === null || right === null) return false;

    switch (operator) {
      case "eq":
        return left === right;
      case "gt":
        return left > right;
      case "gte":
        return left >= right;
      case "lt":
        return left < right;
      case "lte":
        return left <= right;
      case "between": {
        const rightMax = toFiniteNumber(targetSecondary);
        if (rightMax === null) return false;
        return compareRange(left, right, rightMax);
      }
    }
  }

  // Date operators
  if (
    operator === "before" ||
    operator === "after" ||
    operator === "on" ||
    operator === "date_between"
  ) {
    if (operator === "on") {
      const leftDay = toUtcCalendarDayKey(rawValue);
      const rightDay = toUtcCalendarDayKey(target);
      if (leftDay === null || rightDay === null) return false;
      return leftDay === rightDay;
    }

    // Date-only bounds compare whole days, so the end day is included.
    const bounds =
      operator === "date_between" ? [target, targetSecondary] : [target];
    if (bounds.every((b) => /^\d{4}-\d{2}-\d{2}$/.test(String(b).trim()))) {
      const day = toUtcCalendarDayKey(rawValue);
      const [a, b] = bounds.map((v) => toUtcCalendarDayKey(v));
      if (day === null || a === null || b === null) return false;
      if (operator === "before") return day < a;
      if (operator === "after") return day > a;
      const [min, max] = [a, b as string].sort();
      return day >= min && day <= max;
    }

    const leftMs = toEpochMs(rawValue);
    const rightMs = toEpochMs(target);
    if (leftMs === null || rightMs === null) return false;

    switch (operator) {
      case "before":
        return leftMs < rightMs;
      case "after":
        return leftMs > rightMs;
      case "date_between": {
        const rightMaxMs = toEpochMs(targetSecondary);
        if (rightMaxMs === null) return false;
        return compareRange(leftMs, rightMs, rightMaxMs);
      }
    }
  }

  if (isEmptyCell(rawValue)) {
    return operator === "not_equals" || operator === "not_contains";
  }

  const leftStr = String(rawValue).toLowerCase();
  const rightStr = String(target ?? "").toLowerCase();

  switch (operator) {
    case "contains":
      return leftStr.includes(rightStr);
    case "not_contains":
      return !leftStr.includes(rightStr);
    case "equals":
      if (inferredType === "number") {
        const l = toFiniteNumber(rawValue);
        const r = toFiniteNumber(target);
        if (l !== null && r !== null) return l === r;
      }
      return leftStr === rightStr;
    case "not_equals":
      if (inferredType === "number") {
        const l = toFiniteNumber(rawValue);
        const r = toFiniteNumber(target);
        if (l !== null && r !== null) return l !== r;
      }
      return leftStr !== rightStr;
    case "starts_with":
      return leftStr.startsWith(rightStr);
    case "ends_with":
      return leftStr.endsWith(rightStr);
    default:
      return true;
  }
}

function evaluateGroupInternal(
  row: DatasetRow,
  group: FilterGroupNode,
  options: EvaluateFilterOptions,
): GroupEvaluation {
  if (group.enabled === false) {
    return { kind: "empty" };
  }

  const enabledNodes = group.nodes.filter((node) => node.enabled !== false);
  if (enabledNodes.length === 0) {
    return { kind: "empty" };
  }

  const results: boolean[] = [];
  let sawUnresolvedChild = false;

  for (const node of enabledNodes) {
    if (node.kind === "condition") {
      if (!isConditionExecutableForEval(node, options)) {
        sawUnresolvedChild = true;
        continue;
      }
      const inferredType =
        options.metadataByColumn?.[node.columnId]?.inferredType ?? "string";
      results.push(evaluateCondition(row, node, inferredType, options));
      continue;
    }

    const childEval = evaluateGroupInternal(row, node, options);
    if (childEval.kind === "match") {
      results.push(childEval.value);
    } else if (childEval.kind === "unresolved") {
      sawUnresolvedChild = true;
    }
    // Intentionally empty nested groups (`kind === "empty"`) are skipped here
    // so they don't act as a constant `true` inside a parent OR group.
  }

  if (results.length === 0) {
    return sawUnresolvedChild ? { kind: "unresolved" } : { kind: "empty" };
  }

  const matched =
    group.combinator === "AND" ? results.every(Boolean) : results.some(Boolean);

  return { kind: "match", value: matched };
}

export function evaluateFilterGroup(
  row: DatasetRow,
  group: FilterGroupNode,
  options: EvaluateFilterOptions = {},
): boolean {
  const emptyGroupMatchesAll = options.emptyGroupMatchesAll ?? true;
  const result = evaluateGroupInternal(row, group, options);

  if (result.kind === "match") {
    return result.value;
  }
  return emptyGroupMatchesAll;
}

export function evaluateFilterNode(
  row: DatasetRow,
  node: FilterNode,
  options: EvaluateFilterOptions = {},
): boolean {
  if (node.enabled === false) {
    return true;
  }

  if (node.kind === "condition") {
    const inferredType =
      options.metadataByColumn?.[node.columnId]?.inferredType ?? "string";
    return evaluateCondition(row, node, inferredType, options);
  }

  return evaluateFilterGroup(row, node, options);
}

export function evaluateFilterExpression(
  rows: readonly KeyedRow[],
  expression: FilterExpression | null | undefined,
  options: EvaluateFilterOptions = {},
): FilterEvaluationResult {
  if (!expression) {
    return {
      rows: [...rows],
      matchedCount: rows.length,
      totalCount: rows.length,
    };
  }

  const matched = rows.filter((entry) =>
    evaluateFilterGroup(entry.row, expression.root, options),
  );

  return {
    rows: matched,
    matchedCount: matched.length,
    totalCount: rows.length,
  };
}

export function evaluateDatasetRows(
  rows: readonly DatasetRow[],
  expression: FilterExpression | null | undefined,
  options: EvaluateFilterOptions = {},
): DatasetRow[] {
  const keyed: KeyedRow[] = rows.map((row, index) => ({
    rowId: String(index),
    sourceIndex: index,
    row,
  }));
  return evaluateFilterExpression(keyed, expression, options).rows.map(
    (entry) => entry.row,
  );
}
