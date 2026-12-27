import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, X } from "lucide-react";
import type { DatasetRow } from "../../lib/parsers/types";
import { copyTextToClipboard } from "../../components/utils/clipboard";
import { useToast } from "../../context/useToast";
import { JsonValueTree, type CopyFeedbackState } from "./JsonValueTree";
import { btnSecondary, focusRing } from "../ui/styles";

export interface InspectedRowRecord {
  rowId: string;
  sourceIndex?: number;
  row: DatasetRow;
}

export interface RowInspectorDrawerProps {
  /** Currently selected row record; drawer renders when non-null. */
  record: InspectedRowRecord | null;
  /** Called when the user closes the drawer (button, Escape, or backdrop). */
  onClose: () => void;
  /** Optional custom inspector body; defaults to recursive JsonValueTree. */
  children?: ReactNode;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function RowInspectorDrawer({
  record,
  onClose,
  children,
}: RowInspectorDrawerProps) {
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const onCloseRef = useRef(onClose);
  const { showToast } = useToast();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedbackState | null>(
    null,
  );

  const activeRecord = record;
  const isOpen = record !== null;

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const invoker =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    previousFocusRef.current = invoker;

    const focusTimer = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusables = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !drawerRef.current.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !drawerRef.current.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;

      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected) {
        window.requestAnimationFrame(() => {
          target.focus();
        });
      }
    };
  }, [isOpen]);

  if (!activeRecord) {
    return null;
  }

  const showFeedback = (next: CopyFeedbackState) => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    setCopyFeedback(next);
    showToast({
      tone: next.status === "copied" ? "success" : "error",
      title:
        next.status === "copied"
          ? "Copied to clipboard"
          : "Clipboard copy failed",
      description: next.message,
      durationMs: next.status === "copied" ? 2200 : 4500,
    });
    resetTimerRef.current = window.setTimeout(() => {
      setCopyFeedback(null);
      resetTimerRef.current = null;
    }, 1800);
  };

  const handleCopyFullRow = async () => {
    if (!activeRecord) return;
    let formatted: string;
    try {
      formatted = JSON.stringify(activeRecord.row, null, 2);
    } catch (err) {
      showFeedback({
        targetKey: `row:${activeRecord.rowId}`,
        kind: "row",
        status: "error",
        message:
          err instanceof Error
            ? `Could not serialize row JSON: ${err.message}`
            : "Could not serialize row JSON",
      });
      return;
    }
    const result = await copyTextToClipboard(formatted);
    showFeedback({
      targetKey: `row:${activeRecord.rowId}`,
      kind: "row",
      status: result.ok ? "copied" : "error",
      message: result.ok
        ? "Complete row JSON copied"
        : (result.error ?? "Failed to copy row JSON"),
    });
  };

  const rowFeedbackActive =
    copyFeedback?.kind === "row" &&
    copyFeedback.targetKey === `row:${activeRecord.rowId}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="animate-fade-in fixed inset-0 bg-black/45 backdrop-blur-[2px]"
      />

      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="row-inspector-title"
        className="animate-drawer-in relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <p className="eyebrow">Row inspector</p>
            <h2
              id="row-inspector-title"
              className="mt-1 truncate text-[17px] font-semibold tracking-[-0.02em] text-primary"
            >
              Row{" "}
              <span className="font-mono font-medium text-accent">
                {activeRecord.sourceIndex !== undefined
                  ? activeRecord.sourceIndex + 1
                  : `#${activeRecord.rowId}`}
              </span>
            </h2>
            <p className="mt-0.5 truncate font-mono text-[10.5px] text-muted">
              {activeRecord.sourceIndex !== undefined
                ? `source index ${activeRecord.sourceIndex} · id ${activeRecord.rowId}`
                : `id ${activeRecord.rowId}`}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyFullRow()}
              aria-label={`Copy complete JSON for row ${activeRecord.rowId}`}
              className={`${btnSecondary} h-8 text-xs`}
            >
              {rowFeedbackActive ? (
                copyFeedback.status === "copied" ? (
                  <>
                    <Check size={13} aria-hidden="true" />
                    Copied JSON
                  </>
                ) : (
                  "Copy failed"
                )
              ) : (
                <>
                  <Copy size={13} aria-hidden="true" />
                  Copy JSON
                </>
              )}
            </button>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label={`Close row inspector for row ${activeRecord.rowId}`}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-primary transition-colors hover:border-border-strong hover:bg-raised ${focusRing}`}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </header>

        {copyFeedback?.message && (
          <div
            role="status"
            aria-live="polite"
            className={`mx-4 mt-3 rounded-md border px-3 py-1.5 text-xs sm:mx-5 ${
              copyFeedback.status === "copied"
                ? "border-success/35 bg-success/10 text-success"
                : "border-danger/35 bg-danger/10 text-danger"
            }`}
          >
            {copyFeedback.message}
          </div>
        )}

        <div className="scroll-slim flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {children ?? (
            <JsonValueTree
              key={`${activeRecord.rowId}-${activeRecord.sourceIndex ?? ""}`}
              value={activeRecord.row}
              defaultExpandDepth={2}
              onCopyFeedback={showFeedback}
              activeFeedback={copyFeedback}
            />
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-raised/40 px-4 py-2.5 font-mono text-[10px] text-muted sm:px-5">
          <span>Esc closes · Tab stays inside the inspector</span>
          <span>
            {Object.keys(activeRecord.row).length} fields · {activeRecord.rowId}
          </span>
        </footer>
      </aside>
    </div>
  );
}

export default RowInspectorDrawer;
