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
  null: "italic text-muted",
  boolean: "font-semibold text-violet-700 dark:text-violet-300",
  number: "tabular-nums text-primary",
  date: "text-amber-700 dark:text-amber-300",
  object: "text-muted",
  array: "text-muted",
  string: "text-primary",
};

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
      className={`max-w-xs truncate whitespace-nowrap px-3 py-2 font-mono ${KIND_CLASSES[formatted.kind]}`}
    >
      {formatted.text}
    </td>
  );
}

export default TableCell;
