import {
  getDefaultOperatorForType,
  getOperatorsForType,
  type ColumnFilterRule,
  type FilterOperator,
} from "./columnFilters";
import type { InferredColumnType } from "../data/inferType";

export interface ColumnFilterPopoverProps {
  column: string;
  columnType: InferredColumnType;
  rule: ColumnFilterRule | undefined;
  onChange: (nextRule: ColumnFilterRule | null) => void;
  onClose: () => void;
}

export function ColumnFilterPopover({
  column,
  columnType,
  rule,
  onChange,
  onClose,
}: ColumnFilterPopoverProps) {
  const operators = getOperatorsForType(columnType);
  const currentOperator: FilterOperator =
    rule?.operator && operators.some((op) => op.value === rule.operator)
      ? rule.operator
      : getDefaultOperatorForType(columnType);

  const operatorMeta =
    operators.find((op) => op.value === currentOperator) ?? operators[0];

  const primaryValue = rule?.value ?? "";
  const secondaryValue = rule?.secondaryValue ?? "";

  const handleOperatorChange = (nextOperator: FilterOperator) => {
    onChange({
      column,
      columnType,
      operator: nextOperator,
      value: primaryValue,
      secondaryValue,
    });
  };

  const handlePrimaryChange = (nextValue: string) => {
    onChange({
      column,
      columnType,
      operator: currentOperator,
      value: nextValue,
      secondaryValue,
    });
  };

  const handleSecondaryChange = (nextSecondary: string) => {
    onChange({
      column,
      columnType,
      operator: currentOperator,
      value: primaryValue,
      secondaryValue: nextSecondary,
    });
  };

  return (
    <div
      role="dialog"
      aria-label={`Filter ${column}`}
      className="mt-1.5 w-64 rounded-lg border border-border bg-surface p-3 text-left text-xs shadow-lg"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="font-semibold text-primary">Filter: {column}</span>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] text-muted hover:text-primary"
        >
          Close
        </button>
      </div>

      <div className="space-y-2">
        <label className="block">
          <span className="mb-1 block text-[11px] text-muted">Operator</span>
          <select
            value={currentOperator}
            onChange={(e) =>
              handleOperatorChange(e.target.value as FilterOperator)
            }
            className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {operators.map((op) => (
              <option key={op.value} value={op.value}>
                {op.label}
              </option>
            ))}
          </select>
        </label>

        {operatorMeta.inputs >= 1 && (
          <input
            type={columnType === "date" ? "date" : "text"}
            value={primaryValue}
            onChange={(e) => handlePrimaryChange(e.target.value)}
            placeholder={operatorMeta.placeholder}
            className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-primary placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        )}

        {operatorMeta.inputs >= 2 && (
          <input
            type={columnType === "date" ? "date" : "text"}
            value={secondaryValue}
            onChange={(e) => handleSecondaryChange(e.target.value)}
            placeholder={operatorMeta.secondaryPlaceholder}
            className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-primary placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-[11px] font-medium text-muted hover:text-primary"
          >
            Clear filter
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-accent px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export default ColumnFilterPopover;
