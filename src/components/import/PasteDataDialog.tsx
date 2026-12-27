import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ClipboardPaste,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { parseWithWorker } from "../../lib/parsers/parseWorkerClient";
import type {
  ImportPhase,
  ParseError,
  ParsedDataset,
  SupportedFormat,
} from "../../lib/parsers/types";
import { isSubmitShortcut } from "../../lib/shortcuts/shortcuts";
import { btnGhost, btnPrimary, btnSecondary, focusRing } from "../ui/styles";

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
  defaultDelimiter,
  sourceName = "pasted-data",
}: PasteDataDialogProps) {
  const [format, setFormat] = useState<PasteFormat>("csv");
  const [rawText, setRawText] = useState("");
  const [phase, setPhase] = useState<ImportPhase>("idle");
  const [error, setError] = useState<ParseError | null>(null);

  const inFlightRef = useRef(false);
  const runIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const onCloseRef = useRef(onClose);
  const isParsing = phase === "parsing";

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      runIdRef.current += 1;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      inFlightRef.current = false;
    };
  }, []);

  const transitionPhase = (next: ImportPhase) => {
    if (!isMountedRef.current) return;
    setPhase(next);
    onPhaseChange?.(next);
  };

  const cancelInFlight = () => {
    runIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    inFlightRef.current = false;
    transitionPhase("idle");
  };

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (inFlightRef.current) {
          runIdRef.current += 1;
          abortControllerRef.current?.abort();
          abortControllerRef.current = null;
          inFlightRef.current = false;
          setPhase("idle");
          onPhaseChange?.("idle");
          return;
        }
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])",
        ),
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !dialogRef.current.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialogRef.current.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 30);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;

      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected) {
        window.requestAnimationFrame(() => target.focus());
      }
    };
  }, [isOpen, onPhaseChange]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (isParsing || inFlightRef.current) {
      cancelInFlight();
      return;
    }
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
    transitionPhase("idle");
  };

  const handleParse = async () => {
    if (isParsing || inFlightRef.current) return;
    const runId = runIdRef.current + 1;
    runIdRef.current = runId;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    inFlightRef.current = true;

    const isStale = () =>
      runIdRef.current !== runId ||
      controller.signal.aborted ||
      !isMountedRef.current;

    if (isMountedRef.current) {
      setError(null);
    }
    transitionPhase("parsing");
    await nextFrame();

    if (isStale()) {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        inFlightRef.current = false;
      }
      return;
    }

    const effectiveName = `${sourceName}.${format}`;
    const outcome = await parseWithWorker(
      {
        format,
        text: rawText,
        sourceName: effectiveName,
        delimiter: defaultDelimiter,
        byteLength: new Blob([rawText]).size,
      },
      { signal: controller.signal },
    );

    if (abortControllerRef.current === controller) {
      abortControllerRef.current = null;
      inFlightRef.current = false;
    }

    if (outcome.cancelled || isStale()) {
      return;
    }

    const { result } = outcome;
    if (!result.success) {
      setError(result.error);
      transitionPhase("error");
      onParseError?.(result.error);
      return;
    }

    setError(null);
    transitionPhase("success");

    onDatasetParsed(result.data);
    setRawText("");
    onClose();
  };

  const lineCount = rawText.length === 0 ? 0 : rawText.split(/\r?\n/).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-data-dialog-title"
      aria-busy={isParsing}
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
    >
      <div
        aria-hidden="true"
        onClick={handleClose}
        className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      <div
        ref={dialogRef}
        className="animate-dialog-in relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface text-primary shadow-2xl sm:rounded-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="eyebrow">Import / paste</p>
            <h2
              id="paste-data-dialog-title"
              className="mt-1 flex items-center gap-2 text-[19px] font-semibold tracking-[-0.02em] text-primary"
            >
              <ClipboardPaste
                size={17}
                aria-hidden="true"
                className="text-accent"
              />
              Paste raw data
            </h2>
            <p className="mt-1 text-[13px] text-muted">
              Paste CSV rows or a JSON array / object. Runs through the same
              parser as file upload.
            </p>
          </div>

          <button
            type="button"
            disabled={isParsing}
            onClick={handleClose}
            aria-label="Close paste data dialog"
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="eyebrow">Format</span>
              <div
                role="group"
                aria-label="Paste format"
                className="inline-flex rounded-lg border border-border bg-raised p-0.5"
              >
                {(["csv", "json"] as PasteFormat[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    disabled={isParsing}
                    aria-pressed={format === option}
                    onClick={() => handleFormatChange(option)}
                    className={`h-7 rounded-md px-3 font-mono text-[11px] font-medium uppercase tracking-wide transition-colors disabled:opacity-50 ${focusRing} ${
                      format === option
                        ? "bg-primary text-background"
                        : "text-muted hover:text-primary"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={isParsing}
              onClick={handleInsertSample}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-accent transition-colors hover:bg-raised disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
            >
              <Sparkles size={13} aria-hidden="true" />
              Insert {format.toUpperCase()} sample
            </button>
          </div>

          <div>
            <label htmlFor="paste-dialog-textarea" className="sr-only">
              Raw {format.toUpperCase()} input
            </label>
            <textarea
              ref={textareaRef}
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
              onKeyDown={(e) => {
                if (isSubmitShortcut(e) && rawText.trim() && !isParsing) {
                  e.preventDefault();
                  void handleParse();
                }
              }}
              rows={12}
              spellCheck={false}
              placeholder={SAMPLE_SNIPPETS[format]}
              className="scroll-slim w-full resize-y rounded-lg border border-border bg-raised p-3.5 font-mono text-[12.5px] leading-relaxed text-primary placeholder:text-muted/50 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <div className="mt-1.5 flex items-center justify-between font-mono text-[10.5px] text-faint">
              <span>{lineCount} lines</span>
              <span>{rawText.length.toLocaleString()} characters</span>
            </div>
          </div>

          {phase === "error" && error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-danger"
            >
              <AlertTriangle
                size={15}
                aria-hidden="true"
                className="mt-0.5 shrink-0"
              />
              <div className="min-w-0">
                <p className="font-semibold">
                  Parse failed
                  <span className="font-mono font-normal"> · {error.code}</span>
                  {error.line !== undefined ? ` · line ${error.line}` : ""}
                  {error.column !== undefined ? ` · col ${error.column}` : ""}
                </p>
                <p className="mt-0.5 opacity-90">{error.message}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-raised/60 px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={handleClear}
            disabled={isParsing || (!rawText && !error)}
            className={btnGhost}
          >
            Clear
          </button>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 pr-1 font-mono text-[10.5px] text-faint sm:inline-flex">
              <kbd className="rounded border border-border bg-surface px-1 py-0.5 text-[10px] text-muted">
                Ctrl / ⌘
              </kbd>
              <span>+</span>
              <kbd className="rounded border border-border bg-surface px-1 py-0.5 text-[10px] text-muted">
                Enter
              </kbd>
            </span>
            <button
              type="button"
              onClick={handleClose}
              className={btnSecondary}
            >
              {isParsing ? "Cancel parse" : "Cancel"}
            </button>
            <button
              type="button"
              disabled={isParsing || !rawText.trim()}
              onClick={() => void handleParse()}
              className={btnPrimary}
            >
              {isParsing && (
                <Loader2
                  size={14}
                  className="animate-spin"
                  aria-hidden="true"
                />
              )}
              {isParsing ? "Parsing…" : "Parse data"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PasteDataDialog;
