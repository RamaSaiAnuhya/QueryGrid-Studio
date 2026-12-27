import { describe, expect, it } from "vitest";
import Papa from "papaparse";
import { serializeRowsToCsv, neutralizeCsvFormula } from "./csv";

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

  it("neutralizes formula-like cell strings and headers without corrupting numbers", () => {
    const result = serializeRowsToCsv(
      [
        {
          name: "=SUM(A1:A2)",
          note: "+cmd|' /C calc'!A0",
          city: "@SUM(1+1)",
          active: -42.5,
        },
        {
          name: "-1+2",
          note: '\t=HYPERLINK("http://evil")',
          city: "  -calc",
          active: "-100.25",
        },
      ],
      {
        columnScope: "all",
        allColumns: ["name", "note", "city", "active"],
        visibleColumns: ["name"],
      },
    );

    const parsed = Papa.parse<Record<string, string>>(result.content, {
      header: true,
      skipEmptyLines: true,
    });

    expect(parsed.data[0]).toEqual({
      name: "'=SUM(A1:A2)",
      note: "'+cmd|' /C calc'!A0",
      city: "'@SUM(1+1)",
      active: "-42.5",
    });
    expect(parsed.data[1]).toEqual({
      name: "'-1+2",
      note: '\'\t=HYPERLINK("http://evil")',
      city: "'  -calc",
      active: "-100.25",
    });
  });

  it("preserves normal text, emails, hyphenated strings, and plain numeric strings", () => {
    expect(neutralizeCsvFormula("")).toBe("");
    expect(neutralizeCsvFormula("Hello world")).toBe("Hello world");
    expect(neutralizeCsvFormula("user@example.com")).toBe("user@example.com");
    expect(neutralizeCsvFormula("order-123")).toBe("order-123");
    expect(neutralizeCsvFormula("-42")).toBe("-42");
    expect(neutralizeCsvFormula("-3.14")).toBe("-3.14");
    expect(neutralizeCsvFormula("+12.5")).toBe("+12.5");
    expect(neutralizeCsvFormula("-1e5")).toBe("-1e5");
    expect(neutralizeCsvFormula("=1+1")).toBe("'=1+1");
    expect(neutralizeCsvFormula("\n=1+1")).toBe("'\n=1+1");
  });
});
