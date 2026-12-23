import assert from "node:assert/strict";
import { describe, it } from "vitest";
import { profileDatasetQuality } from "./profiler";
import type { RowWithId } from "./types";

function rows(values: Record<string, unknown>[]): RowWithId[] {
  return values.map((row, index) => ({
    rowId: `row-${index + 1}`,
    sourceIndex: index,
    row: row as unknown as RowWithId["row"],
  }));
}

function affectedIds(
  finding: ReturnType<typeof profileDatasetQuality>["findings"][number],
): string[] {
  const ids = finding.meta?.affectedRowIds;
  assert.ok(Array.isArray(ids));
  return ids as string[];
}

describe("profileDatasetQuality", () => {
  it("keeps every affected row ID while limiting sample IDs to ten", () => {
    const report = profileDatasetQuality(
      rows(
        Array.from({ length: 15 }, (_, index) => ({
          name: index < 12 ? null : `person-${index}`,
          note: index < 12 ? "  padded  " : "clean",
        })),
      ),
      { datePolicy: "off" },
    );

    const missing = report.findings.find(
      (finding) => finding.id === "missing:name",
    );
    const whitespace = report.findings.find(
      (finding) => finding.id === "whitespace:note",
    );
    assert.ok(missing);
    assert.ok(whitespace);
    assert.equal(missing.sampleRowIds?.length, 10);
    assert.equal(affectedIds(missing).length, 12);
    assert.equal(affectedIds(whitespace).length, 12);
  });

  it("includes all duplicate rows in the duplicate finding filter IDs", () => {
    const report = profileDatasetQuality(
      rows([{ value: "same" }, { value: "same" }, { value: "same" }]),
      { datePolicy: "off", checkInconsistentCategories: false },
    );
    const duplicate = report.findings.find(
      (finding) => finding.checkId === "duplicate_rows",
    );
    assert.ok(duplicate);
    assert.equal(duplicate.affectedRowCount, 2);
    assert.deepEqual(affectedIds(duplicate), ["row-1", "row-2", "row-3"]);
  });

  it("includes all non-missing rows for mixed-type findings", () => {
    const report = profileDatasetQuality(
      rows([{ value: "1" }, { value: 2 }, { value: null }]),
      { datePolicy: "off", checkInconsistentCategories: false },
    );
    const mixed = report.findings.find(
      (finding) => finding.checkId === "mixed_types",
    );
    assert.ok(mixed);
    assert.deepEqual(affectedIds(mixed), ["row-1", "row-2"]);
  });

  it("filters all rows belonging to inconsistent category variants", () => {
    const report = profileDatasetQuality(
      rows([
        { city: "Paris" },
        { city: "paris" },
        { city: "PARIS" },
        { city: "Rome" },
      ]),
      { datePolicy: "off" },
    );
    const categories = report.findings.find(
      (finding) => finding.checkId === "inconsistent_categories",
    );
    assert.ok(categories);
    assert.deepEqual(affectedIds(categories), ["row-1", "row-2", "row-3"]);
  });

  it("rejects impossible strict ISO calendar dates and accepts valid leap days", () => {
    const report = profileDatasetQuality(
      rows([
        { event_date: "2025-02-28" },
        { event_date: "2024-02-29" },
        { event_date: "2025-02-29" },
        { event_date: "2025-02-30" },
        { event_date: "2025-13-01" },
      ]),
      { datePolicy: "strict_iso" },
    );
    const invalidDates = report.findings.find(
      (finding) => finding.checkId === "invalid_dates",
    );
    assert.ok(invalidDates);
    assert.equal(invalidDates.affectedRowCount, 3);
    assert.deepEqual(affectedIds(invalidDates), ["row-3", "row-4", "row-5"]);
  });
});
