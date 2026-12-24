import type { InferredColumnType } from "../../lib/data/inferType";

const TONE_CLASSES: Record<InferredColumnType, string> = {
  string: "text-muted",
  number: "text-accent",
  boolean: "text-success",
  date: "text-warning",
  null: "text-faint",
  mixed: "text-danger",
};

const DOT_CLASSES: Record<InferredColumnType, string> = {
  string: "bg-muted",
  number: "bg-accent",
  boolean: "bg-success",
  date: "bg-warning",
  null: "bg-faint",
  mixed: "bg-danger",
};

export interface TypeTagProps {
  type: InferredColumnType;
  className?: string;
}

export function TypeTag({ type, className = "" }: TypeTagProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-[0.09em] ${TONE_CLASSES[type]} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-[1px] ${DOT_CLASSES[type]}`}
      />
      {type}
    </span>
  );
}

export default TypeTag;
