import { isMissingValue } from "../data/columnMetadata";
import {
  isStrictIsoDateString,
  type InferredColumnType,
} from "../data/inferType";
import type { CellValue, DatasetRow } from "../parsers/types";
import type { KeyedRow } from "./rowIdentity";

export type FilterOperator =
  // String
  | "contains"
  | "not_contains"
  | "equals"
  | "starts_with"
  | "ends_with"
  | "is_empty"
  | "is_not_empty"
  // Number
  | "eq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "between"
  // Boolean
  | "is_true"
  | "is_false"
  // Date
  | "before"
  | "after"
  | "on"
  | "date_between";

export interface ColumnFilterRule {
  column: string;
  columnType: InferredColumnType;
  operator: FilterOperator;
  /** Primary value (string, number, or ISO date string). */
  value?: string;
  /** Upper bound for range operators (`between`, `date_between`). */
  secondaryValue?: string;
}

export interface OperatorMeta {
  value: FilterOperator;
  label: string;
  inputs: 0 | 1 | 2;
  placeholder?: string;
  secondaryPlaceholder?: string;
}

const STRING_OPERATORS: OperatorMeta[] = [
  { value: "contains", label: "Contains", inputs: 1, placeholder: "Text..." },
  {
    value: "not_contains",
    label: "Does not contain",
    inputs: 1,
    placeholder: "Text...",
  },
  { value: "equals", label: "Equals", inputs: 1, placeholder: "Exact text..." },
  {
    value: "starts_with",
    label: "Starts with",
    inputs: 1,
    placeholder: "Prefix...",
  },
  {
    value: "ends_with",
    label: "Ends with",
    inputs: 1,
    placeholder: "Suffix...",
  },
  { value: "is_empty", label: "Is empty", inputs: 0 },
  { value: "is_not_empty", label: "Is not empty", inputs: 0 },
];

const NUMBER_OPERATORS: OperatorMeta[] = [
  { value: "eq", label: "Equals", inputs: 1, placeholder: "0" },
  { value: "gt", label: "Greater than", inputs: 1, placeholder: "0" },
  {
    value: "gte",
    label: "Greater than or equal",
    inputs: 1,
    placeholder: "0",
  },
  { value: "lt", label: "Less than", inputs: 1, placeholder: "0" },
  { value: "lte", label: "Less than or equal", inputs: 1, placeholder: "0" },
  {
    value: "between",
    label: "Between",
    inputs: 2,
    placeholder: "Min",
    secondaryPlaceholder: "Max",
  },
  { value: "is_empty", label: "Is empty", inputs: 0 },
];

const BOOLEAN_OPERATORS: OperatorMeta[] = [
  { value: "is_true", label: "Is true", inputs: 0 },
  { value: "is_false", label: "Is false", inputs: 0 },
  { value: "is_empty", label: "Is empty", inputs: 0 },
];

const DATE_OPERATORS: OperatorMeta[] = [
  {
    value: "before",
    label: "Before",
    inputs: 1,
    placeholder: "YYYY-MM-DD",
  },
  {
    value: "after",
    label: "After",
    inputs: 1,
    placeholder: "YYYY-MM-DD",
  },
  { value: "on", label: "On", inputs: 1, placeholder: "YYYY-MM-DD" },
  {
    value: "date_between",
    label: "Between",
    inputs: 2,
    placeholder: "Start YYYY-MM-DD",
    secondaryPlaceholder: "End YYYY-MM-DD",
  },
  { value: "is_empty", label: "Is empty", inputs: 0 },
];

/** Safe generic set for `mixed` and `null` columns (no numeric comparisons). */
const GENERIC_OPERATORS: OperatorMeta[] = [
  { value: "contains", label: "Contains", inputs: 1, placeholder: "Text..." },
  {
    value: "equals",
    label: "Equals",
    inputs: 1,
    placeholder: "Exact value...",
  },
  { value: "is_empty", label: "Is empty", inputs: 0 },
  { value: "is_not_empty", label: "Is not empty", inputs: 0 },
];

const OPERATOR_LABEL_MAP: Record<FilterOperator, string> = {
  contains: "contains",
  not_contains: "does not contain",
  equals: "equals",
  starts_with: "starts with",
  ends_with: "ends with",
  is_empty: "is empty",
  is_not_empty: "is not empty",
  eq: "=",
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
  between: "between",
  is_true: "is true",
  is_false: "is false",
  before: "before",
  after: "after",
  on: "on",
  date_between: "between",
};

export function formatFilterRuleSummary(rule: ColumnFilterRule): string {
  const opLabel = OPERATOR_LABEL_MAP[rule.operator] ?? rule.operator;
  const primary = (rule.value ?? "").trim();
  const secondary = (rule.secondaryValue ?? "").trim();

  if (rule.operator === "between" || rule.operator === "date_between") {
    return `${rule.column} ${opLabel} ${primary} and ${secondary}`;
  }
  if (primary) {
    return `${rule.column} ${opLabel} "${primary}"`;
  }
  return `${rule.column} ${opLabel}`;
}

export function getOperatorsForType(
  columnType: InferredColumnType,
): OperatorMeta[] {
  switch (columnType) {
    case "string":
      return STRING_OPERATORS;
    case "number":
      return NUMBER_OPERATORS;
    case "boolean":
      return BOOLEAN_OPERATORS;
    case "date":
      return DATE_OPERATORS;
    case "mixed":
    case "null":
    default:
      return GENERIC_OPERATORS;
  }
}

export function getDefaultOperatorForType(
  columnType: InferredColumnType,
): FilterOperator {
  return getOperatorsForType(columnType)[0].value;
}

function toFiniteNumber(value: CellValue | undefined): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function toUtcDayStartMs(raw: string): number | null {
  const trimmed = raw.trim();
  if (!isStrictIsoDateString(trimmed)) return null;
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    return Date.UTC(
      Number(dateOnlyMatch[1]),
      Number(dateOnlyMatch[2]) - 1,
      Number(dateOnlyMatch[3]),
    );
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
}

function toBooleanValue(value: CellValue | undefined): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();
    if (lower === "true") return true;
    if (lower === "false") return false;
  }
  return null;
}

/**
 * Evaluates whether a single rule is active (has required inputs).
 */
export function isFilterRuleActive(rule: ColumnFilterRule): boolean {
  const meta = getOperatorsForType(rule.columnType).find(
    (op) => op.value === rule.operator,
  );
  if (!meta) return false;
  if (meta.inputs === 0) return true;
  const primary = (rule.value ?? "").trim();
  if (!primary) return false;
  if (meta.inputs === 2) {
    return (rule.secondaryValue ?? "").trim().length > 0;
  }
  return true;
}

export function rowMatchesFilterRule(
  row: DatasetRow,
  rule: ColumnFilterRule,
): boolean {
  if (!isFilterRuleActive(rule)) return true;

  const rawValue: CellValue | undefined = Object.prototype.hasOwnProperty.call(
    row,
    rule.column,
  )
    ? row[rule.column]
    : undefined;

  const missing = isMissingValue(rawValue);

  if (rule.operator === "is_empty") return missing;
  if (rule.operator === "is_not_empty") return !missing;

  // Non-empty operators do not match missing values.
  if (missing) return false;

  const value = rawValue as CellValue;
  const target = (rule.value ?? "").trim();

  switch (rule.operator) {
    case "contains":
      return String(value).toLowerCase().includes(target.toLowerCase());
    case "not_contains":
      return !String(value).toLowerCase().includes(target.toLowerCase());
    case "equals":
      return String(value).toLowerCase() === target.toLowerCase();
    case "starts_with":
      return String(value).toLowerCase().startsWith(target.toLowerCase());
    case "ends_with":
      return String(value).toLowerCase().endsWith(target.toLowerCase());

    case "is_true":
      return toBooleanValue(value) === true;
    case "is_false":
      return toBooleanValue(value) === false;

    case "eq":
    case "gt":
    case "gte":
    case "lt":
    case "lte":
    case "between": {
      const cellNum = toFiniteNumber(value);
      const minNum = toFiniteNumber(target);
      if (cellNum === null || minNum === null) return false;

      if (rule.operator === "eq") return cellNum === minNum;
      if (rule.operator === "gt") return cellNum > minNum;
      if (rule.operator === "gte") return cellNum >= minNum;
      if (rule.operator === "lt") return cellNum < minNum;
      if (rule.operator === "lte") return cellNum <= minNum;

      const maxNum = toFiniteNumber(rule.secondaryValue);
      if (maxNum === null) return false;
      const low = Math.min(minNum, maxNum);
      const high = Math.max(minNum, maxNum);
      return cellNum >= low && cellNum <= high;
    }

    case "before":
    case "after":
    case "on":
    case "date_between": {
      const cellMs = toUtcDayStartMs(String(value));
      const startMs = toUtcDayStartMs(target);
      if (cellMs === null || startMs === null) return false;

      if (rule.operator === "before") return cellMs < startMs;
      if (rule.operator === "after") return cellMs > startMs;
      if (rule.operator === "on") return cellMs === startMs;

      const endMs = toUtcDayStartMs(rule.secondaryValue ?? "");
      if (endMs === null) return false;
      const low = Math.min(startMs, endMs);
      const high = Math.max(startMs, endMs);
      return cellMs >= low && cellMs <= high;
    }

    default:
      return true;
  }
}

export function applyColumnFilters(
  keyedRows: readonly KeyedRow[],
  filters: Record<string, ColumnFilterRule>,
): KeyedRow[] {
  const activeRules = Object.values(filters).filter(isFilterRuleActive);
  if (activeRules.length === 0) return [...keyedRows];

  return keyedRows.filter((item) =>
    activeRules.every((rule) => rowMatchesFilterRule(item.row, rule)),
  );
}
