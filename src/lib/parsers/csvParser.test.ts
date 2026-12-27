import { describe, expect, it } from "vitest";
import { parseCsv } from "./csvParser";

describe("parseCsv warning aggregation", () => {
  it("aggregates warnings for many short rows instead of emitting one per row", () => {
    const lines = ["a,b,c"];
    for (let i = 0; i < 120; i++) {
      lines.push(`row${i},only_two`);
    }

    const result = parseCsv(lines.join("\n"), { sourceName: "ragged.csv" });
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.rowCount).toBe(120);
    expect(result.data.warnings).toHaveLength(1);
    expect(result.data.warnings[0]).toContain("120 rows had fewer fields");
    expect(result.data.warnings[0]).toContain("+115 more");
  });

  it("aggregates warnings for multiple extra-field rows and preserves data", () => {
    const csv = ["a,b", "1,2,3", "4,5,6,7", "8,9,10"].join("\n");

    const result = parseCsv(csv, { sourceName: "wide.csv" });
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.columns).toEqual(["a", "b", "extra_1", "extra_2"]);
    expect(result.data.warnings).toHaveLength(2);
    expect(result.data.warnings[0]).toContain("2 rows had extra fields");
    expect(result.data.warnings[1]).toContain("Row 4 has 1 fewer field");
  });
});
