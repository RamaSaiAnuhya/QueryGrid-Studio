import { memo } from "react";
import type { InferredColumnType } from "../../lib/data/inferType";
import type { CellValue } from "../../lib/parsers/types";
import {
  getDensityCellPadding,
  type DateDisplayFormat,
  type TableDensity,
} from "../preferences/preferences";
import {
  formatCellValue,
  type FormattedValueKind,
} from "../../lib/table/formatCellValue";

export interface TableCellProps {
  value: CellValue | undefined;
  inferredType?: InferredColumnType;
  locale?: string;
  dateFormat?: DateDisplayFormat;
  density?: TableDensity;
  maxStringLength?: number;
}

const KIND_CLASSES: Record<FormattedValueKind, string> = {
  null: "italic text-faint",
  boolean: "font-medium text-success",
  number: "tabular-nums text-primary",
  date: "text-warning",
  object: "text-muted",
  array: "text-muted",
  string: "text-primary",
};

/** Value-only renderer used by table engines that own their own `<td>`. */
export const CellContent = memo(function CellContent({
  value,
  inferredType,
  locale,
  dateFormat,
  maxStringLength,
}: TableCellProps) {
  const formatted = formatCellValue(value, {
    inferredType,
    locale,
    dateFormat,
    maxStringLength,
  });

  return (
    <span
      data-value-kind={formatted.kind}
      title={formatted.title}
      className={`block max-w-70 truncate ${formatted.kind === "number" ? "text-right" : ""} ${KIND_CLASSES[formatted.kind]}`}
    >
      {formatted.text}
    </span>
  );
});

export const TableCell = memo(function TableCell({
  value,
  inferredType,
  locale,
  dateFormat,
  density = "comfortable",
  maxStringLength,
}: TableCellProps) {
  const formatted = formatCellValue(value, {
    inferredType,
    locale,
    dateFormat,
    maxStringLength,
  });

  return (
    <td
      data-value-kind={formatted.kind}
      title={formatted.title}
      className={`max-w-70 truncate whitespace-nowrap ${getDensityCellPadding(density)} ${formatted.kind === "number" ? "text-right font-mono tabular-nums" : ""} ${KIND_CLASSES[formatted.kind]}`}
    >
      {formatted.text}
    </td>
  );
});

export default TableCell;
