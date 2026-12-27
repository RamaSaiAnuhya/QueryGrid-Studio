import { performance } from "node:perf_hooks";
import { parseCsv } from "../src/lib/parsers/csvParser";
import { parseJson } from "../src/lib/parsers/jsonParser";
import { attachRowIds } from "../src/lib/table/rowIdentity";
import { calculateDatasetMetadata } from "../src/lib/data/columnMetadata";
import { profileDatasetQuality } from "../src/lib/quality/profiler";
import { filterRowsByGlobalSearch } from "../src/lib/table/globalSearch";
import { sortKeyedRows } from "../src/lib/table/sortRows";
import { evaluateFilterExpression } from "../src/lib/filters/evaluateFilterAst";
import { serializeRowsToCsv } from "../src/lib/export/csv";
import type { FilterExpression } from "../src/lib/filters/filterAst";

const QUALITY_OPTS = {
  datePolicy: "strict_iso" as const,
  checkSuspiciousWhitespace: true,
  checkInconsistentCategories: true,
  maxCategoricalCardinality: 25,
};

function makeCsv(rows: number, cols = 8): string {
  const regions = ["North", "South", "East", "West", "north"];
  const cats = ["Electronics", "Home", "Books", "Apparel", "Sports"];
  const header = [
    "id",
    "name",
    "email",
    "region",
    "category",
    "revenue",
    "active",
    "created_at",
    ...Array.from({ length: Math.max(0, cols - 8) }, (_, i) => `metric_${i}`),
  ];
  const lines = [header.join(",")];
  for (let i = 0; i < rows; i++) {
    const base = [
      `ID-${String(i).padStart(6, "0")}`,
      `Customer ${i}`,
      `user${i}@example.com`,
      regions[i % regions.length],
      cats[i % cats.length],
      ((i * 17.3) % 5000).toFixed(2),
      i % 2 === 0 ? "true" : "false",
      `2025-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`,
    ];
    for (let c = 8; c < cols; c++) {
      base.push(String((i * (c + 1)) % 997));
    }
    lines.push(base.join(","));
  }
  return lines.join("\n");
}

function makeNestedJson(rows: number): string {
  const items = [];
  for (let i = 0; i < rows; i++) {
    items.push({
      id: `REC-${i}`,
      customer: {
        name: `User ${i}`,
        tier: i % 3 === 0 ? "pro" : "free",
        address: { city: i % 2 === 0 ? "Austin" : "Seattle", zip: "07001" },
      },
      tags: ["analytics", i % 2 === 0 ? "csv" : "json"],
      revenue: Number(((i * 23.7) % 10000).toFixed(2)),
      created_at: `2025-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`,
      active: i % 2 === 0,
    });
  }
  return JSON.stringify(items);
}

function measure<T>(
  label: string,
  fn: () => T,
): { result: T; ms: number; heapMb: number } {
  if (typeof globalThis.gc === "function") globalThis.gc();
  const memBefore = process.memoryUsage().heapUsed;
  const start = performance.now();
  const result = fn();
  const ms = performance.now() - start;
  const heapMb = (process.memoryUsage().heapUsed - memBefore) / (1024 * 1024);
  console.log(
    `  ${label.padEnd(22)} ${ms.toFixed(1).padStart(8)} ms   Δheap ${heapMb.toFixed(1).padStart(6)} MB`,
  );
  return { result, ms, heapMb };
}

function runScenario(title: string, raw: string, kind: "csv" | "json") {
  console.log(
    `\n=== ${title} (${(raw.length / (1024 * 1024)).toFixed(2)} MB input) ===`,
  );
  const parsed = measure("parse", () =>
    kind === "csv"
      ? parseCsv(raw, { sourceName: `${title}.csv` })
      : parseJson(raw, { sourceName: `${title}.json` }),
  );
  if (!parsed.result.success) {
    console.error("  PARSE FAILED:", parsed.result.error);
    return;
  }
  const dataset = parsed.result.data;
  const keyed = measure("attachRowIds", () =>
    attachRowIds(dataset.rows),
  ).result;
  const meta = measure("calculateMetadata", () =>
    calculateDatasetMetadata(dataset),
  ).result;
  measure("profileQuality", () => profileDatasetQuality(keyed, QUALITY_OPTS));
  measure("globalSearch", () =>
    filterRowsByGlobalSearch(keyed, "user123", dataset.columns),
  );
  const expr: FilterExpression = {
    version: 1,
    root: {
      kind: "group",
      id: "root",
      combinator: "AND",
      nodes: [
        {
          kind: "condition",
          id: "c1",
          columnId: "revenue",
          operator: "gt",
          value: 2500,
        },
      ],
    },
  };
  measure("filterAST", () =>
    evaluateFilterExpression(keyed, expr, {
      metadataByColumn: meta,
      availableColumns: dataset.columns,
    }),
  );
  measure("sort(revenue desc)", () =>
    sortKeyedRows(
      keyed,
      { column: "revenue", direction: "desc" },
      { columnType: "number" },
    ),
  );
  measure("exportCsv", () =>
    serializeRowsToCsv(
      dataset.rows.slice(0, Math.min(dataset.rows.length, 10_000)),
      {
        columnScope: "all",
        allColumns: dataset.columns,
        visibleColumns: dataset.columns,
      },
    ),
  );
}

runScenario("CSV 1,000 rows × 8 cols", makeCsv(1_000, 8), "csv");
runScenario("CSV 10,000 rows × 8 cols", makeCsv(10_000, 8), "csv");
runScenario("CSV 50,000 rows × 8 cols", makeCsv(50_000, 8), "csv");
runScenario("CSV 5,000 rows × 60 cols (wide)", makeCsv(5_000, 60), "csv");
runScenario("JSON 5,000 nested records", makeNestedJson(5_000), "json");
