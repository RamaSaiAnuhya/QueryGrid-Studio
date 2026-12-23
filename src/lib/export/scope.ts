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
  // Preserve canonical dataset column order while restricting to visible columns.
  const ordered = allColumns.filter((col) => visibleSet.has(col));
  return ordered.length > 0 ? ordered : [...visibleColumns];
}
