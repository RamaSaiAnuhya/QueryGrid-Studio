import type { ReactNode } from "react";

export interface StatCardProps {
  label: string;
  value: string | number;
  helperText?: string;
  icon?: ReactNode;
  badge?: string;
}

export function StatCard({
  label,
  value,
  helperText,
  icon,
  badge,
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5 transition-colors hover:border-accent/50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-primary">
            {value}
          </p>
        </div>

        {icon && (
          <div className="shrink-0 rounded-lg bg-accent/10 p-2.5 text-accent">
            {icon}
          </div>
        )}
      </div>

      {(helperText || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {helperText && <span className="text-muted">{helperText}</span>}
          {badge && (
            <span className="shrink-0 rounded-md bg-background px-2 py-0.5 font-medium text-muted">
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default StatCard;
