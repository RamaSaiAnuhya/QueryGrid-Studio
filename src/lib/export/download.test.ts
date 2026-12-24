import { describe, expect, it } from "vitest";
import { buildSafeExportFilename } from "./download";

describe("buildSafeExportFilename", () => {
  const timestamp = new Date("2026-12-24T10:30:45.000Z");

  it("creates a safe CSV filename", () => {
    expect(
      buildSafeExportFilename("Sales Report.csv", "csv", "visible", timestamp),
    ).toBe("sales-report-visible-cols-2026-12-24T10-30-45.csv");
  });

  it("creates a safe JSON filename", () => {
    expect(
      buildSafeExportFilename("Sales Report.json", "json", "all", timestamp),
    ).toBe("sales-report-all-cols-2026-12-24T10-30-45.json");
  });

  it("sanitizes path traversal characters", () => {
    const filename = buildSafeExportFilename(
      "../../private/data.csv",
      "csv",
      "all",
      timestamp,
    );

    expect(filename).not.toContain("/");
    expect(filename).not.toContain("\\");
    expect(filename).not.toContain("..");
  });

  it("uses a fallback for an empty or unsafe source name", () => {
    expect(buildSafeExportFilename("***", "csv", "all", timestamp)).toBe(
      "dataset-all-cols-2026-12-24T10-30-45.csv",
    );
  });

  it("limits the sanitized source slug length", () => {
    const filename = buildSafeExportFilename(
      `${"a".repeat(100)}.csv`,
      "csv",
      "all",
      timestamp,
    );

    expect(filename.startsWith(`${"a".repeat(48)}-`)).toBe(true);
  });
});
