import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { ToastItem, ToastTone } from "../../context/toastContextInstance";
import { focusRing } from "../ui/styles";

const TONE_META: Record<
  ToastTone,
  { icon: LucideIcon; border: string; iconClass: string; badge: string }
> = {
  success: {
    icon: CheckCircle2,
    border: "border-success/40",
    iconClass: "text-success",
    badge: "bg-success/12",
  },
  error: {
    icon: XCircle,
    border: "border-danger/45",
    iconClass: "text-danger",
    badge: "bg-danger/12",
  },
  warning: {
    icon: AlertTriangle,
    border: "border-warning/45",
    iconClass: "text-warning",
    badge: "bg-warning/12",
  },
  info: {
    icon: Info,
    border: "border-accent/35",
    iconClass: "text-accent",
    badge: "bg-accent/12",
  },
};

export interface ToastViewportProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastViewport({ toasts, onDismiss }: ToastViewportProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed bottom-4 right-4 z-70 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 sm:bottom-5 sm:right-5"
    >
      {toasts.map((toast) => {
        const meta = TONE_META[toast.tone];
        const Icon = meta.icon;
        const isAssertive = toast.tone === "error";

        return (
          <div
            key={toast.id}
            role={isAssertive ? "alert" : "status"}
            aria-live={isAssertive ? "assertive" : "polite"}
            className={`animate-pop-in pointer-events-auto flex items-start gap-2.5 rounded-xl border ${meta.border} bg-surface px-3.5 py-3 shadow-lg`}
          >
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${meta.badge} ${meta.iconClass}`}
            >
              <Icon size={14} />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-semibold leading-snug text-primary">
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-pretty text-[11.5px] leading-snug text-muted">
                  {toast.description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label={`Dismiss notification: ${toast.title}`}
              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted transition-colors hover:bg-raised hover:text-primary ${focusRing}`}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ToastViewport;
