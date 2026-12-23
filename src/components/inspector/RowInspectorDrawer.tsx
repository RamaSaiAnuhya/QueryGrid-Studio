import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DatasetRow } from "../../lib/parsers/types";
import { copyTextToClipboard } from "../../components/utils/clipboard";
import { JsonValueTree, type CopyFeedbackState } from "./JsonValueTree";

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
        onClose();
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
  }, [isOpen, onClose]);

  if (!activeRecord) {
    return null;
  }

  const showFeedback = (next: CopyFeedbackState) => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    setCopyFeedback(next);
    resetTimerRef.current = window.setTimeout(() => {
      setCopyFeedback(null);
      resetTimerRef.current = null;
    }, 1800);
  };

  const handleCopyFullRow = async () => {
    if (!activeRecord) return;
    const formatted = JSON.stringify(activeRecord.row, null, 2);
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

  if (!isOpen || !activeRecord) {
    return null;
  }

  const rowFeedbackActive =
    copyFeedback?.kind === "row" &&
    copyFeedback.targetKey === `row:${activeRecord.rowId}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/45 backdrop-blur-[1px] transition-opacity"
      />

      {/* Right-side dialog panel */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="row-inspector-title"
        className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
              Row Inspector
            </p>
            <h2
              id="row-inspector-title"
              className="mt-0.5 truncate text-base font-semibold text-primary"
            >
              Row{" "}
              <span className="font-mono text-accent">
                #{activeRecord.rowId}
              </span>
            </h2>
            {activeRecord.sourceIndex !== undefined && (
              <p className="mt-0.5 text-xs text-muted">
                Source index: {activeRecord.sourceIndex}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyFullRow()}
              aria-label={`Copy complete JSON for row ${activeRecord.rowId}`}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {rowFeedbackActive
                ? copyFeedback.status === "copied"
                  ? "Copied JSON"
                  : "Copy failed"
                : "Copy JSON"}
            </button>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label={`Close row inspector for row ${activeRecord.rowId}`}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Close
            </button>
          </div>
        </header>

        {copyFeedback?.message && (
          <div
            role="status"
            aria-live="polite"
            className={`mx-5 mt-3 rounded-lg border px-3 py-1.5 text-xs ${
              copyFeedback.status === "copied"
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            }`}
          >
            {copyFeedback.message}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">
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
      </aside>
    </div>
  );
}

export default RowInspectorDrawer;
