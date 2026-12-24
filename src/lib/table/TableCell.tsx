import type { InferredColumnType } from "../../lib/data/inferType";
import type { CellValue } from "../../lib/parsers/types";
import {
  formatCellValue,
  type FormattedValueKind,
} from "../../lib/table/formatCellValue";

export interface TableCellProps {
  value: CellValue | undefined;
  inferredType?: InferredColumnType;
  locale?: string;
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
export function CellContent({
  value,
  inferredType,
  locale,
  maxStringLength,
}: TableCellProps) {
  const formatted = formatCellValue(value, {
    inferredType,
    locale,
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
}

export function TableCell({
  value,
  inferredType,
  locale,
  maxStringLength,
}: TableCellProps) {
  const formatted = formatCellValue(value, {
    inferredType,
    locale,
    maxStringLength,
  });

  return (
    <td
      data-value-kind={formatted.kind}
      title={formatted.title}
      className={`max-w-70 truncate whitespace-nowrap px-3 py-2 font-mono text-[12px] leading-5 ${formatted.kind === "number" ? "text-right" : ""} ${KIND_CLASSES[formatted.kind]}`}
    >
      {formatted.text}
    </td>
  );
}

export default TableCell;
