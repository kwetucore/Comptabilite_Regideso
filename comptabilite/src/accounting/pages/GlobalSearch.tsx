import { type KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../app/api";
import type { SearchHit } from "../../app/api";
import { errorText } from "../../app/errors";
import { date, money } from "../../app/format";
import { useAppI18n } from "../../app/i18n";
import { Badge, type Tone } from "../../app/ui";
import { accountLabel, chargeLabel, entryLabel } from "../i18nData";

/** Ordre d'affichage des familles de résultats. */
const KIND_ORDER = [
  "subscriber",
  "invoice",
  "payment",
  "supplierInvoice",
  "supplier",
  "expense",
  "entry",
  "asset",
  "account",
  "charge",
  "deposit",
  "user",
  "approval",
];

const STATUS_TONE: Record<string, Tone> = {
  ACTIF: "success",
  INACTIF: "neutral",
  PAYEE: "success",
  A_PAYER: "warning",
  EN_RETARD: "danger",
  IMPAYEE: "danger",
  PARTIELLE: "water",
  ANNULEE: "neutral",
  SUSPENDU: "warning",
  RESILIE: "neutral",
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

function Magnifier({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.4-3.4" />
    </svg>
  );
}

type Props = {
  /** Ouvre la fiche dans l'onglet indiqué par le serveur. */
  onOpen: (hit: SearchHit) => void;
};

/**
 * Recherche globale de l'espace comptable : abonnés, fournisseurs, factures
 * fournisseurs, dépenses, écritures, immobilisations, comptes, utilisateurs et
 * approbations. Le serveur applique les droits et le périmètre du site.
 */
export function GlobalSearch({ onOpen }: Props) {
  const { t, lang } = useAppI18n();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  const boxRef = useRef<HTMLDivElement>(null);
  const mobileBoxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);

  const text = q.trim();

  // Recherche différée : une requête par pause de frappe, et la réponse d'une
  // requête dépassée est ignorée.
  useEffect(() => {
    if (text.length < 2) {
      setHits([]);
      setLoading(false);
      setFailure("");
      return;
    }
    const id = ++requestId.current;
    setLoading(true);
    setFailure("");
    const timer = window.setTimeout(() => {
      api.search
        .query(text, 6)
        .then((rows) => {
          if (requestId.current !== id) return;
          setHits(rows);
          setActive(0);
          setOpen(true);
        })
        .catch((error) => {
          if (requestId.current !== id) return;
          setHits([]);
          setFailure(errorText(error, t));
          setOpen(true);
        })
        .finally(() => {
          if (requestId.current === id) setLoading(false);
        });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [text, t]);

  const close = useCallback(() => {
    setOpen(false);
    setMobileOpen(false);
    inputRef.current?.blur();
    mobileInputRef.current?.blur();
  }, []);

  const choose = useCallback(
    (hit: SearchHit) => {
      onOpen(hit);
      close();
      setQ("");
      setHits([]);
    },
    [close, onOpen],
  );

  // Raccourci Ctrl/Cmd+K, et fermeture au clic extérieur.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.matchMedia("(min-width: 768px)").matches) {
          inputRef.current?.focus();
          inputRef.current?.select();
        } else {
          setMobileOpen(true);
        }
      }
      if (event.key === "Escape") {
        setMobileOpen(false);
        setOpen(false);
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      const inside = [boxRef, mobileBoxRef].some((ref) => ref.current?.contains(target));
      if (!inside) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  useEffect(() => {
    if (mobileOpen) mobileInputRef.current?.focus();
  }, [mobileOpen]);

  const groups = useMemo(
    () =>
      KIND_ORDER.map((kind) => ({
        kind,
        label: (t.search.kinds as Record<string, string>)[kind] ?? kind,
        items: hits.filter((hit) => hit.kind === kind),
      })).filter((group) => group.items.length > 0),
    [hits, t],
  );

  const flat = useMemo(() => groups.flatMap((group) => group.items), [groups]);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((index) => (flat.length === 0 ? 0 : (index + 1) % flat.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((index) => (flat.length === 0 ? 0 : (index - 1 + flat.length) % flat.length));
    } else if (event.key === "Enter") {
      if (open && flat[active]) {
        event.preventDefault();
        choose(flat[active]);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
      event.currentTarget.blur();
    }
  };

  const statusText = (status: string | null) =>
    status ? ((t.search.statuses as Record<string, string>)[status] ?? status) : "";
  const statusTone = (status: string | null): Tone =>
    status ? (STATUS_TONE[status] ?? "neutral") : "neutral";

  // Les sous-titres viennent du serveur avec des codes stables (catégories,
  // natures de compte, rôles) ; on les traduit ici, comme les tableaux.
  const segmentText = (kind: string, segment: string) => {
    let dictionary: Record<string, string> | undefined;
    if (kind === "expense" || kind === "supplier") {
      dictionary = t.accounting.expenseCategories as Record<string, string>;
    } else if (kind === "asset") {
      dictionary = t.accounting.assetCategories as Record<string, string>;
    } else if (kind === "account") {
      dictionary = t.search.natures as Record<string, string>;
    } else if (kind === "charge") {
      dictionary = t.accounting.chargeKinds as Record<string, string>;
    } else if (kind === "user") {
      dictionary = t.roles as Record<string, string>;
    }
    return dictionary?.[segment] ?? segment;
  };

  const titleText = (hit: SearchHit) => {
    if (hit.kind === "account") return accountLabel(hit.id, hit.title, lang);
    if (hit.kind === "charge") return chargeLabel(hit.title, lang);
    return hit.title;
  };

  const subtitleText = (hit: SearchHit) => {
    if (!hit.subtitle) return "";
    const parts = hit.subtitle.split(" · ");
    if (hit.kind === "entry" && parts.length > 1) {
      return [parts[0], entryLabel(parts.slice(1).join(" · "), lang)].join(" · ");
    }
    return parts.map((part) => segmentText(hit.kind, part)).join(" · ");
  };

  const panel = (
    <div
      id="global-search-results"
      role="listbox"
      aria-label={t.search.label}
      className="absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-lg border border-line bg-white shadow-[0_18px_40px_-18px_rgba(15,35,60,0.35)]"
    >
      {loading && hits.length === 0 && (
        <p className="px-4 py-3 text-[0.82rem] text-ink-400">{t.search.searching}</p>
      )}
      {failure && <p className="px-4 py-3 text-[0.82rem] text-danger-600">{failure}</p>}
      {!loading && !failure && text.length < 2 && (
        <p className="px-4 py-3 text-[0.82rem] text-ink-400">{t.search.minChars}</p>
      )}
      {!loading && !failure && text.length >= 2 && hits.length === 0 && (
        <p className="px-4 py-3 text-[0.82rem] text-ink-400">
          {t.search.empty.replace("{q}", text)}
        </p>
      )}

      {groups.length > 0 && (
        <div className="divide-y divide-line">
          {groups.map((group) => (
            <div key={group.kind} className="py-1.5">
              <p className="px-3.5 pb-1 pt-1 text-[0.62rem] font-semibold tracking-[0.14em] uppercase text-ink-400">
                {group.label}
              </p>
              {group.items.map((hit) => {
                const index = flat.indexOf(hit);
                return (
                  <button
                    key={`${hit.kind}:${hit.id}`}
                    id={`search-hit-${hit.kind}-${hit.id}`}
                    type="button"
                    role="option"
                    aria-selected={index === active}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(hit)}
                    className={`flex w-full items-start gap-3 px-3.5 py-2 text-left transition-colors ${
                      index === active ? "bg-water-50" : "hover:bg-sand-50"
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="truncate text-[0.86rem] font-medium text-ink-900">
                          {titleText(hit)}
                        </span>
                        {hit.status && (
                          <Badge tone={statusTone(hit.status)}>{statusText(hit.status)}</Badge>
                        )}
                      </span>
                      {hit.subtitle && (
                        <span className="mt-0.5 block truncate text-[0.76rem] text-ink-400">
                          {subtitleText(hit)}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-right text-[0.74rem] leading-tight text-ink-600">
                      {hit.amount !== null && (
                        <span className="block font-medium">{money(hit.amount, lang)}</span>
                      )}
                      {hit.date && <span className="block text-ink-400">{date(hit.date, lang)}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
          <p className="flex items-center justify-between px-3.5 py-2 text-[0.7rem] text-ink-400">
            <span>
              {flat.length} {t.search.results}
            </span>
            <span>
              ↑↓ · Enter · Esc
            </span>
          </p>
        </div>
      )}
    </div>
  );

  const input = (
    <div ref={boxRef} className="relative">
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400">
        <Magnifier className="h-4 w-4" />
      </span>
      <input
        ref={inputRef}
        type="search"
        value={q}
        onChange={(event) => {
          setQ(event.target.value);
          setOpen(true);
        }}
        onFocus={() => text.length >= 2 && setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={t.search.placeholder}
        aria-label={t.search.label}
        aria-expanded={open}
        aria-controls="global-search-results"
        aria-activedescendant={open && flat[active] ? `search-hit-${flat[active].kind}-${flat[active].id}` : undefined}
        autoComplete="off"
        spellCheck={false}
                 className="w-full rounded-md border border-line bg-sand-50/70 py-1.5 pl-8 pr-16 text-[0.82rem] text-ink-900 outline-none transition placeholder:text-ink-400 hover:border-[#C2CCD8] focus:border-navy-700 focus:bg-white focus:ring-2 focus:ring-water-100 dark:border-white/15 dark:bg-white/10 dark:text-white dark:placeholder:text-white/50 dark:hover:border-white/30 dark:focus:border-white/40 dark:focus:bg-white/15 dark:focus:ring-white/20 [&::-webkit-search-cancel-button]:hidden"
      />
      {q ? (
        <button
          type="button"
          onClick={() => {
            setQ("");
            setHits([]);
            inputRef.current?.focus();
          }}
          aria-label={t.common.close}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-400 hover:bg-sand-100 hover:text-ink-700"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      ) : (
                 <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-line bg-white px-1.5 py-0.5 text-[0.62rem] font-medium text-ink-400 dark:border-white/20 dark:bg-white/10 dark:text-white/70 lg:block">
          {t.search.shortcut}
        </kbd>
      )}
      {open && !mobileOpen && panel}
    </div>
  );

  return (
    <>
      <div className="hidden w-full max-w-[420px] md:block">{input}</div>

      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label={t.search.label}
        className="rounded-md border border-line bg-sand-50/70 p-1.5 text-ink-600 transition hover:text-ink-900 md:hidden"
      >
        <Magnifier />
      </button>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-ink-900/30" onClick={() => setMobileOpen(false)} />
          <div
            ref={mobileBoxRef}
            className="absolute inset-x-3 top-3 rounded-lg border border-line bg-white p-2 shadow-xl"
          >
            <div className="relative">
              <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400">
                <Magnifier className="h-4 w-4" />
              </span>
              <input
                ref={mobileInputRef}
                type="search"
                value={q}
                onChange={(event) => setQ(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder={t.search.placeholder}
                aria-label={t.search.label}
                aria-expanded={open}
                aria-controls="global-search-results"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-md border border-line bg-sand-50/70 py-2 pl-8 pr-10 text-[0.86rem] text-ink-900 outline-none focus:border-navy-700 focus:bg-white focus:ring-2 focus:ring-water-100 [&::-webkit-search-cancel-button]:hidden"
              />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-500 hover:bg-sand-100"
                aria-label={t.common.close}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <div className="relative">{open && panel}</div>
          </div>
        </div>
      )}
    </>
  );
}
