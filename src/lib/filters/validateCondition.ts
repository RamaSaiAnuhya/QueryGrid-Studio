import type {
  AdvancedFilterOperator,
  FilterConditionNode,
  FilterGroupNode,
  FilterNode,
  FilterScalarValue,
} from "./filterAst";
import { FILTER_OPERATOR_SPECS } from "./filterOperators";

export type ConditionValidationStatus = "valid" | "incomplete" | "invalid";

export type ConditionIssueCode =
  | "disabled"
  | "missing_column"
  | "unknown_operator"
  | "empty_value"
  | "missing_range_start"
  | "missing_range_end"
  | "invalid_number"
  | "invalid_date"
  | "inverted_range";

export interface ConditionValidationIssue {
  code: ConditionIssueCode;
  field: "columnId" | "operator" | "value" | "secondaryValue";
  severity: "error" | "warning";
  message: string;
}

export interface ConditionValidationResult {
  status: ConditionValidationStatus;
  /** True only when the condition is safe and meaningful to execute. */
  executable: boolean;
  issues: ConditionValidationIssue[];
}

export interface ValidateConditionOptions {
  /** Column names from the active dataset. When omitted, column existence is skipped. */
  availableColumns?: readonly string[];
}

const NUMERIC_OPERATORS = new Set<AdvancedFilterOperator>([
  "eq",
  "gt",
  "gte",
  "lt",
  "lte",
  "between",
]);

const DATE_OPERATORS = new Set<AdvancedFilterOperator>([
  "before",
  "after",
  "on",
  "date_between",
]);

function isBlank(value: FilterScalarValue | undefined): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  return false;
}

function parseFiniteNumber(
  value: FilterScalarValue | undefined,
): number | null {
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

function parseValidDateMs(value: FilterScalarValue | undefined): number | null {
  if (value === undefined || value === null || typeof value === "boolean") {
    return null;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : ms;
}

export function validateCondition(
  condition: FilterConditionNode,
  options: ValidateConditionOptions = {},
): ConditionValidationResult {
  if (condition.enabled === false) {
    return {
      status: "incomplete",
      executable: false,
      issues: [
        {
          code: "disabled",
          field: "columnId",
          severity: "warning",
          message: "Condition is disabled.",
        },
      ],
    };
  }

  const issues: ConditionValidationIssue[] = [];
  const columnId = condition.columnId.trim();

  if (!columnId) {
    issues.push({
      code: "missing_column",
      field: "columnId",
      severity: "error",
      message: "Select a column.",
    });
  } else if (
    options.availableColumns &&
    !options.availableColumns.includes(condition.columnId)
  ) {
    issues.push({
      code: "missing_column",
      field: "columnId",
      severity: "error",
      message: `Column "${condition.columnId}" does not exist in this dataset.`,
    });
  }

  const spec = FILTER_OPERATOR_SPECS[condition.operator];
  if (!spec) {
    issues.push({
      code: "unknown_operator",
      field: "operator",
      severity: "error",
      message: `Unsupported operator "${condition.operator}".`,
    });
    return { status: "invalid", executable: false, issues };
  }

  const primaryBlank = isBlank(condition.value);
  const secondaryBlank = isBlank(condition.secondaryValue);

  if (spec.arity === "single" && primaryBlank) {
    issues.push({
      code: "empty_value",
      field: "value",
      severity: "warning",
      message: "Enter a value to apply this filter.",
    });
  }

  if (spec.arity === "range") {
    if (primaryBlank) {
      issues.push({
        code: "missing_range_start",
        field: "value",
        severity: "warning",
        message: "Enter a start value.",
      });
    }
    if (secondaryBlank) {
      issues.push({
        code: "missing_range_end",
        field: "secondaryValue",
        severity: "warning",
        message: "Enter an end value.",
      });
    }
  }

  if (NUMERIC_OPERATORS.has(condition.operator)) {
    const startNum = primaryBlank ? null : parseFiniteNumber(condition.value);
    if (!primaryBlank && startNum === null) {
      issues.push({
        code: "invalid_number",
        field: "value",
        severity: "error",
        message: "Enter a valid number.",
      });
    }

    if (spec.arity === "range") {
      const endNum = secondaryBlank
        ? null
        : parseFiniteNumber(condition.secondaryValue);
      if (!secondaryBlank && endNum === null) {
        issues.push({
          code: "invalid_number",
          field: "secondaryValue",
          severity: "error",
          message: "Enter a valid number.",
        });
      }

      if (startNum !== null && endNum !== null && startNum > endNum) {
        issues.push({
          code: "inverted_range",
          field: "secondaryValue",
          severity: "warning",
          message:
            "Start value is greater than end value; bounds will be swapped.",
        });
      }
    }
  }

  if (DATE_OPERATORS.has(condition.operator)) {
    const startMs = primaryBlank ? null : parseValidDateMs(condition.value);
    if (!primaryBlank && startMs === null) {
      issues.push({
        code: "invalid_date",
        field: "value",
        severity: "error",
        message: "Enter a valid date.",
      });
    }

    if (spec.arity === "range") {
      const endMs = secondaryBlank
        ? null
        : parseValidDateMs(condition.secondaryValue);
      if (!secondaryBlank && endMs === null) {
        issues.push({
          code: "invalid_date",
          field: "secondaryValue",
          severity: "error",
          message: "Enter a valid date.",
        });
      }

      if (startMs !== null && endMs !== null && startMs > endMs) {
        issues.push({
          code: "inverted_range",
          field: "secondaryValue",
          severity: "warning",
          message: "Start date is after end date; bounds will be swapped.",
        });
      }
    }
  }

  const hasErrors = issues.some((issue) => issue.severity === "error");
  if (hasErrors) {
    return { status: "invalid", executable: false, issues };
  }

  const isIncomplete = issues.some(
    (issue) =>
      issue.code === "empty_value" ||
      issue.code === "missing_range_start" ||
      issue.code === "missing_range_end",
  );

  if (isIncomplete) {
    return { status: "incomplete", executable: false, issues };
  }

  return { status: "valid", executable: true, issues };
}

export function validateFilterNode(
  node: FilterNode,
  options: ValidateConditionOptions = {},
): Record<string, ConditionValidationResult> {
  if (node.kind === "condition") {
    return { [node.id]: validateCondition(node, options) };
  }

  const map: Record<string, ConditionValidationResult> = {};
  for (const child of node.nodes) {
    Object.assign(map, validateFilterNode(child, options));
  }
  return map;
}

export function validateFilterGroup(
  group: FilterGroupNode,
  options: ValidateConditionOptions = {},
): Record<string, ConditionValidationResult> {
  return validateFilterNode(group, options);
}
