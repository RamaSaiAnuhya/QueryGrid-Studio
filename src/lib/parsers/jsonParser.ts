import {
  createParseError,
  type CellValue,
  type DatasetRow,
  type ParsedDataset,
  type ParseResult,
} from "./types";

export interface ParseJsonOptions {
  sourceName?: string;
  /** How nested objects or arrays inside cells are normalized. */
  nestedMode?: "stringify" | "reject";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function cloneRecords(
  records: Record<string, unknown>[],
): Record<string, unknown>[] {
  if (typeof structuredClone === "function") {
    return structuredClone(records);
  }
  return JSON.parse(JSON.stringify(records)) as Record<string, unknown>[];
}

function normalizeCellValue(
  value: unknown,
  nestedMode: "stringify" | "reject",
  rowIndex: number,
  key: string,
  warnings: string[],
): ParseResult<CellValue> {
  if (value === undefined || value === null) {
    return { success: true, data: null };
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    if (typeof value === "number" && !Number.isFinite(value)) {
      warnings.push(
        `Row ${rowIndex + 1}, column "${key}": non-finite number normalized to null.`,
      );
      return { success: true, data: null };
    }
    return { success: true, data: value };
  }

  if (nestedMode === "reject") {
    return createParseError(
      "INVALID_SCHEMA",
      `Unsupported nested value in column "${key}" on row ${rowIndex + 1}.`,
      { line: rowIndex + 1, column: key },
    );
  }

  try {
    const serialized = JSON.stringify(value);
    warnings.push(
      `Row ${rowIndex + 1}, column "${key}": nested value serialized as JSON string.`,
    );
    return { success: true, data: serialized ?? null };
  } catch {
    return createParseError(
      "INVALID_SCHEMA",
      `Could not serialize nested value in column "${key}" on row ${rowIndex + 1}.`,
      { line: rowIndex + 1, column: key },
    );
  }
}

function extractSyntaxPosition(error: unknown): number | undefined {
  if (!(error instanceof Error)) return undefined;
  const match = /\bposition\s+(\d+)\b/i.exec(error.message);
  if (!match) return undefined;
  const pos = Number(match[1]);
  return Number.isSafeInteger(pos) && pos >= 0 ? pos : undefined;
}

function positionToLine(text: string, position: number): number {
  const clamped = Math.min(Math.max(0, position), text.length);
  let line = 1;
  for (let i = 0; i < clamped; i++) {
    if (text.charCodeAt(i) === 10 /* '\n' */) {
      line += 1;
    }
  }
  return line;
}

/**
 * Parses untrusted JSON text into a normalized ParsedDataset.
 * - Strips leading UTF-8 BOM if present
 * - Rejects empty/whitespace-only input
 * - Rejects null, primitives, arrays of primitives, or non-plain objects
 * - Normalizes a single root object into a 1-row dataset
 * - Accepts an empty array as a valid 0-row dataset
 * - Collects union of keys across rows; missing keys become null
 * - Preserves cloned raw records for nested JSON inspection
 */
export function parseJson(
  rawText: string,
  options: ParseJsonOptions = {},
): ParseResult<ParsedDataset> {
  const { sourceName = "pasted.json", nestedMode = "stringify" } = options;
  const normalizedText = rawText.replace(/^\uFEFF/, "");

  // 1 & 2. Reject empty or whitespace-only input
  if (normalizedText.trim().length === 0) {
    return createParseError(
      "EMPTY_INPUT",
      "JSON input is empty or contains only whitespace.",
      { line: 1 },
    );
  }

  // 3. Parse with JSON.parse inside try/catch, keeping output unknown
  let parsed: unknown;
  try {
    parsed = JSON.parse(normalizedText) as unknown;
  } catch (err) {
    const position = extractSyntaxPosition(err);
    const detail = err instanceof Error ? err.message : "Invalid JSON syntax.";
    const line =
      position !== undefined
        ? positionToLine(normalizedText, position)
        : undefined;

    return createParseError(
      "MALFORMED_SYNTAX",
      `Invalid JSON: ${detail}`,
      line !== undefined ? { line } : undefined,
    );
  }

  // 4, 5, 6, 7, 8. Validate and normalize root structure
  let rawRecords: Record<string, unknown>[];

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      return {
        success: true,
        data: {
          sourceName,
          format: "json",
          columns: [],
          rows: [],
          rowCount: 0,
          warnings: [],
          rawRecords: [],
        },
      };
    }

    for (let i = 0; i < parsed.length; i++) {
      if (!isPlainObject(parsed[i])) {
        return createParseError(
          "INVALID_SCHEMA",
          `JSON array element at index ${i} must be an object (got ${
            parsed[i] === null ? "null" : typeof parsed[i]
          }).`,
          { line: i + 1 },
        );
      }
    }

    rawRecords = parsed as Record<string, unknown>[];
  } else if (isPlainObject(parsed)) {
    rawRecords = [parsed];
  } else {
    const rootKind = parsed === null ? "null" : typeof parsed;
    return createParseError(
      "INVALID_SCHEMA",
      `Unsupported JSON root structure (${rootKind}). Expected an array of objects or a single object.`,
      { line: 1 },
    );
  }

  // Collect union of column keys in first-seen order (handles missing keys across rows)
  const columnSet = new Set<string>();
  for (const record of rawRecords) {
    for (const key of Object.keys(record)) {
      columnSet.add(key);
    }
  }
  const columns = Array.from(columnSet);

  const warnings: string[] = [];
  const rows: DatasetRow[] = [];

  for (let rowIndex = 0; rowIndex < rawRecords.length; rowIndex++) {
    const record = rawRecords[rowIndex];
    const row: DatasetRow = {};

    for (const col of columns) {
      if (!Object.prototype.hasOwnProperty.call(record, col)) {
        row[col] = null;
        continue;
      }

      const cellResult = normalizeCellValue(
        record[col],
        nestedMode,
        rowIndex,
        col,
        warnings,
      );

      if (!cellResult.success) {
        return cellResult;
      }

      row[col] = cellResult.data;
    }

    rows.push(row);
  }

  return {
    success: true,
    data: {
      sourceName,
      format: "json",
      columns,
      rows,
      rowCount: rows.length,
      warnings,
      rawRecords: cloneRecords(rawRecords),
    },
  };
}
