import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Copy } from "lucide-react";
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
      toneClass: "text-success",
      kind: "string",
    };
  }
  if (typeof value === "number" || typeof value === "bigint") {
    return {
      text: String(value),
      toneClass: "text-accent",
      kind: typeof value,
    };
  }
  if (typeof value === "boolean") {
    return {
      text: String(value),
      toneClass: "text-warning",
      kind: "boolean",
    };
  }
  if (value === undefined) {
    return {
      text: "undefined",
      toneClass: "text-faint italic",
      kind: "undefined",
    };
  }
  return {
    text: String(value),
    toneClass: "text-muted",
    kind: typeof value,
  };
}

const copyButtonClass =
  "inline-flex h-5 items-center gap-1 rounded border border-border bg-surface px-1.5 font-sans text-[10px] font-medium text-muted transition-colors hover:border-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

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
          isIndex ? "text-faint" : "font-medium text-primary"
        }`}
      >
        {label}
        {!isIndex && <span className="text-faint">:</span>}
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
      <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void triggerCopy("value", serializeValueForCopy(value));
          }}
          className={copyButtonClass}
          title={`Copy value for ${nodePath}`}
          aria-label={`Copy value for ${nodePath}`}
        >
          {valueState ? (
            valueState.status === "copied" ? (
              <>
                <Check size={10} aria-hidden="true" />
                Copied
              </>
            ) : (
              "Failed"
            )
          ) : (
            <>
              <Copy size={10} aria-hidden="true" />
              Value
            </>
          )}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void triggerCopy("path", nodePath);
          }}
          className={copyButtonClass}
          title={`Copy path ${nodePath}`}
          aria-label={`Copy path ${nodePath}`}
        >
          {pathState ? (
            pathState.status === "copied" ? (
              <>
                <Check size={10} aria-hidden="true" />
                Copied
              </>
            ) : (
              "Failed"
            )
          ) : (
            <>
              <Copy size={10} aria-hidden="true" />
              Path
            </>
          )}
        </button>
      </span>
    );
  };

  if (value === null) {
    return (
      <div className="group flex items-center gap-2 rounded px-1 py-0.5 font-mono text-xs hover:bg-raised/60">
        {renderLabel()}
        <span className="rounded border border-border bg-raised px-1.5 py-0.5 text-[10.5px] text-faint">
          null
        </span>
        {renderCopyActions()}
      </div>
    );
  }

  if (!isContainer) {
    const primitive = formatPrimitive(value);
    return (
      <div className="group flex flex-wrap items-baseline gap-1.5 rounded px-1 py-0.5 font-mono text-xs hover:bg-raised/60">
        {renderLabel()}
        <span className={`break-all ${primitive.toneClass}`}>
          {primitive.text}
        </span>
        <span className="font-sans text-[10px] text-faint">
          {primitive.kind}
        </span>
        {renderCopyActions()}
      </div>
    );
  }

  const objectRef = value as object;
  if (ancestors?.has(objectRef)) {
    return (
      <div className="group flex items-center gap-1.5 rounded px-1 py-0.5 font-mono text-xs text-warning">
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
      <div className="group flex items-center gap-2 rounded px-1 py-0.5 font-mono text-xs">
        {renderLabel()}
        <span className="rounded border border-border bg-raised px-1.5 py-0.5 text-[10.5px] text-muted">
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
      <div className="group flex items-center gap-1.5 rounded px-1 py-0.5 hover:bg-raised/60">
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex min-w-0 items-center gap-1.5 rounded text-left font-mono text-xs text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span
            aria-hidden="true"
            className="inline-flex w-3 shrink-0 items-center justify-center text-muted"
          >
            {isExpanded ? (
              <ChevronDown size={11} />
            ) : (
              <ChevronRight size={11} />
            )}
          </span>
          {renderLabel()}
          <span className="rounded border border-border bg-raised px-1.5 py-0.5 text-[10px] text-muted">
            {summary}
          </span>
        </button>

        {!isExpanded && entries.length === 0 && (
          <span className="font-mono text-[11px] text-faint">
            {isArray ? "[]" : "{}"}
          </span>
        )}

        {renderCopyActions()}
      </div>

      {isExpanded && entries.length > 0 && (
        <div className="ml-2 mt-0.5 space-y-0.5 border-l border-border pl-3">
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
