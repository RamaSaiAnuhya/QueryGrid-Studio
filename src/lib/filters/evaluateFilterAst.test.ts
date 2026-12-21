import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  createConditionNode,
  createGroupNode,
  type FilterExpression,
} from "./filterAst";
import { evaluateFilterExpression, type KeyedRow } from "./evaluateFilterAst";

const sampleRows: KeyedRow[] = [
  {
    rowId: "1",
    sourceIndex: 0,
    row: { name: "Ada", dept: "Eng", salary: 140, active: true },
  },
  {
    rowId: "2",
    sourceIndex: 1,
    row: { name: "Lin", dept: "Eng", salary: 95, active: false },
  },
  {
    rowId: "3",
    sourceIndex: 2,
    row: { name: "Maya", dept: "Sales", salary: 110, active: true },
  },
  {
    rowId: "4",
    sourceIndex: 3,
    row: { name: "Omar", dept: null, salary: null, active: true },
  },
];

function expr(root: FilterExpression["root"]): FilterExpression {
  return { version: 1, root };
}

describe("evaluateFilterExpression", () => {
  it("matches all rows for an empty root group by default (vacuous truth)", () => {
    const result = evaluateFilterExpression(
      sampleRows,
      expr(createGroupNode("AND", [])),
      { availableColumns: ["name", "dept", "salary", "active"] },
    );
    assert.deepEqual(
      result.rows.map((r) => r.rowId),
      ["1", "2", "3", "4"],
    );
  });

  it("matches all rows for a root group containing only incomplete conditions", () => {
    const root = createGroupNode("AND", [
      createConditionNode("dept", "contains", ""),
    ]);
    const result = evaluateFilterExpression(sampleRows, expr(root), {
      availableColumns: ["name", "dept", "salary", "active"],
    });
    assert.deepEqual(
      result.rows.map((r) => r.rowId),
      ["1", "2", "3", "4"],
    );
  });

  it("regression: nested incomplete AND group inside OR does not match all rows", () => {
    const nestedIncompleteAnd = createGroupNode("AND", [
      createConditionNode("dept", "contains", ""),
    ]);
    const salesCondition = createConditionNode("dept", "equals", "Sales");
    const root = createGroupNode("OR", [nestedIncompleteAnd, salesCondition]);

    const result = evaluateFilterExpression(sampleRows, expr(root), {
      availableColumns: ["name", "dept", "salary", "active"],
    });

    assert.deepEqual(
      result.rows.map((r) => r.rowId),
      ["3"],
    );
  });

  it("enforces AND semantics (all conditions must match)", () => {
    const root = createGroupNode("AND", [
      createConditionNode("dept", "equals", "Eng"),
      { ...createConditionNode("salary", "gte", 100), operator: "gte" },
    ]);
    const result = evaluateFilterExpression(sampleRows, expr(root), {
      availableColumns: ["name", "dept", "salary", "active"],
    });
    assert.deepEqual(
      result.rows.map((r) => r.rowId),
      ["1"],
    );
  });

  it("enforces OR semantics (at least one condition must match)", () => {
    const root = createGroupNode("OR", [
      createConditionNode("dept", "equals", "Sales"),
      { ...createConditionNode("salary", "gt", 130), operator: "gt" },
    ]);
    const result = evaluateFilterExpression(sampleRows, expr(root), {
      availableColumns: ["name", "dept", "salary", "active"],
    });
    assert.deepEqual(
      result.rows.map((r) => r.rowId),
      ["1", "3"],
    );
  });
});

it("regression: 'on' matches timestamped values on the same UTC calendar date", () => {
  const rowsWithDates: KeyedRow[] = [
    {
      rowId: "d1",
      sourceIndex: 0,
      row: { createdAt: "2025-02-01T15:30:00Z" },
    },
    {
      rowId: "d2",
      sourceIndex: 1,
      row: { createdAt: "2025-02-01T00:00:00Z" },
    },
    {
      rowId: "d3",
      sourceIndex: 2,
      row: { createdAt: "2025-02-02T01:00:00Z" },
    },
  ];

  const root = createGroupNode("AND", [
    createConditionNode("createdAt", "on", "2025-02-01"),
  ]);

  const result = evaluateFilterExpression(rowsWithDates, expr(root), {
    availableColumns: ["createdAt"],
  });

  assert.deepEqual(
    result.rows.map((r) => r.rowId),
    ["d1", "d2"],
  );
});
