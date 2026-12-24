import type { ExportColumnScope } from "./types";

export function resolveExportColumns(
  columnScope: ExportColumnScope,
  allColumns: readonly string[],
  visibleColumns: readonly string[],
): string[] {
  if (columnScope === "all") {
    return [...allColumns];
  }

  const visibleSet = new Set(visibleColumns);
  return allColumns.filter((col) => visibleSet.has(col));
}
