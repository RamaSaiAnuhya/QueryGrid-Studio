import type { DatasetRow } from "../parsers/types";

export type ExportFormat = "csv" | "json";

export type ExportColumnScope = "all" | "visible";

export interface ExportScopeOptions {
  /** Which rows to export; defaults to the filtered working set. */
  rowScope?: "filtered";
  /** Explicit column choice: all dataset columns vs. currently visible columns. */
  columnScope: ExportColumnScope;
  /** Output serialization format. */
  format: ExportFormat;
}

export interface ExportPayload {
  sourceName: string;
  format: ExportFormat;
  columnScope: ExportColumnScope;
  rows: readonly DatasetRow[];
  allColumns: readonly string[];
  visibleColumns: readonly string[];
}

export interface ExportResult {
  filename: string;
  mimeType: string;
  rowCount: number;
  columnCount: number;
  byteLength: number;
}
