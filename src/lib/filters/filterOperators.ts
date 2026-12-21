import type { InferredColumnType } from "../data/inferType";
import type { AdvancedFilterOperator, FilterConditionNode } from "./filterAst";

export type FilterValueArity = "none" | "single" | "range";

export interface OperatorSpec {
  operator: AdvancedFilterOperator;
  label: string;
  symbol: string;
  arity: FilterValueArity;
  inputKind: "none" | "text" | "number" | "date" | "boolean";
  types: readonly InferredColumnType[];
}

export const FILTER_OPERATOR_SPECS: Record<
  AdvancedFilterOperator,
  OperatorSpec
> = {
  contains: {
    operator: "contains",
    label: "Contains",
    symbol: "~",
    arity: "single",
    inputKind: "text",
    types: ["string", "mixed"],
  },
  not_contains: {
    operator: "not_contains",
    label: "Does not contain",
    symbol: "!~",
    arity: "single",
    inputKind: "text",
    types: ["string", "mixed"],
  },
  equals: {
    operator: "equals",
    label: "Equals",
    symbol: "=",
    arity: "single",
    inputKind: "text",
    types: ["string", "mixed"],
  },
  not_equals: {
    operator: "not_equals",
    label: "Does not equal",
    symbol: "!=",
    arity: "single",
    inputKind: "text",
    types: ["string", "mixed"],
  },
  starts_with: {
    operator: "starts_with",
    label: "Starts with",
    symbol: "^",
    arity: "single",
    inputKind: "text",
    types: ["string", "mixed"],
  },
  ends_with: {
    operator: "ends_with",
    label: "Ends with",
    symbol: "$",
    arity: "single",
    inputKind: "text",
    types: ["string", "mixed"],
  },
  eq: {
    operator: "eq",
    label: "Equal to",
    symbol: "=",
    arity: "single",
    inputKind: "number",
    types: ["number"],
  },
  gt: {
    operator: "gt",
    label: "Greater than",
    symbol: ">",
    arity: "single",
    inputKind: "number",
    types: ["number"],
  },
  gte: {
    operator: "gte",
    label: "Greater than or equal",
    symbol: ">=",
    arity: "single",
    inputKind: "number",
    types: ["number"],
  },
  lt: {
    operator: "lt",
    label: "Less than",
    symbol: "<",
    arity: "single",
    inputKind: "number",
    types: ["number"],
  },
  lte: {
    operator: "lte",
    label: "Less than or equal",
    symbol: "<=",
    arity: "single",
    inputKind: "number",
    types: ["number"],
  },
  between: {
    operator: "between",
    label: "Between",
    symbol: "..",
    arity: "range",
    inputKind: "number",
    types: ["number"],
  },
  before: {
    operator: "before",
    label: "Before",
    symbol: "<",
    arity: "single",
    inputKind: "date",
    types: ["date"],
  },
  after: {
    operator: "after",
    label: "After",
    symbol: ">",
    arity: "single",
    inputKind: "date",
    types: ["date"],
  },
  on: {
    operator: "on",
    label: "On date",
    symbol: "=",
    arity: "single",
    inputKind: "date",
    types: ["date"],
  },
  date_between: {
    operator: "date_between",
    label: "Date between",
    symbol: "..",
    arity: "range",
    inputKind: "date",
    types: ["date"],
  },
  is_true: {
    operator: "is_true",
    label: "Is true",
    symbol: "true",
    arity: "none",
    inputKind: "boolean",
    types: ["boolean"],
  },
  is_false: {
    operator: "is_false",
    label: "Is false",
    symbol: "false",
    arity: "none",
    inputKind: "boolean",
    types: ["boolean"],
  },
  is_empty: {
    operator: "is_empty",
    label: "Is empty",
    symbol: "∅",
    arity: "none",
    inputKind: "none",
    types: ["string", "number", "boolean", "date", "mixed", "null"],
  },
  is_not_empty: {
    operator: "is_not_empty",
    label: "Is not empty",
    symbol: "!∅",
    arity: "none",
    inputKind: "none",
    types: ["string", "number", "boolean", "date", "mixed", "null"],
  },
};

export function getOperatorsForColumnType(
  columnType: InferredColumnType = "string",
): OperatorSpec[] {
  return Object.values(FILTER_OPERATOR_SPECS).filter((spec) =>
    spec.types.includes(columnType),
  );
}

export function isConditionExecutable(condition: FilterConditionNode): boolean {
  if (condition.enabled === false) return false;
  if (!condition.columnId.trim()) return false;

  const spec = FILTER_OPERATOR_SPECS[condition.operator];
  if (!spec) return false;

  const primary =
    condition.value === undefined || condition.value === null
      ? ""
      : String(condition.value).trim();
  const secondary =
    condition.secondaryValue === undefined || condition.secondaryValue === null
      ? ""
      : String(condition.secondaryValue).trim();

  if (spec.arity === "none") return true;
  if (spec.arity === "single") return primary.length > 0;
  return primary.length > 0 && secondary.length > 0;
}

export function normalizeConditionForOperator(
  condition: FilterConditionNode,
  nextOperator: AdvancedFilterOperator,
  nextColumnId = condition.columnId,
  nextColumnType: InferredColumnType = "string",
): FilterConditionNode {
  const prevSpec = FILTER_OPERATOR_SPECS[condition.operator];
  const nextSpec = FILTER_OPERATOR_SPECS[nextOperator];

  const columnChanged = nextColumnId !== condition.columnId;
  const typeChanged =
    columnChanged && prevSpec && !nextSpec.types.includes(nextColumnType);

  let value = condition.value ?? "";
  let secondaryValue = condition.secondaryValue ?? "";

  if (nextSpec.arity === "none") {
    value = "";
    secondaryValue = "";
  } else if (nextSpec.arity === "single") {
    secondaryValue = "";
    if (typeChanged || prevSpec?.inputKind !== nextSpec.inputKind) {
      value = "";
    }
  } else {
    if (typeChanged || prevSpec?.inputKind !== nextSpec.inputKind) {
      value = "";
      secondaryValue = "";
    }
  }

  return {
    ...condition,
    columnId: nextColumnId,
    operator: nextOperator,
    value,
    secondaryValue,
  };
}
