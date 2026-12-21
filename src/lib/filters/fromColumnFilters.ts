import type { ColumnFilterRule } from "../table/columnFilters";
import {
  createConditionNode,
  type FilterCombinator,
  type FilterExpression,
  type FilterNode,
} from "./filterAst";
import { isConditionExecutable } from "./filterOperators";

export function columnFiltersToExpression(
  columnFilters: Record<string, ColumnFilterRule>,
  combinator: FilterCombinator = "AND",
): FilterExpression {
  const nodes: FilterNode[] = Object.values(columnFilters).map((rule) => ({
    ...createConditionNode(rule.column, rule.operator, rule.value ?? ""),
    secondaryValue: rule.secondaryValue ?? "",
  }));

  return {
    version: 1,
    root: {
      kind: "group",
      id: "grp_root",
      combinator,
      nodes,
      enabled: true,
    },
  };
}

export function countActiveConditions(node: FilterNode): number {
  if (node.enabled === false) return 0;
  if (node.kind === "condition") {
    return isConditionExecutable(node) ? 1 : 0;
  }
  return node.nodes.reduce(
    (total, child) => total + countActiveConditions(child),
    0,
  );
}
