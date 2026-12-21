export type FilterCombinator = "AND" | "OR";

export type AdvancedFilterOperator =
  | "contains"
  | "not_contains"
  | "equals"
  | "not_equals"
  | "starts_with"
  | "ends_with"
  | "eq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "between"
  | "before"
  | "after"
  | "on"
  | "date_between"
  | "is_true"
  | "is_false"
  | "is_empty"
  | "is_not_empty";

export type FilterScalarValue = string | number | boolean | null;

export interface FilterConditionNode {
  kind: "condition";
  id: string;
  columnId: string;
  operator: AdvancedFilterOperator;
  value?: FilterScalarValue;
  secondaryValue?: FilterScalarValue;
  /** Defaults to `true` when omitted. */
  enabled?: boolean;
}

export interface FilterGroupNode {
  kind: "group";
  id: string;
  combinator: FilterCombinator;
  nodes: FilterNode[];
  /** Defaults to `true` when omitted. */
  enabled?: boolean;
}

export type FilterNode = FilterConditionNode | FilterGroupNode;

export interface FilterExpression {
  version: 1;
  root: FilterGroupNode;
}

export function isFilterGroup(node: FilterNode): node is FilterGroupNode {
  return node.kind === "group";
}

export function isFilterCondition(
  node: FilterNode,
): node is FilterConditionNode {
  return node.kind === "condition";
}

export function createFilterId(prefix: "grp" | "cond"): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createConditionNode(
  columnId: string,
  operator: AdvancedFilterOperator = "contains",
  value: FilterScalarValue = "",
): FilterConditionNode {
  return {
    kind: "condition",
    id: createFilterId("cond"),
    columnId,
    operator,
    value,
    enabled: true,
  };
}

export function createGroupNode(
  combinator: FilterCombinator = "AND",
  nodes: FilterNode[] = [],
): FilterGroupNode {
  return {
    kind: "group",
    id: createFilterId("grp"),
    combinator,
    nodes,
    enabled: true,
  };
}

export function createEmptyExpression(
  combinator: FilterCombinator = "AND",
): FilterExpression {
  return {
    version: 1,
    root: createGroupNode(combinator, []),
  };
}
