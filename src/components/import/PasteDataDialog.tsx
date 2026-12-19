import { useEffect, useRef, useState } from "react";
import { parseCsv } from "../../lib/parsers/csvParser";
import { parseJson } from "../../lib/parsers/jsonParser";
import type {
  ImportPhase,
  ParseError,
  ParsedDataset,
  SupportedFormat,
} from "../../lib/parsers/types";

export type PasteFormat = Extract<SupportedFormat, "json" | "csv">;

export interface PasteDataDialogProps {
  /** Controls visibility when rendered as a modal dialog. */
  isOpen: boolean;
  /** Called when the user dismisses the dialog. */
  onClose: () => void;
  /** Called with the normalized dataset when parsing succeeds. */
  onDatasetParsed: (dataset: ParsedDataset) => void;
  /** Optional callback for structured parse errors. */
  onParseError?: (error: ParseError) => void;
  /** Optional callback when the dialog's import phase changes. */
  onPhaseChange?: (phase: ImportPhase) => void;
  /** Optional delimiter override forwarded to parseCsv. */
  defaultDelimiter?: "," | "\t" | ";";
  /** Optional custom source label for pasted datasets. */
  sourceName?: string;
}

const SAMPLE_SNIPPETS: Record<PasteFormat, string> = {
  csv: [
    "id,product,region,revenue",
    '101,"Widget Pro",North,4200',
    '102,"Grid Lite",West,3150',
    '103,"Data Hub",South,6890',
  ].join("\n"),
  json: JSON.stringify(
    [
      { id: 101, product: "Widget Pro", region: "North", revenue: 4200 },
      { id: 102, product: "Grid Lite", region: "West", revenue: 3150 },
      { id: 103, product: "Data Hub", region: "South", revenue: 6890 },
    ],
    null,
    2,
  ),
};

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

export function PasteDataDialog({
  isOpen,
  onClose,
  onDatasetParsed,
  onParseError,
  onPhaseChange,
  defaultDelimiter = ",",
  sourceName = "pasted-data",
}: PasteDataDialogProps) {
  const [format, setFormat] = useState<PasteFormat>("csv");
  const [rawText, setRawText] = useState("");
  const [phase, setPhase] = useState<ImportPhase>("idle");
  const [error, setError] = useState<ParseError | null>(null);
  const [lastDataset, setLastDataset] = useState<ParsedDataset | null>(null);

  const inFlightRef = useRef(false);
  const isMountedRef = useRef(true);
  const isParsing = phase === "parsing";

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const transitionPhase = (next: ImportPhase) => {
    if (!isMountedRef.current) return;
    setPhase(next);
    onPhaseChange?.(next);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !inFlightRef.current) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (isParsing || inFlightRef.current) return;
    transitionPhase("idle");
    setError(null);
    onClose();
  };

  const handleFormatChange = (nextFormat: PasteFormat) => {
    if (isParsing) return;
    setFormat(nextFormat);
    setError(null);
    transitionPhase("idle");
  };

  const handleInsertSample = () => {
    if (isParsing) return;
    setRawText(SAMPLE_SNIPPETS[format]);
    setError(null);
    transitionPhase("idle");
  };

  const handleClear = () => {
    if (isParsing) return;
    setRawText("");
    setError(null);
    setLastDataset(null);
    transitionPhase("idle");
  };

  const handleParse = async () => {
    if (isParsing || inFlightRef.current) return;
    inFlightRef.current = true;

    if (isMountedRef.current) {
      setError(null);
    }
    transitionPhase("parsing");
    await nextFrame();

    if (!isMountedRef.current) {
      inFlightRef.current = false;
      return;
    }

    const effectiveName = `${sourceName}.${format}`;
    const result =
      format === "json"
        ? parseJson(rawText, { sourceName: effectiveName })
        : parseCsv(rawText, {
            sourceName: effectiveName,
            format: "csv",
            delimiter: defaultDelimiter,
          });

    if (!result.success) {
      inFlightRef.current = false;
      if (!isMountedRef.current) return;
      setError(result.error);
      transitionPhase("error");
      onParseError?.(result.error);
      return;
    }

    inFlightRef.current = false;
    if (!isMountedRef.current) return;
    setError(null);
    setLastDataset(result.data);
    transitionPhase("success");

    onDatasetParsed(result.data);
    setRawText("");
    onClose();
  };

  const focusClasses =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-data-dialog-title"
      aria-busy={isParsing}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={handleClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
      />

      {/* Dialog panel */}
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-surface text-primary shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2
                id="paste-data-dialog-title"
                className="text-lg font-semibold text-primary"
              >
                Paste Raw Data
              </h2>
              <span className="inline-flex items-center rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                Status: {phase}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-muted">
              Paste CSV rows or a JSON array/object. Uses the same parser as
              file upload.
            </p>
          </div>

          <button
            type="button"
            disabled={isParsing}
            onClick={handleClose}
            aria-label="Close paste data dialog"
            className={`rounded-md p-1.5 text-muted transition-colors hover:bg-background hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 ${focusClasses}`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Format Selector + Sample Snippet */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="paste-dialog-format"
                className="text-sm font-medium text-primary"
              >
                Format
              </label>
              <select
                id="paste-dialog-format"
                disabled={isParsing}
                value={format}
                onChange={(e) =>
                  handleFormatChange(e.target.value as PasteFormat)
                }
                className={`rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-primary disabled:cursor-not-allowed disabled:opacity-50 ${focusClasses}`}
              >
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </select>
            </div>

            <button
              type="button"
              disabled={isParsing}
              onClick={handleInsertSample}
              className={`rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 ${focusClasses}`}
            >
              Insert {format.toUpperCase()} Sample
            </button>
          </div>

          {/* Large Textarea */}
          <div>
            <label htmlFor="paste-dialog-textarea" className="sr-only">
              Raw {format.toUpperCase()} input
            </label>
            <textarea
              id="paste-dialog-textarea"
              disabled={isParsing}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (error) setError(null);
                if (phase === "error" || phase === "success") {
                  transitionPhase("idle");
                }
              }}
              rows={12}
              spellCheck={false}
              placeholder={SAMPLE_SNIPPETS[format]}
              className={`w-full rounded-lg border border-border bg-background p-3.5 font-mono text-sm leading-relaxed text-primary placeholder:text-muted/60 disabled:cursor-not-allowed disabled:opacity-60 ${focusClasses}`}
            />
          </div>

          {/* Error Area */}
          {phase === "error" && error && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300"
            >
              <p className="font-semibold">
                Parse failed ({error.code})
                {error.line !== undefined ? ` · line ${error.line}` : ""}
                {error.column !== undefined ? ` · col ${error.column}` : ""}
              </p>
              <p className="mt-0.5">{error.message}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/50 px-6 py-4">
          <button
            type="button"
            onClick={handleClear}
            disabled={isParsing || (!rawText && !error && !lastDataset)}
            className={`rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-background hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 ${focusClasses}`}
          >
            Clear
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isParsing}
              onClick={handleClose}
              className={`rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-background disabled:cursor-not-allowed disabled:opacity-50 ${focusClasses}`}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isParsing || !rawText.trim()}
              onClick={() => void handleParse()}
              className={`rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${focusClasses}`}
            >
              {isParsing ? "Parsing..." : "Parse"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PasteDataDialog;
