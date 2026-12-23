import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { DatasetRow } from "../../lib/parsers/types";
import {
  calculateNumericColumnStats,
  calculateDatasetNumericStats,
} from "../../components/stats/numericStats";
import {
  calculateCategoricalSummary,
  getCategoricalColumns,
} from "../../components/stats/categoricalStats";
import { formatMatchPercentage } from "./matchRate";

describe("Stage 6 statistics", () => {
  it("computes numeric stats for [10, 20, 30, 40]", () => {
    const rows: DatasetRow[] = [
      { score: 10 },
      { score: 20 },
      { score: 30 },
      { score: 40 },
    ];

    const stats = calculateNumericColumnStats(rows, "score");
    assert.deepEqual(stats, {
      columnId: "score",
      count: 4,
      missingCount: 0,
      nonFiniteCount: 0,
      min: 10,
      max: 40,
      mean: 25,
      median: 25,
      sum: 100,
    });
  });

  it("computes median for odd and even counts without mutating input", () => {
    const oddRows: DatasetRow[] = [{ v: 50 }, { v: 10 }, { v: 30 }];
    const evenRows: DatasetRow[] = [{ v: 40 }, { v: 10 }, { v: 30 }, { v: 20 }];

    assert.equal(calculateNumericColumnStats(oddRows, "v").median, 30);
    assert.equal(calculateNumericColumnStats(evenRows, "v").median, 25);
    assert.deepEqual(
      oddRows.map((r) => r.v),
      [50, 10, 30],
    );
  });

  it("ignores nulls, blanks, and non-finite values safely", () => {
    const rows: DatasetRow[] = [
      { amount: null },
      { amount: "" },
      { amount: "   " },
      { amount: "12.5" },
      { amount: Number.NaN },
      { amount: Number.POSITIVE_INFINITY },
      { amount: "not-a-number" },
      { amount: "7.5" },
    ];

    const stats = calculateNumericColumnStats(rows, "amount", {
      parseNumericStrings: true,
    });

    assert.equal(stats.count, 2);
    assert.equal(stats.missingCount, 3);
    assert.equal(stats.nonFiniteCount, 3);
    assert.equal(stats.min, 7.5);
    assert.equal(stats.max, 12.5);
    assert.equal(stats.mean, 10);
    assert.equal(stats.median, 10);
    assert.equal(stats.sum, 20);
  });

  it("computes categorical frequencies, distinct counts, and percentages", () => {
    const rows: DatasetRow[] = [
      { dept: "Eng" },
      { dept: "Eng" },
      { dept: "Sales" },
      { dept: null },
    ];

    const summary = calculateCategoricalSummary(rows, "dept", { topN: 5 });

    assert.equal(summary.distinctCount, 2);
    assert.equal(summary.mostCommonValue, "Eng");
    assert.equal(summary.nonMissingCount, 3);
    assert.equal(summary.missingCount, 1);
    assert.equal(summary.topValues[0].value, "Eng");
    assert.equal(summary.topValues[0].count, 2);
    assert.ok(
      Math.abs(summary.topValues[0].percentageOfNonMissing - 66.666) < 0.1,
    );
    assert.equal(summary.topValues[1].value, "Sales");
    assert.equal(summary.topValues[1].count, 1);
  });

  it("normalizes boolean and boolean-like string values", () => {
    const rows: DatasetRow[] = [
      { active: true },
      { active: "TRUE" },
      { active: false },
      { active: " false " },
    ];

    const cols = getCategoricalColumns(["active"], rows, {
      active: { inferredType: "boolean" },
    });
    assert.equal(cols.length, 1);

    const summary = calculateCategoricalSummary(rows, "active", {
      metadataByColumn: { active: { inferredType: "boolean" } },
    });

    assert.equal(summary.distinctCount, 2);
    assert.deepEqual(
      summary.topValues.map((b) => [b.value, b.count]),
      [
        ["false", 2],
        ["true", 2],
      ],
    );
  });

  it("handles empty datasets, empty columns, and zero-denominator match rates", () => {
    assert.deepEqual(calculateDatasetNumericStats([], ["a", "b"]), []);
    assert.deepEqual(calculateNumericColumnStats([{ a: null }], "a"), {
      columnId: "a",
      count: 0,
      missingCount: 1,
      nonFiniteCount: 0,
      min: null,
      max: null,
      mean: null,
      median: null,
      sum: null,
    });
    assert.equal(formatMatchPercentage(0, 0), "0%");
    assert.equal(formatMatchPercentage(1, 4), "25%");
  });
});
