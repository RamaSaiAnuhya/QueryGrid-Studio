import { serializeRowsToCsv } from "./csv";
import { serializeRowsToJson } from "./json";
import type {
  ExportColumnScope,
  ExportFormat,
  ExportPayload,
  ExportResult,
} from "./types";

const MAX_SLUG_LENGTH = 48;
const REVOKE_DELAY_MS = 1_500;

/**
 * Produces a filesystem-safe slug from a source name only.
 * Never includes row values, filter predicates, or path traversal segments.
 */
export function buildSafeExportFilename(
  sourceName: string,
  format: ExportFormat,
  columnScope: ExportColumnScope,
  timestamp: Date = new Date(),
): string {
  const withoutExtension = sourceName
    .replace(/[/\\]/g, "_")
    .replace(/\.[^./\\]+$/, "");

  const sanitized = withoutExtension
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH);

  const base = sanitized.length > 0 ? sanitized : "dataset";
  const scopeTag = columnScope === "all" ? "all-cols" : "visible-cols";
  const stamp = timestamp.toISOString().replace(/[:.]/g, "-").slice(0, 19);

  return `${base}-${scopeTag}-${stamp}.${format}`;
}

export function triggerBrowserDownload(
  content: string,
  filename: string,
  mimeType: string,
  options: { includeUtf8Bom?: boolean } = {},
): ExportResult {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error(
      "Browser download APIs are unavailable in this environment.",
    );
  }

  const parts: BlobPart[] = options.includeUtf8Bom
    ? ["\uFEFF", content]
    : [content];

  const blob = new Blob(parts, { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";

  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, REVOKE_DELAY_MS);

  return {
    filename,
    mimeType,
    rowCount: 0,
    columnCount: 0,
    byteLength: blob.size,
  };
}

export function exportFilteredDataset(payload: ExportPayload): ExportResult {
  const filename = buildSafeExportFilename(
    payload.sourceName,
    payload.format,
    payload.columnScope,
  );

  if (payload.format === "json") {
    const serialized = serializeRowsToJson(payload.rows, {
      columnScope: payload.columnScope,
      allColumns: payload.allColumns,
      visibleColumns: payload.visibleColumns,
      sourceName: payload.sourceName,
    });

    const result = triggerBrowserDownload(
      serialized.content,
      filename,
      "application/json;charset=utf-8",
    );

    return {
      ...result,
      rowCount: serialized.rowCount,
      columnCount: serialized.columns.length,
    };
  }

  const serialized = serializeRowsToCsv(payload.rows, {
    columnScope: payload.columnScope,
    allColumns: payload.allColumns,
    visibleColumns: payload.visibleColumns,
  });

  const result = triggerBrowserDownload(
    serialized.content,
    filename,
    "text/csv;charset=utf-8",
    { includeUtf8Bom: true },
  );

  return {
    ...result,
    rowCount: serialized.rowCount,
    columnCount: serialized.columns.length,
  };
}
