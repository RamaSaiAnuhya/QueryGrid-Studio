import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  Loader2,
  Upload,
} from "lucide-react";
import { parseWithWorker } from "../../lib/parsers/parseWorkerClient";
import { readFileText } from "../../lib/parsers/readFileText";
import {
  createParseError,
  type ImportPhase,
  type ParseError,
  type ParsedDataset,
  type ParseResult,
  type SupportedFormat,
} from "../../lib/parsers/types";
import { btnPrimary, btnSecondary } from "../ui/styles";

export interface FileUploadProps {
  maxBytes?: number;
  defaultDelimiter?: "," | "\t" | ";";
  onDatasetParsed: (dataset: ParsedDataset) => void;
  onParseError?: (error: ParseError) => void;
  onPhaseChange?: (phase: ImportPhase) => void;
  /** Compact replacement bar shown when a dataset is already loaded. */
  compact?: boolean;
}

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([".csv", ".json"]);
const ALLOWED_MIME_TYPES = new Set([
  "text/csv",
  "text/x-csv",
  "text/plain",
  "text/comma-separated-values",
  "application/csv",
  "application/x-csv",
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

function ParseErrorAlert({ error }: { error: ParseError }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-lg border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
    >
      <AlertTriangle size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold">
          Import failed
          <span className="font-mono font-normal"> · {error.code}</span>
          {error.line !== undefined ? ` · line ${error.line}` : ""}
        </p>
        <p className="mt-0.5 opacity-90">{error.message}</p>
      </div>
    </div>
  );
}

export function FileUpload({
  maxBytes = DEFAULT_MAX_BYTES,
  defaultDelimiter,
  onDatasetParsed,
  onParseError,
  onPhaseChange,
  compact = false,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const inFlightRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const importRunIdRef = useRef(0);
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
      importRunIdRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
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

  const isStaleRun = (runId: number, controller: AbortController): boolean =>
    !isMountedRef.current ||
    controller.signal.aborted ||
    importRunIdRef.current !== runId;

  const fail = (
    err: ParseError,
    runId?: number,
    controller?: AbortController,
  ) => {
    if (
      runId !== undefined &&
      controller !== undefined &&
      isStaleRun(runId, controller)
    ) {
      return;
    }
    inFlightRef.current = false;
    abortControllerRef.current = null;
    if (!isMountedRef.current) return;
    setError(err);
    transitionPhase("error");
    onParseError?.(err);
    resetInput();
  };

  const handleCancel = () => {
    importRunIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    inFlightRef.current = false;
    if (!isMountedRef.current) return;
    setError(null);
    setActiveFileName(null);
    transitionPhase("idle");
    resetInput();
  };

  const processFile = async (file: File) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const runId = ++importRunIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    if (isMountedRef.current) {
      setError(null);
      setActiveFileName(file.name);
    }

    const ext = getExtension(file.name);
    const mimeType = (file.type || "").toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(ext)) {
      fail(
        {
          code: "UNSUPPORTED_FORMAT",
          message: `Unsupported file extension "${ext || "none"}". Only .json and .csv files are supported.`,
        },
        runId,
        controller,
      );
      return;
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      fail(
        {
          code: "UNSUPPORTED_FORMAT",
          message: `Unsupported file type "${file.type}". Expected CSV or JSON content.`,
        },
        runId,
        controller,
      );
      return;
    }

    if (file.size === 0) {
      fail(
        {
          code: "EMPTY_INPUT",
          message: "The selected file is 0 bytes.",
        },
        runId,
        controller,
      );
      return;
    }

    if (file.size > maxBytes) {
      fail(
        {
          code: "FILE_TOO_LARGE",
          message: `File is ${formatBytes(file.size)}, which exceeds the ${formatBytes(maxBytes)} limit.`,
        },
        runId,
        controller,
      );
      return;
    }

    // 1. Reading phase (abortable FileReader + UTF-8 BOM normalization)
    transitionPhase("reading");
    let text: string;
    try {
      const readOutcome = await readFileText(file, controller.signal);
      if (readOutcome.cancelled || isStaleRun(runId, controller)) {
        return;
      }
      text = readOutcome.text;
    } catch {
      if (isStaleRun(runId, controller)) return;
      fail(
        {
          code: "FILE_READ_ERROR",
          message: "Could not read the file from disk. Please try again.",
        },
        runId,
        controller,
      );
      return;
    }

    if (isStaleRun(runId, controller)) {
      return;
    }

    // 2. Parsing phase (offloaded to Web Worker when payload >= 256 KB)
    transitionPhase("parsing");
    await nextFrame();

    if (isStaleRun(runId, controller)) {
      return;
    }

    const formatCheck = detectFormatFromContent(text, ext);
    if (!formatCheck.success) {
      fail(formatCheck.error, runId, controller);
      return;
    }

    const outcome = await parseWithWorker(
      {
        format: formatCheck.data,
        text,
        sourceName: file.name,
        delimiter: defaultDelimiter,
        byteLength: file.size,
      },
      {
        signal: controller.signal,
      },
    );

    if (outcome.cancelled || isStaleRun(runId, controller)) {
      return;
    }

    const { result } = outcome;
    if (!result.success) {
      fail(result.error, runId, controller);
      return;
    }

    // 3. Success phase
    inFlightRef.current = false;
    abortControllerRef.current = null;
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
      ? `Reading ${activeFileName ?? "file"}…`
      : phase === "parsing"
        ? `Parsing ${activeFileName ?? "file"}…`
        : isDragging
          ? "Release to parse this file"
          : "Drop a CSV or JSON file here";

  if (compact) {
    const compactHeadline =
      phase === "reading"
        ? `Reading ${activeFileName ?? "file"}…`
        : phase === "parsing"
          ? `Parsing ${activeFileName ?? "file"}…`
          : isDragging
            ? "Release to replace the active dataset"
            : "Replace dataset — drop a file or choose one";

    return (
      <div className="space-y-2" aria-busy={isBusy}>
        <div
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-wrap items-center gap-3 rounded-xl border border-dashed px-3.5 py-2.5 transition-colors ${
            isBusy
              ? "cursor-wait border-accent/50 bg-surface opacity-80"
              : isDragging
                ? "border-accent bg-mark/15"
                : "border-border-strong/70 bg-surface hover:border-accent/70"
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

          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors ${
              isDragging || isBusy
                ? "border-accent bg-accent text-accent-ink"
                : "border-border bg-raised text-muted"
            }`}
          >
            {isBusy ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Upload size={15} aria-hidden="true" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-medium text-primary">
              {compactHeadline}
            </p>
            <p className="font-mono text-[10.5px] text-muted">
              .csv or .json · up to {formatBytes(maxBytes)} · validated before
              parsing
            </p>
          </div>

          {isBusy ? (
            <button
              type="button"
              onClick={handleCancel}
              className={btnSecondary}
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={btnSecondary}
            >
              Choose file
            </button>
          )}
        </div>

        {phase === "error" && error ? <ParseErrorAlert error={error} /> : null}
      </div>
    );
  }

  return (
    <div className="space-y-3" aria-busy={isBusy}>
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative isolate overflow-hidden rounded-2xl border-2 border-dashed bg-surface transition-colors ${
          isBusy
            ? "cursor-wait border-accent/45"
            : isDragging
              ? "border-accent bg-mark/10"
              : "border-border-strong/70 hover:border-accent/70"
        }`}
      >
        <div
          aria-hidden="true"
          className="paper-grid pointer-events-none absolute inset-0"
          style={{
            maskImage:
              "radial-gradient(85% 130% at 50% 0%, rgba(0,0,0,0.8), transparent 78%)",
            WebkitMaskImage:
              "radial-gradient(85% 130% at 50% 0%, rgba(0,0,0,0.8), transparent 78%)",
          }}
        />

        <input
          ref={inputRef}
          type="file"
          accept=".json,.csv"
          disabled={isBusy}
          onChange={handleInputChange}
          aria-label="Choose JSON or CSV file"
          className="sr-only"
        />

        <div className="relative flex flex-col items-center justify-center px-6 py-12 text-center sm:py-16">
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-xl border transition-colors ${
              isDragging || isBusy
                ? "border-accent bg-accent text-accent-ink"
                : "border-border bg-raised text-primary"
            }`}
          >
            {isBusy ? (
              <Loader2 size={20} className="animate-spin" aria-hidden="true" />
            ) : (
              <Upload size={20} aria-hidden="true" />
            )}
          </span>

          <p className="eyebrow mt-5">
            {isDragging
              ? "Drop to import"
              : isBusy
                ? "Working"
                : "Import / drop zone"}
          </p>

          <p className="mt-2 max-w-md text-balance text-[20px] font-semibold leading-tight tracking-[-0.02em] text-primary sm:text-[23px]">
            {dropzoneHeadline}
          </p>

          <p className="mt-2 font-mono text-[11px] text-muted">
            .csv or .json · up to {formatBytes(maxBytes)} · parsed in this tab
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => inputRef.current?.click()}
              className={btnPrimary}
            >
              {isBusy ? (
                <Loader2
                  size={15}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <FolderOpen size={15} aria-hidden="true" />
              )}
              {phase === "reading"
                ? "Reading file…"
                : phase === "parsing"
                  ? "Parsing…"
                  : "Choose file"}
            </button>
            {isBusy && (
              <button
                type="button"
                onClick={handleCancel}
                className={btnSecondary}
              >
                Cancel
              </button>
            )}
          </div>

          <p className="mt-4 text-[11.5px] text-muted">
            Or paste rows instead — no file needed.
          </p>
        </div>

        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-3 font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint"
        >
          Input
        </span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3 font-mono text-[9.5px] uppercase tracking-[0.16em] text-faint"
        >
          Local only
        </span>
      </div>

      {phase === "success" && lastDataset && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs text-success"
        >
          <CheckCircle2
            size={15}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <div className="min-w-0">
            <p className="font-semibold">
              Loaded <span className="font-mono">{lastDataset.sourceName}</span>{" "}
              — {lastDataset.rowCount.toLocaleString()} rows,{" "}
              {lastDataset.columns.length} columns
            </p>
            {lastDataset.warnings.length > 0 && (
              <p className="mt-0.5 opacity-90">
                {lastDataset.warnings.length} parser warning
                {lastDataset.warnings.length === 1 ? "" : "s"} recorded.
              </p>
            )}
          </div>
        </div>
      )}

      {phase === "error" && error ? <ParseErrorAlert error={error} /> : null}
    </div>
  );
}

export default FileUpload;
