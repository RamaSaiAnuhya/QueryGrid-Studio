import type { TableDensity } from "../preferences/preferences";

/** Minimum rows on the current page before row virtualization activates. */
export const VIRTUALIZATION_THRESHOLD = 50;

/** Extra rows rendered above and below the viewport to prevent blank flicker. */
export const VIRTUAL_OVERSCAN = 8;

/** Pixel row heights matching TableCell/getDensityCellPadding (content + py + 1px border). */
export const DENSITY_ROW_HEIGHT: Record<TableDensity, number> = {
  compact: 25,
  comfortable: 37,
  spacious: 49,
};

export function getEstimatedRowHeight(density: TableDensity): number {
  return DENSITY_ROW_HEIGHT[density];
}

export function shouldVirtualizeRows(
  rowCount: number,
  threshold: number = VIRTUALIZATION_THRESHOLD,
): boolean {
  return rowCount > threshold;
}

export interface VirtualRangeItem {
  start: number;
  end: number;
}

/**
 * Computes top and bottom spacer heights for a virtualized HTML table tbody.
 */
export function getVirtualSpacerHeights(
  items: readonly VirtualRangeItem[],
  totalSize: number,
): { paddingTop: number; paddingBottom: number } {
  if (items.length === 0) {
    return { paddingTop: 0, paddingBottom: 0 };
  }
  const paddingTop = Math.max(0, items[0].start);
  const lastEnd = items[items.length - 1].end;
  const paddingBottom = Math.max(0, totalSize - lastEnd);
  return { paddingTop, paddingBottom };
}

/**
 * Computes the next focused row index for ArrowDown, ArrowUp, Home, and End navigation.
 */
export function getNextFocusedRowIndex(
  currentIndex: number,
  key: string,
  totalRows: number,
): number | null {
  if (totalRows <= 0) return null;
  if (key === "ArrowDown") return Math.min(totalRows - 1, currentIndex + 1);
  if (key === "ArrowUp") return Math.max(0, currentIndex - 1);
  if (key === "Home") return 0;
  if (key === "End") return totalRows - 1;
  return null;
}
