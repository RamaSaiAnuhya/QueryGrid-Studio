import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ToastContext,
  type ShowToastOptions,
  type ToastItem,
  type ToastTone,
} from "./toastContextInstance";
import { ToastViewport } from "../components/common/ToastViewport";

const MAX_TOASTS = 4;

const DEFAULT_DURATION_BY_TONE: Record<ToastTone, number> = {
  success: 3400,
  info: 3600,
  warning: 5200,
  error: 6000,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastsRef = useRef<ToastItem[]>([]);
  const seqRef = useRef(0);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    const next = toastsRef.current.filter((item) => item.id !== id);
    toastsRef.current = next;
    setToasts(next);
  }, []);

  const clearToasts = useCallback(() => {
    for (const timer of timersRef.current.values()) {
      window.clearTimeout(timer);
    }
    timersRef.current.clear();
    toastsRef.current = [];
    setToasts([]);
  }, []);

  const showToast = useCallback(
    ({ tone = "info", title, description, durationMs }: ShowToastOptions) => {
      seqRef.current += 1;
      const id = `toast_${seqRef.current}_${Date.now()}`;
      const effectiveDuration = durationMs ?? DEFAULT_DURATION_BY_TONE[tone];

      const nextToast: ToastItem = {
        id,
        tone,
        title,
        description,
        durationMs: effectiveDuration,
      };

      // Perform eviction and timer cleanup outside setToasts so the state update is pure.
      const merged = [...toastsRef.current, nextToast];
      let next = merged;
      if (merged.length > MAX_TOASTS) {
        const overflowCount = merged.length - MAX_TOASTS;
        const evicted = merged.slice(0, overflowCount);
        for (const old of evicted) {
          const oldTimer = timersRef.current.get(old.id);
          if (oldTimer !== undefined) {
            window.clearTimeout(oldTimer);
            timersRef.current.delete(old.id);
          }
        }
        next = merged.slice(overflowCount);
      }

      toastsRef.current = next;
      setToasts(next);

      if (effectiveDuration > 0) {
        const timerId = window.setTimeout(() => {
          timersRef.current.delete(id);
          const remaining = toastsRef.current.filter((item) => item.id !== id);
          toastsRef.current = remaining;
          setToasts(remaining);
        }, effectiveDuration);
        timersRef.current.set(id, timerId);
      }

      return id;
    },
    [],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider
      value={{ toasts, showToast, dismissToast, clearToasts }}
    >
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}
