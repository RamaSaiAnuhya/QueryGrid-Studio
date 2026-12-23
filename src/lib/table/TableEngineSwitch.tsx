import { DataTable, type DataTableProps } from "./DataTable";
import {
  TanStackDataTable,
  type TanStackDataTableProps,
} from "./TanStackDataTable";

export type TableEngine = "custom" | "tanstack";

export interface TableEngineSwitchProps
  extends
    Omit<DataTableProps, "selectedRowId" | "onSelectRow">,
    Pick<
      TanStackDataTableProps,
      | "columnVisibility"
      | "onColumnVisibilityChange"
      | "selectedRowId"
      | "onSelectRow"
    > {
  engine: TableEngine;
  onEngineChange: (nextEngine: TableEngine) => void;
}

export function TableEngineSwitch(props: TableEngineSwitchProps) {
  const {
    engine,
    onEngineChange,
    columnVisibility,
    onColumnVisibilityChange,
    selectedRowId,
    onSelectRow,
    ...tableProps
  } = props;

  void onEngineChange;

  if (engine === "tanstack") {
    return (
      <TanStackDataTable
        {...tableProps}
        columnVisibility={columnVisibility}
        onColumnVisibilityChange={onColumnVisibilityChange}
        selectedRowId={selectedRowId}
        onSelectRow={onSelectRow}
      />
    );
  }

  return (
    <DataTable
      {...tableProps}
      selectedRowId={selectedRowId}
      onSelectRow={onSelectRow}
    />
  );
}

export default TableEngineSwitch;
