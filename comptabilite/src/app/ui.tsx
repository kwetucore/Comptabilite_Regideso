import { useEffect } from "react";
import { createPortal } from "react-dom";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { useAppI18n } from "./i18n";

export type Tone = "neutral" | "water" | "navy" | "danger" | "success" | "warning";

const TONES: Record<Tone, string> = {
  neutral: "bg-sand-50 text-ink-600 border-line dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
  water: "bg-water-50 text-water-600 border-water-100 dark:bg-water-900/30 dark:text-water-300 dark:border-water-800",
  navy: "bg-navy-900 text-white border-navy-900 dark:bg-neutral-700 dark:text-neutral-100 dark:border-neutral-600",
  danger: "bg-danger-50 text-danger-600 border-red-200/80 dark:bg-danger-900/30 dark:text-danger-300 dark:border-danger-800",
  success: "bg-emerald-50/90 text-emerald-800 border-emerald-200/80 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
  warning: "bg-amber-50/90 text-amber-800 border-amber-200/80 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
};

const STAT_ACCENT: Record<Tone, string> = {
  neutral: "text-ink-900 dark:text-neutral-100",
  water: "text-water-600 dark:text-water-300",
  navy: "text-navy-900 dark:text-neutral-100",
  danger: "text-danger-600 dark:text-danger-300",
  success: "text-emerald-800 dark:text-emerald-300",
  warning: "text-amber-800 dark:text-amber-300",
};

const STAT_BAR: Record<Tone, string> = {
  neutral: "bg-ink-400/35",
  water: "bg-water-600",
  navy: "bg-navy-900",
  danger: "bg-danger-600",
  success: "bg-emerald-700",
  warning: "bg-amber-600",
};

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = "",
  bodyClassName = "",
}: {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section
      className={`overflow-hidden rounded-lg border border-line bg-white dark:bg-neutral-900 dark:border-neutral-800 ${className}`}
    >
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-[#FAFBFD] px-5 py-3.5 dark:bg-neutral-800 dark:border-neutral-800">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[0.95rem] font-semibold tracking-[-0.01em] text-ink-900 dark:text-neutral-100">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-[0.8rem] leading-snug text-ink-400 dark:text-neutral-400">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={`px-5 py-4 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  loading?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  children,
  disabled,
  ...props
}: ButtonProps) {
  const styles = {
    primary:
      "bg-brand-600 text-white hover:bg-brand-700 border-brand-600 active:translate-y-[0.5px]",
    secondary:
      "bg-white text-ink-900 hover:bg-sand-50 hover:border-[#C2CCD8] border-line active:translate-y-[0.5px] dark:bg-neutral-800 dark:text-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-700",
    ghost: "bg-transparent text-ink-600 hover:bg-sand-100/70 hover:text-ink-900 border-transparent dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-neutral-100",
    danger: "bg-danger-600 text-white hover:bg-danger-600/90 border-danger-600",
  }[variant];

  const padding = size === "sm" ? "px-3 py-1.5 text-[0.79rem]" : "px-4 py-2 text-[0.85rem]";

  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-md border font-medium transition disabled:cursor-not-allowed disabled:opacity-55 ${styles} ${padding} ${className}`}
    >
      {loading && (
        <span
          aria-hidden
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}

/** Bouton d'action compact sans libellé visible : le titre porte le texte. */
export function IconButton({
  label,
  onClick,
  disabled = false,
  danger = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-ink-400 transition hover:border-line hover:bg-sand-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-neutral-400 dark:hover:bg-neutral-800 ${
        danger ? "hover:text-danger-600 dark:hover:text-danger-400" : "hover:text-ink-900 dark:hover:text-neutral-100"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="h-[15px] w-[15px]"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </button>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[0.75rem] font-semibold tracking-[0.01em] text-ink-600 dark:text-neutral-300">
        {label}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-[0.74rem] text-ink-400">{hint}</span>}
      {error && <span className="mt-1 block text-[0.74rem] font-medium text-danger-600">{error}</span>}
    </label>
  );
}

const CONTROL =
  "w-full rounded-md border border-line bg-white px-3 py-2 text-[0.86rem] text-ink-900 outline-none transition placeholder:text-ink-400 hover:border-[#C2CCD8] focus:border-navy-700 focus:ring-2 focus:ring-water-100 dark:bg-neutral-800 dark:text-neutral-100 dark:border-neutral-700 dark:placeholder:text-neutral-500 dark:hover:border-neutral-600 dark:focus:bg-neutral-800";

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${CONTROL} ${className}`} />;
}

export function Select({ className = "", children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block w-full">
      <select {...props} className={`${CONTROL} appearance-none pr-8 ${className}`}>
        {children}
      </select>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </span>
  );
}

export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${CONTROL} min-h-[84px] ${className}`} />;
}

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded border px-2 py-0.5 text-[0.7rem] font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function Alert({ tone = "danger", children }: { tone?: Tone; children: ReactNode }) {
  const icon =
    tone === "success" ? (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    ) : tone === "warning" ? (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 9v4M12 17h.01M10.3 3.8 2.5 17.5A2 2 0 0 0 4.2 20.5h15.6a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z" />
      </svg>
    ) : tone === "danger" ? (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16h.01" />
      </svg>
    ) : null;
  return (
    <div role="status" className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-[0.84rem] shadow-sm ${TONES[tone]}`}>
      {icon && (
        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-black/5 dark:bg-white/10">
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export type Column<T> = {
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
};

export function Table<T>({
  columns,
  rows,
  keyOf,
  empty,
  loading = false,
  onRowClick,
  footer,
  minWidth = "min-w-[640px]",
}: {
  columns: Column<T>[];
  rows: T[];
  keyOf: (row: T) => string;
  empty: string;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  footer?: ReactNode;
  /** Largeur minimale du tableau ; à réduire pour les tableaux compacts. */
  minWidth?: string;
}) {
  if (loading) {
    return (
      <div aria-busy="true" className="space-y-2 py-2">
        {[0, 1, 2, 3].map((line) => (
          <div key={line} className="h-8 animate-pulse rounded bg-sand-100/80" />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="border-t border-line/70 py-7 text-center">
        <p className="text-[0.84rem] text-ink-400">{empty}</p>
      </div>
    );
  }

  return (
          <div className="-mx-5 overflow-x-auto rounded-xl border border-line/70 shadow-sm dark:border-neutral-800">
      <table className={`w-full ${minWidth} border-collapse text-[0.84rem]`}>
        <thead className="sticky top-0 z-10">
          <tr className="border-b-2 border-[#A8B6C8] bg-[#E4EAF3] dark:border-neutral-700 dark:bg-neutral-800">
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className={`px-5 py-3.5 text-[0.7rem] font-bold tracking-[0.1em] uppercase text-navy-900 dark:text-neutral-100 ${
                  column.align === "right" ? "text-right" : column.align === "center" ? "text-center" : "text-left"
                }`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line/60">
          {rows.map((row, index) => (
            <tr
              key={keyOf(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`transition-colors ${
                index % 2 === 1 ? "bg-[#F7F9FB] dark:bg-neutral-900/40" : ""
              } ${
                onRowClick ? "cursor-pointer hover:bg-water-50/70 dark:hover:bg-neutral-800" : "hover:bg-[#EEF2F7] dark:hover:bg-neutral-800"
              }`}
            >
              {columns.map((column) => (
                <td
                  key={column.header}
                  className={`px-5 py-3 align-middle ${
                    column.align === "right" ? "text-right tnum" : column.align === "center" ? "text-center" : ""
                  } ${column.className ?? ""}`}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot className="border-t-2 border-[#A8B6C8] bg-[#E4EAF3] font-semibold text-navy-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100">
            {footer}
          </tfoot>
        )}
      </table>
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const { t } = useAppI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  // Rendu dans le corps du document : un parent avec backdrop-filter ou
  // transform (par exemple l'en-tête) servirait sinon de repère au fixed.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-950/40 p-4 py-10 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full rounded-lg border border-line bg-white shadow-lg dark:bg-neutral-900 dark:border-neutral-800 ${wide ? "max-w-3xl" : "max-w-lg"}`}
      >
        <header className="flex items-center justify-between border-b border-line bg-[#FAFBFD] px-5 py-3.5 dark:bg-neutral-800 dark:border-neutral-800">
          <h2 className="text-[0.95rem] font-semibold text-ink-900 dark:text-neutral-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="rounded p-1.5 text-ink-400 transition hover:bg-sand-100 hover:text-ink-900 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <footer className="flex flex-wrap justify-end gap-2 border-t border-line bg-[#FAFBFD] px-5 py-3 dark:bg-neutral-800 dark:border-neutral-800">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}

export type StatItem = {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  /** Rend la tuile cliquable : elle ouvre alors le module de détail. */
  onClick?: () => void;
  /** Libellé accessible de la tuile cliquable (par défaut, le libellé affiché). */
  actionLabel?: string;
};

/** Bandeau KPI unifié séparé par des filets fins, style tableau de bord financier. */
export function StatStrip({ items, cols = 4 }: { items: StatItem[]; cols?: 2 | 3 | 4 }) {
  const grid =
    cols === 2
      ? "sm:grid-cols-2"
      : cols === 3
        ? "sm:grid-cols-3"
        : "sm:grid-cols-2 xl:grid-cols-4";

  return (
    <div
      className={`grid divide-y divide-neutral-800 overflow-hidden rounded-lg border border-line bg-white dark:bg-neutral-900 dark:border-neutral-800 sm:divide-y-0 sm:divide-x dark:sm:divide-neutral-800 ${grid}`}
    >
      {items.map((item) => {
        const tone = item.tone ?? "neutral";
        const content = (
          <>
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 top-0 h-[2px] ${STAT_BAR[tone]}`}
            />
            <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold tracking-[0.07em] uppercase text-ink-400 dark:text-neutral-400">
              {item.label}
              {item.onClick && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-3 w-3 shrink-0 text-water-600 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m9 6 6 6-6 6" />
                </svg>
              )}
            </p>
            <p
              className={`mt-1.5 text-[1.42rem] font-semibold tnum tracking-[-0.015em] ${STAT_ACCENT[tone]}`}
            >
              {item.value}
            </p>
            {item.hint && <p className="mt-1 text-[0.74rem] text-ink-400 dark:text-neutral-400">{item.hint}</p>}
          </>
        );

        if (!item.onClick) {
          return (
            <div key={item.label} className="relative px-5 py-4">
              {content}
            </div>
          );
        }

        return (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            aria-label={item.actionLabel ?? item.label}
            className="group relative px-5 py-4 text-left transition-colors hover:bg-[#F7F9FC] dark:hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-water-500"
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}

export function Stat({ label, value, hint, tone = "neutral" }: StatItem) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-line bg-white px-5 py-3.5 dark:bg-neutral-900 dark:border-neutral-800">
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-[3px] ${STAT_BAR[tone]}`} />
      <p className="text-[0.7rem] font-semibold tracking-[0.07em] uppercase text-ink-400 dark:text-neutral-400">{label}</p>
      <p className={`mt-1.5 text-[1.38rem] font-semibold tnum tracking-[-0.015em] ${STAT_ACCENT[tone]}`}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[0.74rem] text-ink-400 dark:text-neutral-400">{hint}</p>}
    </div>
  );
}

export function PageTitle({
  title,
  subtitle,
  meta,
  actions,
}: {
  title: string;
  subtitle?: string;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[1.45rem] font-semibold tracking-[-0.012em] text-ink-900 dark:text-neutral-100">{title}</h1>
          {meta}
        </div>
        {subtitle && (
          <p className="mt-1 max-w-[68ch] font-display text-[0.88rem] leading-relaxed text-ink-600 dark:text-neutral-300">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
