import type { ParsedDataset } from "../parsers/types";
import {
  calculateDatasetMetadata,
  type ColumnMetadata,
} from "./columnMetadata";
import {
  profileDatasetQuality,
  type DataQualityReport,
  type QualityCheckOptions,
} from "../quality";
import { attachRowIds, type KeyedRow } from "../table/rowIdentity";

interface DatasetCacheEntry {
  metadataByColumn?: Record<string, ColumnMetadata>;
  keyedRows?: KeyedRow[];
  qualityByOptionsKey: Map<string, DataQualityReport>;
}

const CACHE = new WeakMap<ParsedDataset, DatasetCacheEntry>();

function getEntry(dataset: ParsedDataset): DatasetCacheEntry {
  let entry = CACHE.get(dataset);
  if (!entry) {
    entry = { qualityByOptionsKey: new Map() };
    CACHE.set(dataset, entry);
  }
  return entry;
}

function serializeQualityOptions(options: QualityCheckOptions): string {
  return JSON.stringify({
    datePolicy: options.datePolicy ?? "strict_iso",
    dateColumns: options.dateColumns ?? null,
    checkSuspiciousWhitespace: options.checkSuspiciousWhitespace ?? true,
    checkInconsistentCategories: options.checkInconsistentCategories ?? true,
    maxCategoricalCardinality: options.maxCategoricalCardinality ?? 25,
  });
}

/**
 * Shared WeakMap-backed cache for expensive dataset metadata, keyed rows,
 * and quality profiling so switching between Dashboard and Workbench does
 * not re-run 50k-row profiling synchronously on every route change.
 */
export function getCachedDatasetMetadata(
  dataset: ParsedDataset,
): Record<string, ColumnMetadata> {
  const entry = getEntry(dataset);
  if (!entry.metadataByColumn) {
    entry.metadataByColumn = calculateDatasetMetadata(dataset);
  }
  return entry.metadataByColumn;
}

export function getCachedKeyedRows(dataset: ParsedDataset): KeyedRow[] {
  const entry = getEntry(dataset);
  if (!entry.keyedRows) {
    entry.keyedRows = attachRowIds(dataset.rows);
  }
  return entry.keyedRows;
}

export function getCachedQualityReport(
  dataset: ParsedDataset,
  options: QualityCheckOptions,
): DataQualityReport {
  const entry = getEntry(dataset);
  const key = serializeQualityOptions(options);
  const cached = entry.qualityByOptionsKey.get(key);
  if (cached) return cached;

  const report = profileDatasetQuality(getCachedKeyedRows(dataset), options);
  // Keep only a small handful of policy variants per dataset.
  if (entry.qualityByOptionsKey.size >= 6) {
    const oldestKey = entry.qualityByOptionsKey.keys().next().value;
    if (oldestKey !== undefined) {
      entry.qualityByOptionsKey.delete(oldestKey);
    }
  }
  entry.qualityByOptionsKey.set(key, report);
  return report;
}
