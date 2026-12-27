import { describe, expect, it } from "vitest";
import {
  DEFAULT_PREFERENCES,
  getDensityCellPadding,
  resolveIsDarkTheme,
  validatePreferencesPayload,
} from "./preferences";

describe("resolveIsDarkTheme", () => {
  it("resolves explicit light/dark and system fallback", () => {
    expect(resolveIsDarkTheme("light", true)).toBe(false);
    expect(resolveIsDarkTheme("dark", false)).toBe(true);
    expect(resolveIsDarkTheme("system", true)).toBe(true);
    expect(resolveIsDarkTheme("system", false)).toBe(false);
  });
});

describe("validatePreferencesPayload", () => {
  it("returns defaults with no error when storage is empty", () => {
    const result = validatePreferencesPayload(null);
    expect(result.hadInvalidData).toBe(false);
    expect(result.migratedLegacyTheme).toBe(false);
    expect(result.issues).toEqual([]);
    expect(result.preferences).toEqual(DEFAULT_PREFERENCES);
  });

  it("migrates legacy theme key when themeMode is missing", () => {
    const fromEmpty = validatePreferencesPayload(null, "dark");
    expect(fromEmpty.hadInvalidData).toBe(false);
    expect(fromEmpty.migratedLegacyTheme).toBe(true);
    expect(fromEmpty.preferences.themeMode).toBe("dark");

    const fromPartial = validatePreferencesPayload(
      JSON.stringify({ defaultPageSize: 50 }),
      "light",
    );
    expect(fromPartial.hadInvalidData).toBe(false);
    expect(fromPartial.migratedLegacyTheme).toBe(true);
    expect(fromPartial.preferences.themeMode).toBe("light");
    expect(fromPartial.preferences.defaultPageSize).toBe(50);
  });

  it("prefers unified themeMode over legacy theme key", () => {
    const result = validatePreferencesPayload(
      JSON.stringify({ themeMode: "light" }),
      "dark",
    );
    expect(result.hadInvalidData).toBe(false);
    expect(result.migratedLegacyTheme).toBe(false);
    expect(result.preferences.themeMode).toBe("light");
  });

  it("flags invalid legacy theme values", () => {
    const result = validatePreferencesPayload(null, "sepia");
    expect(result.hadInvalidData).toBe(true);
    expect(result.preferences.themeMode).toBe("system");
  });

  it("recovers safely from malformed JSON", () => {
    const result = validatePreferencesPayload("{not valid json");
    expect(result.hadInvalidData).toBe(true);
    expect(result.issues.length).toBeGreaterThan(0);
    expect(result.preferences).toEqual(DEFAULT_PREFERENCES);
  });

  it("rejects non-object JSON payloads like arrays or primitives", () => {
    expect(validatePreferencesPayload("[]").hadInvalidData).toBe(true);
    expect(validatePreferencesPayload('"hello"').hadInvalidData).toBe(true);
    expect(validatePreferencesPayload("null").hadInvalidData).toBe(true);
  });

  it("accepts valid preference overrides including themeMode", () => {
    const result = validatePreferencesPayload(
      JSON.stringify({
        themeMode: "dark",
        defaultDelimiter: ";",
        maxPreviewRows: 20,
        defaultPageSize: 50,
        dateDisplayFormat: "iso",
        tableDensity: "compact",
      }),
    );
    expect(result.hadInvalidData).toBe(false);
    expect(result.preferences).toEqual({
      themeMode: "dark",
      defaultDelimiter: ";",
      maxPreviewRows: 20,
      defaultPageSize: 50,
      dateDisplayFormat: "iso",
      tableDensity: "compact",
    });
  });

  it("sanitizes invalid fields individually while keeping valid ones", () => {
    const result = validatePreferencesPayload(
      JSON.stringify({
        themeMode: "neon",
        defaultDelimiter: "|",
        maxPreviewRows: 500,
        defaultPageSize: 17,
        dateDisplayFormat: "epoch",
        tableDensity: "spacious",
      }),
    );
    expect(result.hadInvalidData).toBe(true);
    expect(result.preferences).toEqual({
      themeMode: DEFAULT_PREFERENCES.themeMode,
      defaultDelimiter: DEFAULT_PREFERENCES.defaultDelimiter,
      maxPreviewRows: 100,
      defaultPageSize: DEFAULT_PREFERENCES.defaultPageSize,
      dateDisplayFormat: DEFAULT_PREFERENCES.dateDisplayFormat,
      tableDensity: "spacious",
    });
  });
});

describe("getDensityCellPadding", () => {
  it("returns distinct padding classes per density mode", () => {
    expect(getDensityCellPadding("compact")).toContain("py-1");
    expect(getDensityCellPadding("comfortable")).toContain("py-2");
    expect(getDensityCellPadding("spacious")).toContain("py-3");
  });
});
