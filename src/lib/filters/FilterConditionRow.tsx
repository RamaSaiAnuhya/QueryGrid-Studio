import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type { InferredColumnType } from "../../lib/data/inferType";
import type {
  AdvancedFilterOperator,
  FilterConditionNode,
  FilterScalarValue,
} from "../../lib/filters/filterAst";
import {
  FILTER_OPERATOR_SPECS,
  getOperatorsForColumnType,
  normalizeConditionForOperator,
} from "../../lib/filters/filterOperators";
import {
  validateCondition,
  type ConditionValidationResult,
} from "../../lib/filters/validateCondition";

export interface FilterConditionRowProps {
  condition: FilterConditionNode;
  columns: string[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  /** Optional precomputed validation result; computed automatically if omitted. */
  validation?: ConditionValidationResult;
  onChange: (nextCondition: FilterConditionNode) => void;
  onRemove: (conditionId: string) => void;
  canRemove?: boolean;
}

function toInputString(val: FilterScalarValue | undefined): string {
  if (val === undefined || val === null) return "";
  return String(val);
}

function parseTypedInput(
  raw: string,
  inputKind: "text" | "number" | "date" | "boolean" | "none",
): FilterScalarValue {
  if (inputKind === "number") {
    if (raw.trim() === "") return "";
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : raw;
  }
  return raw;
}

export function FilterConditionRow({
  condition,
  columns,
  metadataByColumn,
  validation: providedValidation,
  onChange,
  onRemove,
  canRemove = true,
}: FilterConditionRowProps) {
  const activeColumnId = condition.columnId || columns[0] || "";
  const columnType: InferredColumnType =
    metadataByColumn?.[activeColumnId]?.inferredType ?? "string";

  const availableOperators = getOperatorsForColumnType(columnType);
  const spec =
    FILTER_OPERATOR_SPECS[condition.operator] ?? availableOperators[0];

  const isEnabled = condition.enabled !== false;
  const validation =
    providedValidation ??
    validateCondition(condition, { availableColumns: columns });

  const hasColumnError = validation.issues.some(
    (i) => i.field === "columnId" && i.severity === "error",
  );
  const hasPrimaryError = validation.issues.some(
    (i) => i.field === "value" && i.severity === "error",
  );
  const hasSecondaryError = validation.issues.some(
    (i) => i.field === "secondaryValue" && i.severity === "error",
  );

  // Surface errors and inverted-range warnings; keep blank draft prompts quiet.
  const visibleMessages = validation.issues.filter(
    (issue) => issue.severity === "error" || issue.code === "inverted_range",
  );

  const handleColumnChange = (nextColumnId: string) => {
    const nextType: InferredColumnType =
      metadataByColumn?.[nextColumnId]?.inferredType ?? "string";
    const nextOperators = getOperatorsForColumnType(nextType);
    const keepsOperator = nextOperators.some(
      (op) => op.operator === condition.operator,
    );
    const nextOperator: AdvancedFilterOperator = keepsOperator
      ? condition.operator
      : (nextOperators[0]?.operator ?? "contains");

    onChange(
      normalizeConditionForOperator(
        condition,
        nextOperator,
        nextColumnId,
        nextType,
      ),
    );
  };

  const handleOperatorChange = (nextOperator: AdvancedFilterOperator) => {
    onChange(
      normalizeConditionForOperator(
        condition,
        nextOperator,
        activeColumnId,
        columnType,
      ),
    );
  };

  const handlePrimaryValueChange = (raw: string) => {
    onChange({
      ...condition,
      columnId: activeColumnId,
      value: parseTypedInput(raw, spec?.inputKind ?? "text"),
    });
  };

  const handleSecondaryValueChange = (raw: string) => {
    onChange({
      ...condition,
      columnId: activeColumnId,
      secondaryValue: parseTypedInput(raw, spec?.inputKind ?? "text"),
    });
  };

  const handleToggleEnabled = () => {
    onChange({
      ...condition,
      columnId: activeColumnId,
      enabled: !isEnabled,
    });
  };

  const inputType =
    spec?.inputKind === "number"
      ? "number"
      : spec?.inputKind === "date"
        ? "date"
        : "text";

  const primaryValue = toInputString(condition.value);
  const secondaryValue = toInputString(condition.secondaryValue);
  const hasMissingColumnOption =
    Boolean(condition.columnId) && !columns.includes(condition.columnId);

  return (
    <div
      className={`space-y-1.5 rounded-lg border px-3 py-2 text-xs transition-opacity ${
        validation.status === "invalid" && isEnabled
          ? "border-rose-500/60 bg-rose-500/5"
          : "border-border bg-background/60"
      } ${isEnabled ? "opacity-100" : "opacity-60"}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 text-muted">
          <input
            type="checkbox"
            checked={isEnabled}
            onChange={handleToggleEnabled}
            aria-label={`Enable condition for ${activeColumnId || "column"}`}
            className="h-3.5 w-3.5 rounded border-border accent-accent"
          />
        </label>

        <label className="sr-only" htmlFor={`col-${condition.id}`}>
          Column
        </label>
        <select
          id={`col-${condition.id}`}
          value={condition.columnId || activeColumnId}
          onChange={(e) => handleColumnChange(e.target.value)}
          aria-invalid={hasColumnError || undefined}
          className={`min-w-36 rounded-md border bg-surface px-2.5 py-1.5 font-mono text-xs text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            hasColumnError ? "border-rose-500" : "border-border"
          }`}
        >
          {hasMissingColumnOption && (
            <option value={condition.columnId}>
              {condition.columnId} (missing)
            </option>
          )}
          {columns.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor={`op-${condition.id}`}>
          Operator
        </label>
        <select
          id={`op-${condition.id}`}
          value={spec?.operator ?? "contains"}
          onChange={(e) =>
            handleOperatorChange(e.target.value as AdvancedFilterOperator)
          }
          className="min-w-40 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {availableOperators.map((op) => (
            <option key={op.operator} value={op.operator}>
              {op.label}
            </option>
          ))}
        </select>

        {spec?.arity === "single" && (
          <>
            <label className="sr-only" htmlFor={`val-${condition.id}`}>
              Filter value
            </label>
            <input
              id={`val-${condition.id}`}
              type={inputType}
              step={inputType === "number" ? "any" : undefined}
              value={primaryValue}
              onChange={(e) => handlePrimaryValueChange(e.target.value)}
              aria-invalid={hasPrimaryError || undefined}
              placeholder={
                inputType === "date"
                  ? "YYYY-MM-DD"
                  : inputType === "number"
                    ? "Enter number"
                    : "Enter value"
              }
              className={`min-w-40 flex-1 rounded-md border bg-surface px-2.5 py-1.5 text-xs text-primary placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                hasPrimaryError ? "border-rose-500" : "border-border"
              }`}
            />
          </>
        )}

        {spec?.arity === "range" && (
          <div className="flex flex-1 flex-wrap items-center gap-1.5">
            <label className="sr-only" htmlFor={`val-min-${condition.id}`}>
              Minimum value
            </label>
            <input
              id={`val-min-${condition.id}`}
              type={inputType}
              step={inputType === "number" ? "any" : undefined}
              value={primaryValue}
              onChange={(e) => handlePrimaryValueChange(e.target.value)}
              aria-invalid={hasPrimaryError || undefined}
              placeholder={inputType === "date" ? "Start date" : "Min"}
              className={`w-32 flex-1 rounded-md border bg-surface px-2.5 py-1.5 text-xs text-primary placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                hasPrimaryError ? "border-rose-500" : "border-border"
              }`}
            />
            <span className="font-mono text-[11px] text-muted">to</span>
            <label className="sr-only" htmlFor={`val-max-${condition.id}`}>
              Maximum value
            </label>
            <input
              id={`val-max-${condition.id}`}
              type={inputType}
              step={inputType === "number" ? "any" : undefined}
              value={secondaryValue}
              onChange={(e) => handleSecondaryValueChange(e.target.value)}
              aria-invalid={hasSecondaryError || undefined}
              placeholder={inputType === "date" ? "End date" : "Max"}
              className={`w-32 flex-1 rounded-md border bg-surface px-2.5 py-1.5 text-xs text-primary placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                hasSecondaryError ? "border-rose-500" : "border-border"
              }`}
            />
          </div>
        )}

        {spec?.arity === "none" && (
          <span className="px-2 py-1 font-mono text-[11px] text-muted">
            No value required
          </span>
        )}

        <button
          type="button"
          disabled={!canRemove}
          onClick={() => onRemove(condition.id)}
          aria-label={`Remove filter condition for ${activeColumnId || "column"}`}
          className="ml-auto rounded-md border border-transparent px-2 py-1 text-xs font-medium text-muted transition-colors hover:border-border hover:bg-surface hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          Remove
        </button>
      </div>

      {isEnabled && visibleMessages.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 pl-6 text-[11px]">
          {visibleMessages.map((issue) => (
            <li
              key={`${condition.id}-${issue.code}-${issue.field}`}
              className={
                issue.severity === "error"
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-amber-700 dark:text-amber-300"
              }
            >
              {issue.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FilterConditionRow;
