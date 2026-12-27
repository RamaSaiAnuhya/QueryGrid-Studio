import { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ChevronDown,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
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
import { btnSm, focusRing } from "../../components/ui/styles";

export interface AdvancedFilterPanelProps {
  columns: string[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  expression: FilterExpression;
  onExpressionChange: (next: FilterExpression) => void;
  legacyColumnFilters?: Record<string, ColumnFilterRule>;
  hasExternalFilters?: boolean;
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
  const isNested = depth > 0;

  return (
    <div
      className={`${isNested ? "relative border-l-2 border-border-strong/70 pl-3 sm:pl-4" : ""} ${
        isGroupEnabled ? "" : "opacity-55"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label
            className="inline-flex cursor-pointer items-center"
            title="Enable or disable this group"
          >
            <input
              type="checkbox"
              checked={isGroupEnabled}
              onChange={() => onToggleEnabled(group.id)}
              className="h-3.5 w-3.5 rounded border-border accent-accent"
            />
            <span className="sr-only">Enable filter group</span>
          </label>

          <button
            type="button"
            onClick={() => onToggleCombinator(group.id)}
            title={`Switch to ${nextCombinator}`}
            aria-label={`Group joins conditions with ${group.combinator}. Click to switch to ${nextCombinator}.`}
            className={`inline-flex h-6 items-center gap-1.5 rounded-md border border-accent/40 bg-accent/10 px-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-accent transition-colors hover:bg-accent/15 ${focusRing}`}
          >
            <ArrowLeftRight size={11} aria-hidden="true" />
            {group.combinator}
          </button>

          <span className="text-[11.5px] text-muted">
            {group.combinator === "AND"
              ? "Match all conditions"
              : "Match any condition"}
            {group.nodes.length === 0
              ? " · empty, matches every row"
              : depth > 0 && !hasExecutable
                ? " · incomplete, ignored by parent"
                : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onAddCondition(group.id)}
            className={btnSm}
          >
            <Plus size={12} aria-hidden="true" />
            Condition
          </button>
          <button
            type="button"
            onClick={() => onAddGroup(group.id)}
            className={btnSm}
          >
            <Plus size={12} aria-hidden="true" />
            Group
          </button>
          {canRemoveSelf && (
            <button
              type="button"
              onClick={() => onRemoveNode(group.id)}
              aria-label="Remove this group"
              title="Remove group"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-danger/10 hover:text-danger ${focusRing}`}
            >
              <Trash2 size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {group.nodes.length === 0 ? (
        <p className="mt-2 rounded-md border border-dashed border-border px-3 py-2 text-[11.5px] text-muted">
          No conditions in this group. Add a condition or nested group — an
          empty group includes every row.
        </p>
      ) : (
        <div className="mt-2 space-y-2">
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
    </div>
  );
}

export function AdvancedFilterPanel({
  columns,
  metadataByColumn,
  expression,
  onExpressionChange,
  legacyColumnFilters,
  hasExternalFilters = false,
  matchedCount,
  totalCount,
  onClearAll,
}: AdvancedFilterPanelProps) {
  const [isOpen, setIsOpen] = useState(false);

  const validations = useMemo(
    () => validateFilterGroup(expression.root, { availableColumns: columns }),
    [expression.root, columns],
  );

  const activeConditionCount = useMemo(
    () => Object.values(validations).filter((v) => v.executable).length,
    [validations],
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

  const hasLegacyFilters = Boolean(
    legacyColumnFilters && Object.keys(legacyColumnFilters).length > 0,
  );
  const canResetFilters =
    expression.root.nodes.length > 0 || hasLegacyFilters || hasExternalFilters;

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls="advanced-filter-body"
            onClick={() => setIsOpen((prev) => !prev)}
            className={`inline-flex h-8 items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-primary transition-colors hover:border-accent hover:text-accent ${focusRing}`}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            Advanced filters
            {activeConditionCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-sm bg-mark px-1 font-mono text-[10px] font-semibold text-mark-ink">
                {activeConditionCount}
              </span>
            )}
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`transition-transform duration-150 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <span className="font-mono text-[11px] text-muted">
            <span className="text-primary">{matchedCount}</span> / {totalCount}{" "}
            rows match
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasLegacyFilters && (
            <button
              type="button"
              onClick={handleImportColumnFilters}
              className={btnSm}
            >
              Import column filters
            </button>
          )}
          <button
            type="button"
            disabled={!canResetFilters}
            onClick={() => {
              onClearAll();
              onExpressionChange(createEmptyExpression("AND"));
            }}
            className={`${btnSm} border-transparent bg-transparent text-muted hover:border-border disabled:cursor-not-allowed disabled:opacity-45`}
          >
            Reset filters
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          id="advanced-filter-body"
          className="space-y-3 border-t border-border bg-raised/50 p-3 sm:p-4"
        >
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
