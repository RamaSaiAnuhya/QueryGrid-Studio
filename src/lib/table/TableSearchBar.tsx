import { useEffect, useRef, useState } from "react";
import { getSearchDebounceMs } from "./globalSearch";

export interface TableSearchBarProps {
  /** Committed/debounced search query owned by the parent or DataTable. */
  value: string;
  onChange: (nextQuery: string) => void;
  matchCount: number;
  totalRows: number;
  placeholder?: string;
  /** Optional explicit debounce override in milliseconds. */
  debounceMs?: number;
}

export function TableSearchBar({
  value,
  onChange,
  matchCount,
  totalRows,
  placeholder = "Search visible columns...",
  debounceMs,
}: TableSearchBarProps) {
  const [draft, setDraft] = useState(value);
  const [prevValue, setPrevValue] = useState(value);

  const onChangeRef = useRef(onChange);
  const timerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<string | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Adjust draft during render when parent clears or resets `value` externally.
  if (value !== prevValue) {
    setPrevValue(value);
    setDraft(value);
  }

  useEffect(() => {
    const pending = pendingDraftRef.current;
    if (pending === null) return;
    if (pending === value) {
      pendingDraftRef.current = null;
      return;
    }

    const delay = debounceMs ?? getSearchDebounceMs(totalRows);
    const timeoutId = window.setTimeout(() => {
      timerRef.current = null;
      const next = pendingDraftRef.current;
      pendingDraftRef.current = null;
      if (next !== null) {
        onChangeRef.current(next);
      }
    }, delay);

    timerRef.current = timeoutId;

    return () => {
      window.clearTimeout(timeoutId);
      if (timerRef.current === timeoutId) {
        timerRef.current = null;
      }
    };
  }, [draft, value, debounceMs, totalRows]);

  const handleInputChange = (nextQuery: string) => {
    setDraft(nextQuery);
    pendingDraftRef.current = nextQuery;
  };

  const handleClear = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingDraftRef.current = null;
    setDraft("");
    onChangeRef.current("");
  };

  const hasQuery = draft.trim().length > 0 || value.trim().length > 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/40 px-4 py-2.5 text-xs">
      <div className="relative flex min-w-60 flex-1 items-center">
        <label htmlFor="table-global-search" className="sr-only">
          Search table rows
        </label>
        <input
          id="table-global-search"
          type="search"
          value={draft}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-border bg-surface py-1.5 pl-3 pr-16 text-xs text-primary placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        {hasQuery && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium text-muted transition-colors hover:bg-background hover:text-primary"
          >
            Clear
          </button>
        )}
      </div>

      <div role="status" aria-live="polite" className="font-mono text-muted">
        {hasQuery ? (
          <>
            <strong className="text-primary">{matchCount}</strong> of{" "}
            <strong className="text-primary">{totalRows}</strong> matches
          </>
        ) : (
          <>
            <strong className="text-primary">{totalRows}</strong> rows
          </>
        )}
      </div>
    </div>
  );
}

export default TableSearchBar;
