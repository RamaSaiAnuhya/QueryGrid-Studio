import { memo } from "react";
import type { ColumnMetadata } from "../../lib/data/columnMetadata";
import type {
  DateDisplayFormat,
  TableDensity,
} from "../preferences/preferences";
import type { KeyedRow } from "../../lib/table/rowIdentity";
import { TableCell } from "./TableCell";

export interface TableRowProps {
  item: KeyedRow;
  columns: string[];
  metadataByColumn?: Record<string, ColumnMetadata>;
  locale?: string;
  dateFormat?: DateDisplayFormat;
  density?: TableDensity;
  maxStringLength?: number;
  isSelected?: boolean;
  onSelectRow?: (rowId: string) => void;
  /** 1-based visible row position shown in the gutter. */
  rowNumber?: number;
  /** 0-based index within the current page/virtual list. */
  rowIndex?: number;
  /** Optional roving tabIndex override for keyboard navigation. */
  tabIndex?: number;
  /** Optional keyboard navigation handler for ArrowUp/ArrowDown/Home/End. */
  onNavigateRow?: (currentIndex: number, key: string) => void;
}

const GUTTER_PADDING: Record<TableDensity, string> = {
  compact: "px-2 py-1",
  comfortable: "px-2 py-2",
  spacious: "px-2 py-3",
};

export const TableRow = memo(function TableRow({
  item,
  columns,
  metadataByColumn,
  locale,
  dateFormat,
  density = "comfortable",
  maxStringLength,
  isSelected = false,
  onSelectRow,
  rowNumber,
  rowIndex,
  tabIndex,
  onNavigateRow,
}: TableRowProps) {
  const isInteractive = Boolean(onSelectRow || onNavigateRow);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTableRowElement>) => {
    if (
      onNavigateRow &&
      typeof rowIndex === "number" &&
      (event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Home" ||
        event.key === "End")
    ) {
      event.preventDefault();
      onNavigateRow(rowIndex, event.key);
      return;
    }

    if (!onSelectRow) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelectRow(item.rowId);
    }
  };

  return (
    <tr
      data-row-id={item.rowId}
      data-row-index={rowIndex}
      data-selected={isSelected ? "true" : undefined}
      tabIndex={isInteractive ? (tabIndex ?? 0) : undefined}
      onClick={onSelectRow ? () => onSelectRow(item.rowId) : undefined}
      onKeyDown={isInteractive ? handleKeyDown : undefined}
      className={`group/row border-b border-border/60 transition-colors last:border-0 focus-visible:-outline-offset-2 ${
        onSelectRow ? "cursor-pointer" : ""
      } ${isSelected ? "bg-mark/25 dark:bg-mark/10" : "hover:bg-raised"}`}
    >
      {typeof rowNumber === "number" && (
        <td
          aria-hidden="true"
          className={`w-10 text-right align-middle font-mono text-[10.5px] tabular-nums transition-colors ${GUTTER_PADDING[density]} ${
            isSelected
              ? "border-mark bg-mark font-semibold text-mark-ink"
              : "border-border/60 text-faint group-hover/row:text-muted"
          }`}
        >
          {rowNumber}
        </td>
      )}

      {columns.map((col) => (
        <TableCell
          key={col}
          value={item.row[col]}
          inferredType={metadataByColumn?.[col]?.inferredType}
          locale={locale}
          dateFormat={dateFormat}
          density={density}
          maxStringLength={maxStringLength}
        />
      ))}
    </tr>
  );
});

export default TableRow;
