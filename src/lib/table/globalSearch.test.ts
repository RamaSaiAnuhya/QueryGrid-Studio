import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  filterRowsByGlobalSearch,
  getSearchDebounceMs,
  rowMatchesGlobalSearch,
} from "./globalSearch";
import type { KeyedRow } from "./rowIdentity";

const SAMPLE_ROWS: KeyedRow[] = [
  {
    rowId: "r1",
    sourceIndex: 0,
    row: {
      name: "Ada Lovelace",
      age: 36,
      active: true,
      meta: '{"secret":"hidden"}',
    },
  },
  {
    rowId: "r2",
    sourceIndex: 1,
    row: { name: "Grace Hopper", age: 85, active: false, meta: null },
  },
  {
    rowId: "r3",
    sourceIndex: 2,
    row: {
      name: "Alan Turing",
      age: 41,
      active: true,
      meta: undefined as unknown as null,
    },
  },
];

describe("globalSearch", () => {
  it("matches case-insensitively across primitive columns", () => {
    const result = filterRowsByGlobalSearch(SAMPLE_ROWS, "  GRACE ", [
      "name",
      "age",
      "active",
    ]);
    assert.equal(result.matchCount, 1);
    assert.equal(result.rows[0]?.rowId, "r2");
    assert.equal(result.normalizedQuery, "grace");
  });

  it("matches numbers and booleans", () => {
    assert.equal(
      filterRowsByGlobalSearch(SAMPLE_ROWS, "41", ["name", "age"]).matchCount,
      1,
    );
    assert.equal(
      filterRowsByGlobalSearch(SAMPLE_ROWS, "true", ["active"]).matchCount,
      2,
    );
  });

  it("returns all rows when query is empty or whitespace-only", () => {
    const result = filterRowsByGlobalSearch(SAMPLE_ROWS, "   ", ["name"]);
    assert.equal(result.matchCount, SAMPLE_ROWS.length);
    assert.equal(result.totalRows, SAMPLE_ROWS.length);
  });

  it("restricts matching to explicitly provided columns", () => {
    const result = filterRowsByGlobalSearch(
      SAMPLE_ROWS,
      "grace",
      ["name", "age"],
      {
        columns: ["age"],
      },
    );
    assert.equal(result.matchCount, 0);
  });

  it("skips nested objects/arrays instead of calling JSON.stringify", () => {
    const nestedRows: KeyedRow[] = [
      {
        rowId: "n1",
        sourceIndex: 0,
        row: {
          name: "Record",
          nested: { token: "needle" } as unknown as string,
        },
      },
    ];
    const result = filterRowsByGlobalSearch(nestedRows, "needle", [
      "name",
      "nested",
    ]);
    assert.equal(result.matchCount, 0);
  });

  it("scales debounce delay safely by dataset size", () => {
    assert.equal(getSearchDebounceMs(0), 120);
    assert.equal(getSearchDebounceMs(4_999), 120);
    assert.equal(getSearchDebounceMs(5_000), 200);
    assert.equal(getSearchDebounceMs(24_999), 200);
    assert.equal(getSearchDebounceMs(25_000), 300);
    assert.equal(getSearchDebounceMs(50_000), 300);
  });

  it("matches single rows directly via rowMatchesGlobalSearch", () => {
    assert.equal(
      rowMatchesGlobalSearch(SAMPLE_ROWS[0]!.row, ["name", "age"], "lovelace"),
      true,
    );
    assert.equal(
      rowMatchesGlobalSearch(SAMPLE_ROWS[0]!.row, ["age"], "lovelace"),
      false,
    );
    assert.equal(
      rowMatchesGlobalSearch(SAMPLE_ROWS[0]!.row, ["name"], ""),
      true,
    );
  });
});
