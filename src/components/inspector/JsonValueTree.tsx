import { useState } from "react";
import { copyTextToClipboard } from "../../components/utils/clipboard";

export type CopyTargetKind = "value" | "path" | "row";

export interface CopyFeedbackState {
  targetKey: string;
  kind: CopyTargetKind;
  status: "copied" | "error";
  message?: string;
}

export interface JsonValueTreeProps {
  /** Value to render recursively. */
  value: unknown;
  /** Optional label (object key or formatted array index) for the root node. */
  label?: string;
  /** Path segments from the root row (e.g. ["order", "items", 0, "sku"]). */
  pathSegments?: ReadonlyArray<string | number>;
  /** Current recursion depth (0 at root). */
  depth?: number;
  /** Initial expansion depth; nodes with `depth < defaultExpandDepth` start open. */
  defaultExpandDepth?: number;
  /** Optional hard cap on rendered depth; deeper nodes show a summary pill. */
  maxDepth?: number;
  /** Ancestor object references used to detect circular graphs safely. */
  ancestors?: ReadonlySet<object>;
  /** Shared callback for copy feedback. */
  onCopyFeedback?: (feedback: CopyFeedbackState) => void;
  /** Currently active copy feedback state. */
  activeFeedback?: CopyFeedbackState | null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatPath(segments: ReadonlyArray<string | number>): string {
  return segments
    .map((seg, idx) => {
      if (typeof seg === "number") return `[${seg}]`;
      const needsBrackets = !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(seg);
      if (needsBrackets) return `[${JSON.stringify(seg)}]`;
      return idx === 0 ? seg : `.${seg}`;
    })
    .join("");
}

function serializeValueForCopy(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === undefined) return "undefined";
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
}

function formatPrimitive(value: unknown): {
  text: string;
  toneClass: string;
  kind: string;
} {
  if (typeof value === "string") {
    return {
      text: JSON.stringify(value),
      toneClass: "text-emerald-700 dark:text-emerald-300",
      kind: "string",
    };
  }
  if (typeof value === "number" || typeof value === "bigint") {
    return {
      text: String(value),
      toneClass: "text-sky-700 dark:text-sky-300",
      kind: typeof value,
    };
  }
  if (typeof value === "boolean") {
    return {
      text: String(value),
      toneClass: "text-amber-700 dark:text-amber-300",
      kind: "boolean",
    };
  }
  if (value === undefined) {
    return {
      text: "undefined",
      toneClass: "text-muted italic",
      kind: "undefined",
    };
  }
  return {
    text: String(value),
    toneClass: "text-purple-700 dark:text-purple-300",
    kind: typeof value,
  };
}

export function JsonValueTree({
  value,
  label,
  pathSegments = [],
  depth = 0,
  defaultExpandDepth = 2,
  maxDepth = 16,
  ancestors,
  onCopyFeedback,
  activeFeedback,
}: JsonValueTreeProps) {
  const isContainer = Array.isArray(value) || isPlainObject(value);
  const [isExpanded, setIsExpanded] = useState<boolean>(
    depth < defaultExpandDepth,
  );

  const nodePath = formatPath(pathSegments);
  const valueCopyKey = `value:${nodePath || "root"}`;
  const pathCopyKey = `path:${nodePath || "root"}`;

  const triggerCopy = async (kind: CopyTargetKind, text: string) => {
    const targetKey = `${kind}:${nodePath || "root"}`;
    const result = await copyTextToClipboard(text);
    onCopyFeedback?.({
      targetKey,
      kind,
      status: result.ok ? "copied" : "error",
      message: result.ok
        ? kind === "path"
          ? `Path copied: ${nodePath}`
          : `Value copied (${nodePath || "root"})`
        : (result.error ?? "Copy failed"),
    });
  };

  const renderLabel = () => {
    if (label === undefined) return null;
    const isIndex = label.startsWith("[") && label.endsWith("]");
    return (
      <span
        className={`mr-1.5 font-mono text-xs ${
          isIndex ? "text-muted" : "font-medium text-primary"
        }`}
      >
        {label}
        {!isIndex && <span className="text-muted">:</span>}
      </span>
    );
  };

  const renderCopyActions = () => {
    if (!nodePath) return null;

    const valueState =
      activeFeedback?.targetKey === valueCopyKey ? activeFeedback : null;
    const pathState =
      activeFeedback?.targetKey === pathCopyKey ? activeFeedback : null;

    return (
      <span className="ml-auto inline-flex shrink-0 items-center gap-1 opacity-80 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void triggerCopy("value", serializeValueForCopy(value));
          }}
          className="rounded border border-border bg-background px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted transition-colors hover:border-accent hover:text-primary"
          title={`Copy value for ${nodePath}`}
        >
          {valueState
            ? valueState.status === "copied"
              ? "Copied val"
              : "Failed"
            : "Copy val"}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void triggerCopy("path", nodePath);
          }}
          className="rounded border border-border bg-background px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted transition-colors hover:border-accent hover:text-primary"
          title={`Copy path ${nodePath}`}
        >
          {pathState
            ? pathState.status === "copied"
              ? "Copied path"
              : "Failed"
            : "Copy path"}
        </button>
      </span>
    );
  };

  if (value === null) {
    return (
      <div className="group flex items-center gap-2 py-0.5 font-mono text-xs">
        {renderLabel()}
        <span className="rounded bg-zinc-500/15 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
          null
        </span>
        {renderCopyActions()}
      </div>
    );
  }

  if (!isContainer) {
    const primitive = formatPrimitive(value);
    return (
      <div className="group flex flex-wrap items-baseline gap-1.5 py-0.5 font-mono text-xs">
        {renderLabel()}
        <span className={`break-all ${primitive.toneClass}`}>
          {primitive.text}
        </span>
        <span className="text-[10px] text-muted/80">{primitive.kind}</span>
        {renderCopyActions()}
      </div>
    );
  }

  const objectRef = value as object;
  if (ancestors?.has(objectRef)) {
    return (
      <div className="group flex items-center gap-1.5 py-0.5 font-mono text-xs text-amber-700 dark:text-amber-300">
        {renderLabel()}
        <span>[Circular reference]</span>
        {renderCopyActions()}
      </div>
    );
  }

  const isArray = Array.isArray(value);
  const entries: Array<[string, unknown, string | number]> = isArray
    ? value.map((item, idx) => [`[${idx}]`, item, idx])
    : Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        v,
        k,
      ]);

  const summary = isArray
    ? `Array(${entries.length})`
    : `Object{${entries.length}}`;

  if (depth >= maxDepth) {
    return (
      <div className="group flex items-center gap-2 py-0.5 font-mono text-xs">
        {renderLabel()}
        <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[11px] text-muted">
          {summary} · max depth reached
        </span>
        {renderCopyActions()}
      </div>
    );
  }

  const nextAncestors = new Set(ancestors);
  nextAncestors.add(objectRef);

  return (
    <div className="py-0.5">
      <div className="group flex items-center gap-1.5">
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex min-w-0 items-center gap-1.5 rounded px-1 py-0.5 text-left font-mono text-xs text-primary transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span
            aria-hidden="true"
            className="inline-block w-3 text-center text-[10px] text-muted"
          >
            {isExpanded ? "▾" : "▸"}
          </span>
          {renderLabel()}
          <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted">
            {summary}
          </span>
        </button>

        {!isExpanded && entries.length === 0 && (
          <span className="font-mono text-[11px] text-muted">
            {isArray ? "[]" : "{}"}
          </span>
        )}

        {renderCopyActions()}
      </div>

      {isExpanded && entries.length > 0 && (
        <div className="ml-2.5 mt-1 space-y-0.5 border-l border-border pl-3">
          {entries.map(([entryLabel, entryValue, segment]) => (
            <JsonValueTree
              key={`${depth}-${entryLabel}`}
              label={entryLabel}
              value={entryValue}
              pathSegments={[...pathSegments, segment]}
              depth={depth + 1}
              defaultExpandDepth={defaultExpandDepth}
              maxDepth={maxDepth}
              ancestors={nextAncestors}
              onCopyFeedback={onCopyFeedback}
              activeFeedback={activeFeedback}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default JsonValueTree;
