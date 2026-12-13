import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

export type ToastTone = "success" | "danger" | "warning" | "info";

type Toast = {
  id: number;
  tone: ToastTone;
  message: string;
};

type ToastValue = {
  show: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  danger: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastValue | null>(null);

const TONE_STYLES: Record<ToastTone, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300",
  danger: "border-red-200 bg-danger-50 text-danger-600 dark:border-red-700 dark:bg-red-950/80 dark:text-red-300",
  warning: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/80 dark:text-amber-300",
  info: "border-line bg-white text-ink-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100",
};

const TONE_ICON: Record<ToastTone, string> = {
  success: "✓",
  danger: "!",
  warning: "⚠",
  info: "i",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (message: string, tone: ToastTone = "info") => {
      const id = ++counter.current;
      setToasts((current) => [...current, { id, tone, message }]);
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  const value = useMemo<ToastValue>(
    () => ({
      show,
      success: (message) => show(message, "success"),
      danger: (message) => show(message, "danger"),
      warning: (message) => show(message, "warning"),
      info: (message) => show(message, "info"),
      dismiss,
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== "undefined" &&
        createPortal(
          <div
            aria-live="polite"
            aria-atomic="true"
            className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4"
          >
            {toasts.map((toast) => (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto flex max-w-md items-start gap-2.5 rounded-lg border px-4 py-2.5 text-[0.84rem] shadow-xl backdrop-blur-sm ${TONE_STYLES[toast.tone]}`}
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-black/5 text-[0.7rem] font-bold dark:bg-white/10"
                >
                  {TONE_ICON[toast.tone]}
                </span>
                <span className="min-w-0 flex-1">{toast.message}</span>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Fermer"
                  className="shrink-0 rounded p-0.5 opacity-60 transition hover:opacity-100"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast doit être utilisé dans un ToastProvider");
  }
  return context;
}