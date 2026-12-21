import { useMemo, useState } from "react";
import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import {
  createConditionNode,
  createEmptyExpression,
  createGroupNode,
  isFilterGroup,
  type FilterCombinator,
  type FilterConditionNode,
  type FilterExpression,
  type FilterGroupNode,
  type FilterNode,
} from "../../lib/filters/filterAst";
import { getOperatorsForColumnType } from "../../lib/filters/filterOperators";
import type { PresetHydrationResult } from "../../lib/filters/filterPresets";
import { columnFiltersToExpression } from "../../lib/filters/fromColumnFilters";
import {
  validateFilterGroup,
  type ConditionValidationResult,
} from "../../lib/filters/validateCondition";
import type { ColumnFilterRule } from "../../lib/table/columnFilters";
import { FilterConditionRow } from "./FilterConditionRow";
import { FilterPresetsBar } from "./FilterPresetsBar";

export interface AdvancedFilterPanelProps {
  columns: string[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  expression: FilterExpression;
  onExpressionChange: (next: FilterExpression) => void;
  legacyColumnFilters?: Record<string, ColumnFilterRule>;
  matchedCount: number;
  totalCount: number;
  onClearAll: () => void;
}

function updateNodeInTree(
  group: FilterGroupNode,
  targetId: string,
  updater: (node: FilterNode) => FilterNode | null,
): FilterGroupNode {
  const nextNodes: FilterNode[] = [];

  for (const node of group.nodes) {
    if (node.id === targetId) {
      const updated = updater(node);
      if (updated !== null) nextNodes.push(updated);
      continue;
    }

    if (isFilterGroup(node)) {
      nextNodes.push(updateNodeInTree(node, targetId, updater));
    } else {
      nextNodes.push(node);
    }
  }

  return { ...group, nodes: nextNodes };
}

function appendToGroup(
  group: FilterGroupNode,
  groupId: string,
  child: FilterNode,
): FilterGroupNode {
  if (group.id === groupId) {
    return { ...group, nodes: [...group.nodes, child] };
  }

  return {
    ...group,
    nodes: group.nodes.map((node) =>
      isFilterGroup(node) ? appendToGroup(node, groupId, child) : node,
    ),
  };
}

function hasAnyExecutableNode(
  group: FilterGroupNode,
  validations: Record<string, ConditionValidationResult>,
): boolean {
  if (group.enabled === false) return false;
  for (const node of group.nodes) {
    if (node.enabled === false) continue;
    if (isFilterGroup(node)) {
      if (hasAnyExecutableNode(node, validations)) return true;
    } else if (validations[node.id]?.executable) {
      return true;
    }
  }
  return false;
}

interface FilterGroupSectionProps {
  group: FilterGroupNode;
  depth: number;
  columns: string[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  validations: Record<string, ConditionValidationResult>;
  onToggleCombinator: (groupId: string) => void;
  onToggleEnabled: (groupId: string) => void;
  onAddCondition: (groupId: string) => void;
  onAddGroup: (groupId: string) => void;
  onUpdateCondition: (conditionId: string, next: FilterConditionNode) => void;
  onRemoveNode: (nodeId: string) => void;
  canRemoveSelf: boolean;
}

function FilterGroupSection({
  group,
  depth,
  columns,
  metadataByColumn,
  validations,
  onToggleCombinator,
  onToggleEnabled,
  onAddCondition,
  onAddGroup,
  onUpdateCondition,
  onRemoveNode,
  canRemoveSelf,
}: FilterGroupSectionProps) {
  const isGroupEnabled = group.enabled !== false;
  const nextCombinator: FilterCombinator =
    group.combinator === "AND" ? "OR" : "AND";
  const hasExecutable = hasAnyExecutableNode(group, validations);

  return (
    <div
      className={`space-y-2.5 rounded-lg border p-3 ${
        depth === 0
          ? "border-border bg-background/40"
          : "ml-3 border-dashed border-border/80 bg-surface/60"
      } ${isGroupEnabled ? "opacity-100" : "opacity-60"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <label className="inline-flex items-center gap-1.5 text-muted">
            <input
              type="checkbox"
              checked={isGroupEnabled}
              onChange={() => onToggleEnabled(group.id)}
              aria-label={`Enable ${group.combinator} filter group`}
              className="h-3.5 w-3.5 rounded border-border accent-accent"
            />
          </label>

          <button
            type="button"
            onClick={() => onToggleCombinator(group.id)}
            className="rounded-md border border-accent/40 bg-accent/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-accent transition-colors hover:bg-accent/20"
            title="Switch between AND and OR"
          >
            {group.combinator}
          </button>
          <span className="text-[11px] text-muted">
            {group.combinator === "AND"
              ? "Match all conditions in group"
              : "Match any condition in group"}
            {group.nodes.length === 0
              ? " · empty (matches all rows)"
              : depth > 0 && !hasExecutable
                ? " · incomplete (ignored by parent)"
                : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onAddCondition(group.id)}
            className="rounded-md border border-border bg-surface px-2.5 py-1 font-medium text-primary transition-colors hover:border-accent hover:text-accent"
          >
            + Condition
          </button>
          <button
            type="button"
            onClick={() => onAddGroup(group.id)}
            className="rounded-md border border-border bg-surface px-2.5 py-1 font-medium text-muted transition-colors hover:bg-background hover:text-primary"
          >
            + Group
          </button>
          {canRemoveSelf && (
            <button
              type="button"
              onClick={() => onRemoveNode(group.id)}
              className="rounded-md border border-transparent px-2 py-1 text-muted transition-colors hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-400"
            >
              Remove Group
            </button>
          )}
        </div>
      </div>

      {group.nodes.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-3 py-2 text-[11px] text-muted">
          No conditions in this group. Add a condition or nested group, or leave
          empty to include all rows.
        </p>
      ) : (
        <div className="space-y-2">
          {group.nodes.map((node) => {
            if (isFilterGroup(node)) {
              return (
                <FilterGroupSection
                  key={node.id}
                  group={node}
                  depth={depth + 1}
                  columns={columns}
                  metadataByColumn={metadataByColumn}
                  validations={validations}
                  onToggleCombinator={onToggleCombinator}
                  onToggleEnabled={onToggleEnabled}
                  onAddCondition={onAddCondition}
                  onAddGroup={onAddGroup}
                  onUpdateCondition={onUpdateCondition}
                  onRemoveNode={onRemoveNode}
                  canRemoveSelf
                />
              );
            }

            return (
              <FilterConditionRow
                key={node.id}
                condition={node}
                columns={columns}
                metadataByColumn={metadataByColumn}
                validation={validations[node.id]}
                onChange={(nextCond) => onUpdateCondition(node.id, nextCond)}
                onRemove={onRemoveNode}
              />
            );
          })}
        </div>
      )}

      {depth === 0 && group.nodes.length > 1 && (
        <p className="text-[11px] text-muted">
          Tip: click <span className="font-mono">{group.combinator}</span> to
          toggle to <span className="font-mono">{nextCombinator}</span>.
        </p>
      )}
    </div>
  );
}

export function AdvancedFilterPanel({
  columns,
  metadataByColumn,
  expression,
  onExpressionChange,
  legacyColumnFilters,
  matchedCount,
  totalCount,
  onClearAll,
}: AdvancedFilterPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  const validations = useMemo(
    () => validateFilterGroup(expression.root, { availableColumns: columns }),
    [expression.root, columns],
  );

  const defaultConditionForDataset = (): FilterConditionNode => {
    const firstCol = columns[0] ?? "";
    const colType = metadataByColumn?.[firstCol]?.inferredType ?? "string";
    const operators = getOperatorsForColumnType(colType);
    return createConditionNode(
      firstCol,
      operators[0]?.operator ?? "contains",
      "",
    );
  };

  const handleToggleCombinator = (groupId: string) => {
    onExpressionChange({
      ...expression,
      root: updateNodeInTree(expression.root, groupId, (node) => {
        if (!isFilterGroup(node)) return node;
        return {
          ...node,
          combinator: node.combinator === "AND" ? "OR" : "AND",
        };
      }),
    });
  };

  const handleToggleGroupEnabled = (groupId: string) => {
    onExpressionChange({
      ...expression,
      root: updateNodeInTree(expression.root, groupId, (node) => {
        if (!isFilterGroup(node)) return node;
        return { ...node, enabled: node.enabled === false };
      }),
    });
  };

  const handleAddCondition = (groupId: string) => {
    const nextRoot =
      groupId === expression.root.id
        ? {
            ...expression.root,
            nodes: [...expression.root.nodes, defaultConditionForDataset()],
          }
        : appendToGroup(expression.root, groupId, defaultConditionForDataset());

    onExpressionChange({ ...expression, root: nextRoot });
  };

  const handleAddGroup = (groupId: string) => {
    const nested = createGroupNode("AND", [defaultConditionForDataset()]);
    const nextRoot =
      groupId === expression.root.id
        ? { ...expression.root, nodes: [...expression.root.nodes, nested] }
        : appendToGroup(expression.root, groupId, nested);

    onExpressionChange({ ...expression, root: nextRoot });
  };

  const handleUpdateCondition = (
    conditionId: string,
    next: FilterConditionNode,
  ) => {
    onExpressionChange({
      ...expression,
      root: updateNodeInTree(expression.root, conditionId, () => next),
    });
  };

  const handleRemoveNode = (nodeId: string) => {
    onExpressionChange({
      ...expression,
      root: updateNodeInTree(expression.root, nodeId, () => null),
    });
  };

  const handleImportColumnFilters = () => {
    if (!legacyColumnFilters) return;
    onExpressionChange(
      columnFiltersToExpression(
        legacyColumnFilters,
        expression.root.combinator,
      ),
    );
  };

  const handleApplyPreset = (result: PresetHydrationResult) => {
    onExpressionChange(result.expression);
    setIsOpen(true);
  };

  const hasLegacyFilters =
    legacyColumnFilters && Object.keys(legacyColumnFilters).length > 0;

  return (
    <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => setIsOpen((prev) => !prev)}
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:border-accent hover:text-accent"
          >
            {isOpen ? "Hide Advanced Filters" : "Advanced Filters"}
          </button>

          <span className="font-mono text-xs text-muted">
            {matchedCount} / {totalCount} rows match
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasLegacyFilters && (
            <button
              type="button"
              onClick={handleImportColumnFilters}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:text-primary"
            >
              Import Column Filters
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClearAll();
              onExpressionChange(createEmptyExpression("AND"));
            }}
            className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:text-primary"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="space-y-3 pt-1">
          <FilterPresetsBar
            currentExpression={expression}
            availableColumns={columns}
            onApplyPreset={handleApplyPreset}
          />

          <FilterGroupSection
            group={expression.root}
            depth={0}
            columns={columns}
            metadataByColumn={metadataByColumn}
            validations={validations}
            onToggleCombinator={handleToggleCombinator}
            onToggleEnabled={handleToggleGroupEnabled}
            onAddCondition={handleAddCondition}
            onAddGroup={handleAddGroup}
            onUpdateCondition={handleUpdateCondition}
            onRemoveNode={handleRemoveNode}
            canRemoveSelf={false}
          />
        </div>
      )}
    </section>
  );
}

export default AdvancedFilterPanel;
