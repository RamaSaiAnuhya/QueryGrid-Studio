import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type { KeyedRow } from "../../lib/table/rowIdentity";
import { TableCell } from "./TableCell";

export interface TableRowProps {
  item: KeyedRow;
  columns: string[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  locale?: string;
  maxStringLength?: number;
  isSelected?: boolean;
  onSelectRow?: (rowId: string) => void;
}

export function TableRow({
  item,
  columns,
  metadataByColumn,
  locale,
  maxStringLength,
  isSelected = false,
  onSelectRow,
}: TableRowProps) {
  return (
    <tr
      data-row-id={item.rowId}
      onClick={onSelectRow ? () => onSelectRow(item.rowId) : undefined}
      className={`transition-colors ${onSelectRow ? "cursor-pointer" : ""} ${
        isSelected ? "bg-accent/10" : "hover:bg-background/60"
      }`}
    >
      {columns.map((col) => (
        <TableCell
          key={col}
          value={item.row[col]}
          inferredType={metadataByColumn?.[col]?.inferredType}
          locale={locale}
          maxStringLength={maxStringLength}
        />
      ))}
    </tr>
  );
}

export default TableRow;
