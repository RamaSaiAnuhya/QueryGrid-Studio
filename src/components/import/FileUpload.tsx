import React, { useEffect, useRef, useState } from "react";
import { parseCsv } from "../../lib/parsers/csvParser";
import { parseJson } from "../../lib/parsers/jsonParser";
import {
  createParseError,
  type ImportPhase,
  type ParseError,
  type ParsedDataset,
  type ParseResult,
  type SupportedFormat,
} from "../../lib/parsers/types";

export interface FileUploadProps {
  maxBytes?: number;
  defaultDelimiter?: "," | "\t" | ";";
  onDatasetParsed: (dataset: ParsedDataset) => void;
  onParseError?: (error: ParseError) => void;
  onPhaseChange?: (phase: ImportPhase) => void;
}

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([".csv", ".json"]);
const ALLOWED_MIME_TYPES = new Set([
  "text/csv",
  "application/csv",
  "application/json",
  "text/json",
  "application/vnd.ms-excel",
  "",
]);

function getExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex === -1 ? "" : fileName.slice(dotIndex).toLowerCase();
}

function detectFormatFromContent(
  text: string,
  ext: string,
): ParseResult<SupportedFormat> {
  const trimmed = text.trim();

  if (trimmed.length === 0) {
    return createParseError(
      "EMPTY_INPUT",
      "The selected file is empty or contains only whitespace.",
    );
  }

  const looksLikeJson = trimmed.startsWith("{") || trimmed.startsWith("[");

  if (ext === ".json") {
    if (!looksLikeJson) {
      return createParseError(
        "MALFORMED_SYNTAX",
        "File has a .json extension, but its content does not start with '{' or '['.",
      );
    }
    return { success: true, data: "json" };
  }

  if (looksLikeJson) {
    return createParseError(
      "INVALID_SCHEMA",
      "File has a .csv extension, but its content appears to be JSON. Rename it to .json or import as JSON.",
    );
  }

  return { success: true, data: "csv" };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export function FileUpload({
  maxBytes = DEFAULT_MAX_BYTES,
  defaultDelimiter = ",",
  onDatasetParsed,
  onParseError,
  onPhaseChange,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const inFlightRef = useRef(false);
  const isMountedRef = useRef(true);

  const [phase, setPhase] = useState<ImportPhase>("idle");
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<ParseError | null>(null);
  const [lastDataset, setLastDataset] = useState<ParsedDataset | null>(null);
  const [activeFileName, setActiveFileName] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const isBusy = phase === "reading" || phase === "parsing";

  const transitionPhase = (next: ImportPhase) => {
    if (!isMountedRef.current) return;
    setPhase(next);
    onPhaseChange?.(next);
  };

  const resetInput = () => {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const fail = (err: ParseError) => {
    inFlightRef.current = false;
    if (!isMountedRef.current) return;
    setError(err);
    transitionPhase("error");
    onParseError?.(err);
    resetInput();
  };

  const processFile = async (file: File) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;

    if (isMountedRef.current) {
      setError(null);
      setActiveFileName(file.name);
    }

    const ext = getExtension(file.name);
    const mimeType = (file.type || "").toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      fail({
        code: "UNSUPPORTED_FORMAT",
        message: `Unsupported file extension "${ext || "none"}". Only .json and .csv files are supported.`,
      });
      return;
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      fail({
        code: "UNSUPPORTED_FORMAT",
        message: `Unsupported file type "${file.type}". Expected CSV or JSON content.`,
      });
      return;
    }

    if (file.size === 0) {
      fail({
        code: "EMPTY_INPUT",
        message: "The selected file is 0 bytes.",
      });
      return;
    }

    if (file.size > maxBytes) {
      fail({
        code: "FILE_TOO_LARGE",
        message: `File is ${formatBytes(file.size)}, which exceeds the ${formatBytes(maxBytes)} limit.`,
      });
      return;
    }

    // 1. Reading phase + UTF-8 BOM normalization
    transitionPhase("reading");
    let text: string;
    try {
      text = (await file.text()).replace(/^\uFEFF/, "");
    } catch {
      fail({
        code: "FILE_READ_ERROR",
        message: "Could not read the file from disk. Please try again.",
      });
      return;
    }

    if (!isMountedRef.current) {
      inFlightRef.current = false;
      return;
    }

    // 2. Parsing phase
    transitionPhase("parsing");
    await nextFrame();

    if (!isMountedRef.current) {
      inFlightRef.current = false;
      return;
    }

    const formatCheck = detectFormatFromContent(text, ext);
    if (!formatCheck.success) {
      fail(formatCheck.error);
      return;
    }

    const result =
      formatCheck.data === "json"
        ? parseJson(text, { sourceName: file.name })
        : parseCsv(text, {
            sourceName: file.name,
            format: "csv",
            delimiter: defaultDelimiter,
          });

    if (!result.success) {
      fail(result.error);
      return;
    }

    // 3. Success phase
    inFlightRef.current = false;
    if (!isMountedRef.current) return;
    setError(null);
    setLastDataset(result.data);
    transitionPhase("success");
    onDatasetParsed(result.data);
    resetInput();
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    if (isBusy) return;
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (isBusy) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    if (isBusy) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const dropzoneHeadline =
    phase === "reading"
      ? `Reading ${activeFileName ?? "file"}...`
      : phase === "parsing"
        ? `Parsing ${activeFileName ?? "file"}...`
        : isDragging
          ? "Drop your .json or .csv file to import"
          : "Drag and drop a .json or .csv file here";

  return (
    <div className="space-y-3" aria-busy={isBusy}>
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
          isBusy
            ? "cursor-wait border-accent/50 bg-surface/80 opacity-80"
            : isDragging
              ? "border-accent bg-accent/10"
              : "border-border bg-surface hover:border-accent/60"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".json,.csv"
          disabled={isBusy}
          onChange={handleInputChange}
          aria-label="Choose JSON or CSV file"
          className="sr-only"
        />

        <span className="mb-2 inline-flex items-center rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
          Status: {phase}
        </span>

        <p className="text-base font-semibold text-primary">
          {dropzoneHeadline}
        </p>

        <p className="mt-1 text-xs text-muted">
          Max size: {formatBytes(maxBytes)} · Content is verified before parsing
        </p>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => inputRef.current?.click()}
          className="mt-4 inline-flex items-center justify-center rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50"
        >
          {phase === "reading"
            ? "Reading file..."
            : phase === "parsing"
              ? "Parsing..."
              : "Choose File"}
        </button>
      </div>

      {phase === "success" && lastDataset && (
        <div
          role="status"
          className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-sm text-accent"
        >
          <p className="font-semibold">
            Loaded {lastDataset.sourceName} ({lastDataset.rowCount} rows,{" "}
            {lastDataset.columns.length} columns)
          </p>
          {lastDataset.warnings.length > 0 && (
            <p className="mt-0.5 text-xs opacity-90">
              {lastDataset.warnings.length} parser warning(s) recorded.
            </p>
          )}
        </div>
      )}

      {phase === "error" && error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          <p className="font-semibold">
            Import failed ({error.code})
            {error.line !== undefined ? ` · line ${error.line}` : ""}
          </p>
          <p className="mt-0.5">{error.message}</p>
        </div>
      )}
    </div>
  );
}

export default FileUpload;
