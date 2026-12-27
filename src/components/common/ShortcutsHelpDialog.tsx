import { useEffect, useRef } from "react";
import { Keyboard, X } from "lucide-react";
import { KEYBOARD_SHORTCUTS } from "../../lib/shortcuts/shortcuts";
import { btnSecondary, focusRing } from "../ui/styles";

export interface ShortcutsHelpDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const GROUPS: Array<"Navigation" | "Dialogs" | "Table"> = [
  "Navigation",
  "Dialogs",
  "Table",
];

export function ShortcutsHelpDialog({
  isOpen,
  onClose,
}: ShortcutsHelpDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timer = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          "a[href],button:not([disabled]),[tabindex]:not([tabindex='-1'])",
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

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(timer);
      window.removeEventListener("keydown", handleKeyDown, true);
      document.body.style.overflow = previousOverflow;

      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected) {
        window.requestAnimationFrame(() => target.focus());
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="animate-fade-in fixed inset-0 bg-black/50 backdrop-blur-[2px]"
      />

      <div
        ref={dialogRef}
        className="animate-dialog-in relative z-10 flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border bg-surface text-primary shadow-2xl sm:rounded-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <p className="eyebrow">Reference / Keyboard</p>
            <h2
              id="shortcuts-dialog-title"
              className="mt-1 flex items-center gap-2 text-[18px] font-semibold tracking-[-0.02em] text-primary"
            >
              <Keyboard size={17} aria-hidden="true" className="text-accent" />
              Keyboard shortcuts
            </h2>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts help"
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-primary ${focusRing}`}
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="scroll-slim flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {GROUPS.map((group) => {
            const entries = KEYBOARD_SHORTCUTS.filter((s) => s.group === group);
            return (
              <section key={group} aria-label={`${group} shortcuts`}>
                <p className="eyebrow mb-2.5">{group}</p>
                <ul className="divide-y divide-border rounded-lg border border-border bg-raised/40">
                  {entries.map((entry) => (
                    <li
                      key={entry.label}
                      className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-[12.5px]"
                    >
                      <span className="text-primary">{entry.label}</span>
                      <span className="flex shrink-0 items-center gap-1">
                        {entry.keys.map((key, idx) => (
                          <span key={key} className="flex items-center gap-1">
                            {idx > 0 && (
                              <span
                                aria-hidden="true"
                                className="font-mono text-[10px] text-faint"
                              >
                                +
                              </span>
                            )}
                            <kbd className="rounded border border-border-strong/70 bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary shadow-[0_1px_0_0_var(--border-subtle)]">
                              {key}
                            </kbd>
                          </span>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          <p className="text-[11.5px] leading-relaxed text-muted">
            Single-key shortcuts (
            <span className="font-mono text-primary">/</span> and{" "}
            <span className="font-mono text-primary">?</span>) are disabled
            while typing in inputs, textareas, or select menus.
          </p>
        </div>

        <div className="flex justify-end border-t border-border bg-raised/60 px-5 py-3 sm:px-6">
          <button type="button" onClick={onClose} className={btnSecondary}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default ShortcutsHelpDialog;
