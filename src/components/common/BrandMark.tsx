export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`relative inline-grid h-8 w-8 shrink-0 grid-cols-3 grid-rows-3 overflow-hidden rounded-[7px] bg-primary ${className}`}
    >
      <span className="absolute inset-x-0 top-1/3 h-px bg-background/45" />
      <span className="absolute inset-x-0 top-2/3 h-px bg-background/45" />
      <span className="absolute inset-y-0 left-1/3 w-px bg-background/45" />
      <span className="absolute inset-y-0 left-2/3 w-px bg-background/45" />
      <span className="col-start-2 col-end-4 row-start-3 row-end-4 m-px rounded-xs bg-mark" />
    </span>
  );
}

export default BrandMark;
