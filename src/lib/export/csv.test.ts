import { describe, expect, it } from "vitest";
import Papa from "papaparse";
import { serializeRowsToCsv } from "./csv";

describe("serializeRowsToCsv", () => {
  const options = {
    columnScope: "all" as const,
    allColumns: ["name", "note", "city", "active"],
    visibleColumns: ["name", "city"],
  };

  it("includes headers and all columns", () => {
    const result = serializeRowsToCsv(
      [{ name: "Anu", note: "Student", city: "Guntur", active: true }],
      options,
    );

    const parsed = Papa.parse(result.content, {
      header: true,
      skipEmptyLines: true,
    });

    expect(parsed.data).toEqual([
      { name: "Anu", note: "Student", city: "Guntur", active: "true" },
    ]);
    expect(result.columns).toEqual(options.allColumns);
    expect(result.rowCount).toBe(1);
  });

  it("exports visible columns only", () => {
    const result = serializeRowsToCsv(
      [{ name: "Anu", note: "Student", city: "Guntur", active: true }],
      { ...options, columnScope: "visible" },
    );

    expect(result.columns).toEqual(["name", "city"]);
    expect(result.content).toContain("name,city");
    expect(result.content).not.toContain("note");
  });

  it("correctly escapes commas, quotes and embedded newlines", () => {
    const result = serializeRowsToCsv(
      [
        {
          name: "Anu",
          note: 'Likes CSV, JSON and "React"\nTypeScript',
          city: "Guntur",
          active: true,
        },
      ],
      options,
    );

    const parsed = Papa.parse(result.content, {
      header: true,
      skipEmptyLines: true,
    });

    expect(parsed.errors).toHaveLength(0);
    expect(parsed.data[0]).toMatchObject({
      name: "Anu",
      note: 'Likes CSV, JSON and "React"\nTypeScript',
    });
  });

  it("handles null values and Unicode", () => {
    const result = serializeRowsToCsv(
      [{ name: "東京", note: null, city: "भारत", active: false }],
      options,
    );

    const parsed = Papa.parse(result.content, {
      header: true,
      skipEmptyLines: true,
    });

    expect(parsed.data[0]).toMatchObject({
      name: "東京",
      note: "",
      city: "भारत",
      active: "false",
    });
  });

  it("handles an empty dataset while retaining headers", () => {
    const result = serializeRowsToCsv([], options);

    expect(result.content.startsWith("name,note,city,active")).toBe(true);
    expect(result.rowCount).toBe(0);
    expect(result.columns).toEqual(options.allColumns);
  });

  it("ends the output with the configured line ending", () => {
    const result = serializeRowsToCsv([], {
      ...options,
      newline: "\n",
    });

    expect(result.content.endsWith("\n")).toBe(true);
  });
});
