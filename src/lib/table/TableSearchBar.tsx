import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { getSearchDebounceMs } from "./globalSearch";
import { focusRing } from "../../components/ui/styles";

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
  placeholder = "Search visible columns…",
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
    if (pendingDraftRef.current !== null && pendingDraftRef.current !== draft) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pendingDraftRef.current = null;
    }
  }, [draft]);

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
    <div className="flex flex-wrap items-center gap-3 border-b border-border px-3 py-2.5 sm:px-4">
      <div className="relative min-w-50 flex-1">
        <label htmlFor="table-global-search" className="sr-only">
          Search table rows
        </label>
        <Search
          size={14}
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint"
        />
        <input
          id="table-global-search"
          type="search"
          value={draft}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder={placeholder}
          className="h-8 w-full rounded-md border border-border bg-raised pl-8 pr-9 font-mono text-[12px] text-primary transition-colors placeholder:font-sans placeholder:text-muted/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
        {hasQuery ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className={`absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted transition-colors hover:bg-sunken hover:text-primary ${focusRing}`}
          >
            <X size={13} aria-hidden="true" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            title="Press / to focus search"
            className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] leading-none text-faint sm:inline-block"
          >
            /
          </kbd>
        )}
      </div>

      <div
        role="status"
        aria-live="polite"
        className="font-mono text-[11px] text-muted"
      >
        {hasQuery ? (
          <>
            <strong className="font-medium text-primary">{matchCount}</strong>{" "}
            of <strong className="font-medium text-primary">{totalRows}</strong>{" "}
            matches
          </>
        ) : (
          <>
            <strong className="font-medium text-primary">{totalRows}</strong>{" "}
            {totalRows === 1 ? "row" : "rows"}
          </>
        )}
      </div>
    </div>
  );
}

export default TableSearchBar;
