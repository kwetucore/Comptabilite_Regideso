import { useEffect, useRef, useState } from "react";
import { initials } from "../app/format";
import { useAppI18n } from "../app/i18n";
import { useSession } from "../app/session";
import PasswordGate from "../app/pages/PasswordGate";
import { Button, Modal } from "../app/ui";
import { ToastProvider } from "../app/toast";
import { ConfirmProvider } from "../app/confirm";
import BrandMark from "../components/BrandMark";
import Accounting from "./pages/Accounting";
import { NotificationBell } from "./pages/Collaboration";
import { GlobalSearch } from "./pages/GlobalSearch";
import { RecordPeek } from "./pages/RecordPeek";
import type { SearchHit } from "../app/api";
import AccountingLogin from "./AccountingLogin";
import { ResetPassword } from "./PasswordHelp";

/** Rôles autorisés par l'API comptable (cf. AccountingController). */
const ACCOUNTING_ROLES = [
  "ADMIN",
  "DIRECTEUR",
  "CHEF_AGENCE",
  "CHEF_RECETTES",
  "FINANCE",
  "COORDINATEUR_FINANCE",
];

/**
 * Coque de l'application comptable : barre supérieure sobre, espace de
 * travail structuré sur fond papier, sans fioritures décoratives.
 */
export default function AccountingApp() {
  const { t, lang, setLang } = useAppI18n();
  const { status, user, logout, idleWarning, keepWorking } = useSession();
  const [busy, setBusy] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [dark, setDark] = useState(() => {
    try {
      return window.localStorage.getItem("regideso.theme") === "dark";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add("dark");
    else root.classList.remove("dark");
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", dark ? "#0a0a0a" : "#0B2E4F");
    try {
      window.localStorage.setItem("regideso.theme", dark ? "dark" : "light");
    } catch {
      /* ignore */
    }
  }, [dark]);
  const accountRef = useRef<HTMLDivElement>(null);
  const [jump, setJump] = useState<{ tab: string; q: string; nonce: number } | null>(null);
  /** Facture ou reçu ouvert en lecture seule depuis la recherche globale. */
  const [record, setRecord] = useState<SearchHit | null>(null);
  const [resetToken] = useState(
    () => new URLSearchParams(window.location.search).get("token") ?? "",
  );

  useEffect(() => {
    document.title =
      lang === "en" ? "REGIDESO NK Accounting" : "REGIDESO NK Comptabilité";
  }, [lang]);

  // Menu du compte : fermeture au clic extérieur et à Échap.
  useEffect(() => {
    if (!accountOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  // On filtre la liste ouverte sur le titre de la fiche choisie : il est
  // toujours présent dans le tableau visé, contrairement au texte saisi
  // (un numéro de téléphone, par exemple, n'y figure pas).
  const openSearchHit = (hit: SearchHit) => {
    // Factures et reçus appartiennent au guichet : ils s'ouvrent en fiche,
    // sans onglet correspondant dans la comptabilité.
    if (hit.kind === "invoice" || hit.kind === "payment") {
      setRecord(hit);
      return;
    }
    setJump({ tab: hit.tab, q: hit.title, nonce: Date.now() });
  };

  const onLogout = async () => {
    setAccountOpen(false);
    setBusy(true);
    try {
      await logout();
    } finally {
      setBusy(false);
    }
  };

  if (resetToken) {
    return <ResetPassword token={resetToken} />;
  }

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sand-50 text-[0.88rem] text-ink-400 dark:bg-black dark:text-neutral-400">
        {t.common.loading}
      </div>
    );
  }

  if (status === "anon" || !user) {
    return <AccountingLogin />;
  }

  if (user.mustChangePassword) {
    return <PasswordGate />;
  }

  if (!ACCOUNTING_ROLES.includes(user.role)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-sand-50 px-5 py-12 dark:bg-black">
        <div className="w-full max-w-[440px] overflow-hidden rounded-lg border border-line bg-white">
          <div className="border-b border-line bg-[#FAFBFD] px-6 py-5 text-center">
            <div className="mb-3 flex items-center justify-center gap-2.5">
              <BrandMark size="sm" />
              <p className="eyebrow text-water-600">REGIDESO NK · {t.accounting.title}</p>
            </div>
            <h1 className="text-[1.2rem] font-semibold text-ink-900">{t.accounting.noAccess}</h1>
          </div>
          <div className="px-6 py-6 text-center">
            <p className="text-[0.85rem] text-ink-600">
              {user.fullName} · {t.roles[user.role]}
            </p>
            <Button variant="secondary" className="mt-5" onClick={onLogout} loading={busy}>
              {t.nav.logout}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ToastProvider>
      <ConfirmProvider>
        <div className="flex min-h-screen flex-col bg-sand-50 dark:bg-black">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand-600 focus:px-3 focus:py-2 focus:text-white"
      >
        Aller au contenu
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-white dark:bg-neutral-900 dark:border-neutral-800">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-3 px-4 sm:gap-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size="sm" on="light" />
            <div className="min-w-0 leading-none">
              <p className="truncate text-[0.88rem] font-semibold tracking-[-0.01em] text-ink-900 dark:text-white">
                REGIDESO NK
              </p>
              <p className="mt-1 truncate text-[0.64rem] font-semibold tracking-[0.14em] uppercase text-ink-400 dark:text-white/60">
                {t.accounting.title}
              </p>
            </div>
          </div>

          <div className="ml-auto flex min-w-0 items-center gap-4 sm:gap-5">
            <GlobalSearch onOpen={openSearchHit} />

            <div
              role="group"
              aria-label={lang === "en" ? "Language" : "Langue"}
              className="flex shrink-0 items-center gap-0.5 rounded-md border border-line bg-sand-50 p-0.5 dark:border-white/15 dark:bg-white/10"
            >
              {(["fr", "en"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  lang={code}
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`rounded px-2 py-0.5 text-[0.68rem] font-semibold uppercase transition ${
                    lang === code
                      ? "bg-brand-600 text-white shadow-sm"
                      : "text-ink-400 hover:text-ink-900 dark:text-white/70 dark:hover:text-white"
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setDark((value) => !value)}
                title={dark ? "Mode clair" : "Mode sombre"}
                aria-label={dark ? "Mode clair" : "Mode sombre"}
                aria-pressed={dark}
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink-600 transition hover:bg-sand-50 hover:text-ink-900 dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {dark ? (
                  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
                  </svg>
                )}
              </button>
              <NotificationBell onNavigate={(tab) => setJump({ tab, q: "", nonce: Date.now() })} />

              <button
                type="button"
                onClick={() => setJump({ tab: "messages", q: "", nonce: Date.now() })}
                title={t.collab.messages}
                aria-label={t.collab.messages}
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink-600 transition hover:bg-sand-50 hover:text-ink-900 dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-[17px] w-[17px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 11.4a8.1 8.1 0 0 1-8.6 8 8.5 8.5 0 0 1-3.9-1.2L4 19.5l1.3-4.1A8.1 8.1 0 0 1 4 11.4a8.1 8.1 0 0 1 8.6-8A8.1 8.1 0 0 1 21 11.4Z" />
                </svg>
              </button>
            </div>

            <div ref={accountRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setAccountOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                className={`flex items-center gap-2 rounded-md border py-1 pr-2 pl-1 transition ${
                  accountOpen
                    ? "border-line bg-sand-50 dark:border-white/15 dark:bg-white/10"
                    : "border-transparent hover:border-line hover:bg-sand-50 dark:hover:border-white/15 dark:hover:bg-white/10"
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-[0.72rem] font-semibold text-white ring-2 ring-white">
                  {initials(user.fullName)}
                </span>
                <span className="hidden min-w-0 text-left leading-tight sm:block">
                  <span className="block max-w-[150px] truncate text-[0.79rem] font-semibold whitespace-nowrap text-ink-900 dark:text-white">
                    {user.fullName}
                  </span>
                  <span className="block max-w-[150px] truncate text-[0.68rem] whitespace-nowrap text-ink-400 dark:text-white/60">
                    {t.roles[user.role]}
                  </span>
                </span>
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className={`hidden h-3 w-3 shrink-0 text-ink-400 transition-transform sm:block ${
                    accountOpen ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  aria-label={user.fullName}
                  className="absolute top-full right-0 z-50 mt-2 w-60 overflow-hidden rounded-lg border border-line bg-white shadow-[0_18px_40px_-18px_rgba(15,35,60,0.35)] dark:bg-neutral-900"
                >
                  <div className="border-b border-line bg-[#FAFBFD] px-4 py-3 dark:bg-neutral-900/60">
                    <p className="truncate text-[0.85rem] font-semibold text-ink-900">
                      {user.fullName}
                    </p>
                    <p className="mt-0.5 truncate text-[0.72rem] text-ink-400">
                      {t.roles[user.role]}
                      {user.siteName ? ` · ${user.siteName}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void onLogout()}
                    disabled={busy}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[0.82rem] font-medium text-ink-700 transition hover:bg-sand-50 hover:text-ink-900 disabled:opacity-55 dark:text-neutral-200 dark:hover:bg-neutral-700"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="h-4 w-4 text-ink-400"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M15 4.5h3a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-3" />
                      <path d="M10.5 8 6.5 12l4 4M6.5 12H16" />
                    </svg>
                    {t.nav.logout}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <Accounting jump={jump} />
      </main>

      {record && <RecordPeek hit={record} onClose={() => setRecord(null)} />}

      <Modal
        open={idleWarning}
        title={t.session.idleTitle}
        onClose={keepWorking}
        footer={<Button onClick={keepWorking}>{t.session.idleStay}</Button>}
      >
        <p className="text-[0.88rem] text-ink-600">{t.session.idleText}</p>
      </Modal>

      <footer className="border-t border-line bg-white px-4 py-3 text-[0.72rem] text-ink-400 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-400 sm:px-6 lg:pl-[calc(var(--rail-w)+24px)]">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2">
          <span>REGIDESO NK · {t.accounting.title}</span>
        </div>
      </footer>
        </div>
      </ConfirmProvider>
    </ToastProvider>
  );
}
