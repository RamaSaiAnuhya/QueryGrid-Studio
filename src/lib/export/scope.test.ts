import { describe, expect, it } from "vitest";
import { resolveExportColumns } from "./scope";

describe("resolveExportColumns", () => {
  const allColumns = ["name", "age", "city", "active"];

  it("returns all columns in dataset order", () => {
    expect(resolveExportColumns("all", allColumns, ["city", "name"])).toEqual([
      "name",
      "age",
      "city",
      "active",
    ]);
  });

  it("returns only visible columns in dataset order", () => {
    expect(
      resolveExportColumns("visible", allColumns, ["city", "name"]),
    ).toEqual(["name", "city"]);
  });

  it("returns no columns when none are visible", () => {
    expect(resolveExportColumns("visible", allColumns, [])).toEqual([]);
  });

  it("handles an empty dataset schema", () => {
    expect(resolveExportColumns("all", [], [])).toEqual([]);
    expect(resolveExportColumns("visible", [], [])).toEqual([]);
  });
});
