import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import {
  getDefaultOperatorForType,
  getOperatorsForType,
  type ColumnFilterRule,
  type FilterOperator,
} from "./columnFilters";
import type { InferredColumnType } from "../data/inferType";
import { btnPrimary, focusRing, inputBase } from "../../components/ui/styles";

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
  const popoverRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const focusTimer = window.requestAnimationFrame(() => {
      const firstControl = popoverRef.current?.querySelector<HTMLElement>(
        "input:not([disabled]), select:not([disabled]), button:not([disabled])",
      );
      firstControl?.focus();
    });

    const handleMouseDown = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        onCloseRef.current();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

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
      ref={popoverRef}
      role="dialog"
      aria-label={`Filter ${column}`}
      className="animate-pop-in w-68 rounded-lg border border-border-strong bg-surface p-3 text-left text-xs shadow-xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-border pb-2">
        <span className="min-w-0">
          <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
            Filter column
          </span>
          <span className="block truncate font-mono text-[12px] font-medium text-primary">
            {column}
          </span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close filter"
          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted transition-colors hover:bg-raised hover:text-primary ${focusRing}`}
        >
          <X size={13} aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-2.5">
        <label className="block">
          <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-muted">
            Operator
          </span>
          <select
            value={currentOperator}
            onChange={(e) =>
              handleOperatorChange(e.target.value as FilterOperator)
            }
            className={`${inputBase} w-full bg-raised`}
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
            type={
              columnType === "date"
                ? "date"
                : columnType === "number"
                  ? "number"
                  : "text"
            }
            step={columnType === "number" ? "any" : undefined}
            value={primaryValue}
            onChange={(e) => handlePrimaryChange(e.target.value)}
            placeholder={operatorMeta.placeholder}
            aria-label={`Filter value for ${column}`}
            className={`${inputBase} w-full bg-raised`}
          />
        )}

        {operatorMeta.inputs >= 2 && (
          <input
            type={
              columnType === "date"
                ? "date"
                : columnType === "number"
                  ? "number"
                  : "text"
            }
            step={columnType === "number" ? "any" : undefined}
            value={secondaryValue}
            onChange={(e) => handleSecondaryChange(e.target.value)}
            placeholder={operatorMeta.secondaryPlaceholder}
            aria-label={`Second filter value for ${column}`}
            className={`${inputBase} w-full bg-raised`}
          />
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => onChange(null)}
            className={`rounded px-1.5 py-1 text-[11px] font-medium text-muted transition-colors hover:text-danger ${focusRing}`}
          >
            Clear filter
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`${btnPrimary} h-7 px-2.5 text-[11px]`}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export default ColumnFilterPopover;
