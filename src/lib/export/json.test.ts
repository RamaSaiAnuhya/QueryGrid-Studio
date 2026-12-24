import { describe, expect, it } from "vitest";
import { serializeRowsToJson } from "./json";

describe("serializeRowsToJson", () => {
  const options = {
    columnScope: "all" as const,
    allColumns: ["name", "age", "city"],
    visibleColumns: ["name", "age"],
  };

  it("serializes all columns", () => {
    const result = serializeRowsToJson(
      [{ name: "Anu", age: 21, city: "Guntur" }],
      options,
    );

    expect(JSON.parse(result.content)).toEqual([
      { name: "Anu", age: 21, city: "Guntur" },
    ]);
    expect(result.columns).toEqual(["name", "age", "city"]);
    expect(result.rowCount).toBe(1);
  });

  it("serializes only visible columns", () => {
    const result = serializeRowsToJson(
      [{ name: "Anu", age: 21, city: "Guntur" }],
      { ...options, columnScope: "visible" },
    );

    expect(JSON.parse(result.content)).toEqual([{ name: "Anu", age: 21 }]);
  });

  it("preserves null values and Unicode", () => {
    const result = serializeRowsToJson(
      [{ name: "東京", age: null, city: "भारत" }],
      options,
    );

    expect(JSON.parse(result.content)).toEqual([
      { name: "東京", age: null, city: "भारत" },
    ]);
  });

  it("converts non-finite numbers to null", () => {
    const result = serializeRowsToJson(
      [{ name: "Anu", age: Number.POSITIVE_INFINITY, city: "Guntur" }],
      options,
    );

    expect(JSON.parse(result.content)[0].age).toBeNull();
  });

  it("handles an empty dataset", () => {
    const result = serializeRowsToJson([], options);

    expect(JSON.parse(result.content)).toEqual([]);
    expect(result.rowCount).toBe(0);
    expect(result.columns).toEqual(options.allColumns);
  });

  it("ends the output with a newline", () => {
    const result = serializeRowsToJson([], options);
    expect(result.content.endsWith("\n")).toBe(true);
  });
});
