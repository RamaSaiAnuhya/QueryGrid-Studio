import type { SampleDatasetDefinition } from "../../data/sampleDatasets";

export function formatByteEstimate(text: string): string {
  const bytes = new Blob([text]).size;
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function estimateRowCount(sample: SampleDatasetDefinition): number {
  const lines = sample.rawContent.trim().split(/\r?\n/);
  if (sample.format === "csv") {
    return Math.max(0, lines.length - 1);
  }
  try {
    const parsed: unknown = JSON.parse(sample.rawContent);
    return Array.isArray(parsed) ? parsed.length : parsed ? 1 : 0;
  } catch {
    return 0;
  }
}
