import {
  isStrictIsoDateString,
  type InferredColumnType,
} from "../data/inferType";
import type { CellValue } from "../parsers/types";
import type { DateDisplayFormat } from "../preferences/preferences";

export type FormattedValueKind =
  "null" | "boolean" | "number" | "date" | "object" | "array" | "string";

export interface FormattedCellValue {
  /** Text rendered inside the table cell (may be truncated for display). */
  text: string;
  /** Full untruncated representation for tooltips / row inspector. */
  title: string;
  /** Semantic display category for styling. */
  kind: FormattedValueKind;
  /** True for null or undefined. */
  isMissing: boolean;
  /** True when `text` differs from `title` due to length truncation. */
  isTruncated: boolean;
}

export interface FormatCellOptions {
  /** Inferred column type used to decide whether to format numbers/dates. */
  inferredType?: InferredColumnType;
  /** Locale for number/date formatting (defaults to browser/runtime locale). */
  locale?: string;
  /** Display format for inferred ISO date strings (default: "short"). */
  dateFormat?: DateDisplayFormat;
  /** Max character length for string display before truncation (default: 80). */
  maxStringLength?: number;
  /** Label used for null/undefined cells (default: "null"). */
  nullLabel?: string;
}

const UTC_DATE_FORMATTER_CACHE = new Map<string, Intl.DateTimeFormat>();
const UTC_DATETIME_FORMATTER_CACHE = new Map<string, Intl.DateTimeFormat>();
const NUMBER_FORMATTER_CACHE = new Map<string, Intl.NumberFormat>();

function getUtcDateFormatter(
  locale: string | undefined,
  dateFormat: DateDisplayFormat,
): Intl.DateTimeFormat {
  const key = `${locale ?? "default"}:${dateFormat}`;
  let fmt = UTC_DATE_FORMATTER_CACHE.get(key);
  if (!fmt) {
    const options: Intl.DateTimeFormatOptions =
      dateFormat === "long"
        ? { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }
        : dateFormat === "numeric"
          ? {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              timeZone: "UTC",
            }
          : {
              year: "numeric",
              month: "short",
              day: "2-digit",
              timeZone: "UTC",
            };
    fmt = new Intl.DateTimeFormat(locale, options);
    UTC_DATE_FORMATTER_CACHE.set(key, fmt);
  }
  return fmt;
}

function getUtcDateTimeFormatter(
  locale: string | undefined,
  dateFormat: DateDisplayFormat,
): Intl.DateTimeFormat {
  const key = `${locale ?? "default"}:${dateFormat}`;
  let fmt = UTC_DATETIME_FORMATTER_CACHE.get(key);
  if (!fmt) {
    const options: Intl.DateTimeFormatOptions =
      dateFormat === "long"
        ? {
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
          }
        : dateFormat === "numeric"
          ? {
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "UTC",
            }
          : {
              year: "numeric",
              month: "short",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "UTC",
            };
    fmt = new Intl.DateTimeFormat(locale, options);
    UTC_DATETIME_FORMATTER_CACHE.set(key, fmt);
  }
  return fmt;
}

function getNumberFormatter(locale?: string): Intl.NumberFormat {
  const key = locale ?? "default";
  let fmt = NUMBER_FORMATTER_CACHE.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 6,
    });
    NUMBER_FORMATTER_CACHE.set(key, fmt);
  }
  return fmt;
}

function safeJsonStringify(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function truncateText(
  text: string,
  maxLength: number,
): {
  text: string;
  isTruncated: boolean;
} {
  if (maxLength <= 0 || text.length <= maxLength) {
    return { text, isTruncated: false };
  }
  return {
    text: `${text.slice(0, Math.max(1, maxLength - 1))}…`,
    isTruncated: true,
  };
}

function formatIsoDateString(
  value: string,
  locale?: string,
  dateFormat: DateDisplayFormat = "short",
): string | null {
  const trimmed = value.trim();
  if (!isStrictIsoDateString(trimmed)) return null;

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;

  const hasTimeComponent = /T|\s\d{2}:\d{2}/.test(trimmed);
  if (dateFormat === "iso") {
    return hasTimeComponent
      ? parsed.toISOString().slice(0, 19).replace("T", " ") + " UTC"
      : parsed.toISOString().slice(0, 10);
  }

  return hasTimeComponent
    ? getUtcDateTimeFormatter(locale, dateFormat).format(parsed)
    : getUtcDateFormatter(locale, dateFormat).format(parsed);
}

/**
 * Formats a cell value for UI display without mutating the source value.
 */
export function formatCellValue(
  value: CellValue | undefined,
  options: FormatCellOptions = {},
): FormattedCellValue {
  const {
    inferredType,
    locale,
    dateFormat = "short",
    maxStringLength = 80,
    nullLabel = "null",
  } = options;

  if (value === null || value === undefined) {
    return {
      text: nullLabel,
      title: nullLabel,
      kind: "null",
      isMissing: true,
      isTruncated: false,
    };
  }

  if (typeof value === "boolean") {
    const label = value ? "true" : "false";
    return {
      text: label,
      title: label,
      kind: "boolean",
      isMissing: false,
      isTruncated: false,
    };
  }

  if (typeof value === "number") {
    const title = Number.isFinite(value) ? String(value) : String(value);
    const shouldLocaleFormat =
      inferredType === "number" ||
      inferredType === "mixed" ||
      inferredType === undefined;
    const text =
      shouldLocaleFormat && Number.isFinite(value)
        ? getNumberFormatter(locale).format(value)
        : title;

    return {
      text,
      title,
      kind: "number",
      isMissing: false,
      isTruncated: text !== title,
    };
  }

  if (Array.isArray(value)) {
    const full = safeJsonStringify(value);
    const compact = value.length === 0 ? "[]" : `[… ${value.length}]`;
    return {
      text: compact,
      title: full,
      kind: "array",
      isMissing: false,
      isTruncated: full !== compact,
    };
  }

  if (typeof value === "object") {
    const full = safeJsonStringify(value);
    const keys = Object.keys(value as Record<string, unknown>);
    const compact = keys.length === 0 ? "{}" : "{…}";
    return {
      text: compact,
      title: full,
      kind: "object",
      isMissing: false,
      isTruncated: full !== compact,
    };
  }

  // String values
  const rawStr = String(value);
  if (inferredType === "date") {
    const formattedDate = formatIsoDateString(rawStr, locale, dateFormat);
    if (formattedDate) {
      return {
        text: formattedDate,
        title: rawStr,
        kind: "date",
        isMissing: false,
        isTruncated: false,
      };
    }
  }

  const { text, isTruncated } = truncateText(rawStr, maxStringLength);
  return {
    text,
    title: rawStr,
    kind: "string",
    isMissing: false,
    isTruncated,
  };
}
