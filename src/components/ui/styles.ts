export const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export const btnPrimary = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-medium text-accent-ink transition-[background-color,opacity,transform] hover:opacity-90 active:translate-y-px disabled:pointer-events-none disabled:opacity-45 ${focusRing}`;

export const btnSecondary = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-[13px] font-medium text-primary transition-colors hover:border-border-strong hover:bg-raised disabled:pointer-events-none disabled:opacity-45 ${focusRing}`;

export const btnGhost = `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-muted transition-colors hover:bg-raised hover:text-primary disabled:pointer-events-none disabled:opacity-40 ${focusRing}`;

export const btnSm =
  "inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] font-medium text-primary transition-colors hover:border-border-strong hover:bg-raised disabled:pointer-events-none disabled:opacity-45";

export const btnXs =
  "inline-flex h-6 shrink-0 items-center justify-center gap-1 rounded border border-border bg-surface px-1.5 font-mono text-[10.5px] font-medium text-muted transition-colors hover:border-border-strong hover:text-primary disabled:pointer-events-none disabled:opacity-45";

export const iconBtn = `inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-raised hover:text-primary disabled:pointer-events-none disabled:opacity-40 ${focusRing}`;

export const inputBase =
  "h-8 rounded-md border border-border bg-surface px-2.5 text-[12.5px] text-primary placeholder:text-muted/70 transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-50";

export const selectBase =
  "h-8 rounded-md border border-border bg-surface px-2 pr-7 text-[12.5px] text-primary transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-50";

export const chip =
  "inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[10.5px] leading-4 text-muted";

export const panel = "rounded-xl border border-border bg-surface";
