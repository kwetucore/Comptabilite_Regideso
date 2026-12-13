import { useEffect, useState } from "react";
import { api, ApiError } from "../app/api";
import { errorText } from "../app/errors";
import { useAppI18n } from "../app/i18n";
import { useSession } from "../app/session";
import { Alert, Button, Field, Input } from "../app/ui";
import BrandMark from "../components/BrandMark";
import GoogleMark from "../components/GoogleMark";
import { ForgotPassword } from "./PasswordHelp";

/**
 * Connexion de l'application comptable : panneau institutionnel sobre à gauche,
 * feuille d'authentification encadrée sur fond papier à droite.
 */
export default function AccountingLogin() {
  const { t, lang, setLang } = useAppI18n();
  const { login, reload } = useSession();
  const [reason] = useState(() => new URLSearchParams(window.location.search).get("google"));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [totp, setTotp] = useState("");
  const [needsTotp, setNeedsTotp] = useState(false);
  const [googleTotp, setGoogleTotp] = useState(reason === "totp");
  const [googleCode, setGoogleCode] = useState("");
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState(() => {
    switch (reason) {
      case "disabled":
        return t.login.googleDisabled;
      case "noaccount":
        return t.login.googleNoAccount;
      case "inactive":
        return t.login.googleInactive;
      case "denied":
        return t.login.googleDenied;
      case "failed":
      case "state":
        return t.login.googleFailed;
      default:
        return "";
    }
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api.auth
      .googleAvailable()
      .then((result) => {
        if (!alive) return;
        setGoogleEnabled(result.enabled);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(username.trim(), password, needsTotp ? totp.trim() : undefined);
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === "auth.totpRequired") {
        setNeedsTotp(true);
        setError(t.session.twoFactorRequired);
      } else {
        setError(errorText(failure, t));
      }
    } finally {
      setBusy(false);
    }
  };

  const submitGoogle = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.auth.googleFinish(googleCode.trim());
      await reload();
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const modules = [
    { code: "01", label: t.accounting.tabs.journal },
    { code: "02", label: t.accounting.tabs.recovery },
    { code: "03", label: t.accounting.tabs.vat },
    { code: "04", label: t.accounting.tabs.statements },
    { code: "05", label: t.accounting.tabs.suppliers },
    { code: "06", label: t.accounting.tabs.closing },
  ];

  if (forgot) {
    return <ForgotPassword onBack={() => setForgot(false)} />;
  }

  return (
    <div className="grid h-screen overflow-hidden bg-sand-50 lg:grid-cols-[430px_1fr]">
      <aside className="relative hidden h-full border-r border-brand-700 bg-linear-to-b from-brand-500 via-brand-600 to-brand-700 px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />

        <div className="relative flex items-center justify-between border-b border-white/20 pb-6">
          <div className="flex items-center gap-3">
            <BrandMark size="md" on="dark" />
            <span className="leading-tight">
              <span className="block text-[0.98rem] font-semibold tracking-[-0.01em] text-white">
                REGIDESO NK
              </span>
              <span className="block text-[0.68rem] tracking-[0.14em] uppercase text-white/70">
                Goma · RDC
              </span>
            </span>
          </div>
        </div>

        <div className="relative my-auto py-8">
          <p className="eyebrow text-white/70">{t.accounting.spaceEyebrow}</p>
          <h1 className="mt-3 text-[1.75rem] leading-[1.2] font-semibold tracking-[-0.02em] text-white">
            {t.accounting.spaceTitle}
          </h1>
          <p className="mt-3 text-[0.86rem] leading-relaxed text-white/70">
            {t.accounting.subtitle}
          </p>

          <div className="mt-8 overflow-hidden rounded-md border border-white/20 bg-white/[0.07]">
            <div className="border-b border-white/15 px-3.5 py-2 text-[0.66rem] font-semibold tracking-[0.12em] uppercase text-white/60">
              {t.accounting.modules}
            </div>
            <ul className="grid grid-cols-2 divide-x divide-y divide-white/10">
              {modules.map((item) => (
                <li
                  key={item.code}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 text-[0.8rem] text-white/90"
                >
                  <span className="code-id text-[0.68rem] text-white/60">{item.code}</span>
                  <span className="truncate">{item.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/20 pt-5 text-[0.72rem] text-white/60">
          <span>REGIDESO NK</span>
          <span className="code-id">{new Date().getFullYear()}</span>
        </div>
      </aside>

      <main className="flex h-full flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandMark size="sm" on="light" />
            <span className="leading-tight">
              <span className="block text-[0.85rem] font-semibold text-ink-900 dark:text-white">REGIDESO NK</span>
              <span className="block text-[0.6rem] tracking-[0.14em] uppercase text-water-600 dark:text-water-400">
                {t.accounting.title}
              </span>
            </span>
          </div>

          <div className="ml-auto flex items-center gap-0.5 rounded-md border border-line bg-white p-0.5 dark:border-neutral-700 dark:bg-neutral-800">
            {(["fr", "en"] as const).map((code) => (
              <button
                key={code}
                type="button"
                lang={code}
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`rounded px-2.5 py-1 text-[0.68rem] font-semibold uppercase transition ${
                  lang === code ? "bg-brand-600 text-white" : "text-ink-600 hover:bg-sand-50 dark:text-neutral-300 dark:hover:bg-neutral-700"
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-6 sm:px-10 sm:py-10">
          <div className="w-full max-w-[410px] overflow-hidden rounded-xl border border-line bg-white shadow-xl dark:border-neutral-800 dark:bg-neutral-900">
            <div className="border-b border-line bg-[#FAFBFD] px-5 py-5 text-center dark:border-neutral-800 dark:bg-neutral-800 sm:px-7 sm:py-6">
              <h2 className="text-[1.5rem] font-bold tracking-[-0.01em] text-water-600">
                RÉGIE DE DISTRIBUTION D'EAU
              </h2>
              <p className="mt-1.5 text-[0.85rem] font-medium text-ink-500 dark:text-neutral-400">
                {t.login.title}
              </p>
            </div>

            <div className="px-7 py-6">
              {googleTotp ? (
                <form onSubmit={submitGoogle} className="space-y-4">
                  {error && <Alert tone="danger">{error}</Alert>}
                  <p className="text-[0.84rem] leading-relaxed text-ink-600">{t.login.googleTotpPrompt}</p>
                  <Field label={t.session.twoFactorCode}>
                    <Input
                      value={googleCode}
                      onChange={(event) => setGoogleCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      className="code-id tracking-[0.3em]"
                      autoFocus
                      required
                    />
                  </Field>
                  <Button type="submit" loading={busy} className="w-full">
                    {t.login.googleTotpSubmit}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setGoogleTotp(false);
                      setError("");
                    }}
                    className="block w-full text-center text-[0.8rem] text-ink-400 hover:text-ink-900"
                  >
                    {t.login.googleBack}
                  </button>
                </form>
              ) : (
                <form onSubmit={submit} className="space-y-4">
                  {error && <Alert tone="danger">{error}</Alert>}

                  <Field label={t.login.username}>
                    <Input
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      autoFocus
                    />
                  </Field>

                  <Field label={t.login.password}>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="current-password"
                        className="pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? t.login.hidePassword : t.login.showPassword}
                        title={showPassword ? t.login.hidePassword : t.login.showPassword}
                        aria-pressed={showPassword}
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-ink-400 transition hover:text-ink-900 focus-visible:text-ink-900"
                      >
                        {showPassword ? (
                          <svg
                            viewBox="0 0 24 24"
                            className="h-[17px] w-[17px]"
                            aria-hidden="true"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 3l18 18" />
                            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                            <path d="M9.4 5.3A9.7 9.7 0 0 1 12 5c5 0 9 4.5 9 7 0 .8-.6 1.9-1.7 3" />
                            <path d="M6.3 6.9C4.3 8.2 3 10.1 3 12c0 2.5 4 7 9 7 1.3 0 2.5-.3 3.6-.8" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            className="h-[17px] w-[17px]"
                            aria-hidden="true"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 12c0-2.5 4-7 9-7s9 4.5 9 7-4 7-9 7-9-4.5-9-7Z" />
                            <circle cx="12" cy="12" r="2.6" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </Field>

                  {needsTotp && (
                    <Field label={t.session.twoFactorCode}>
                      <Input
                        value={totp}
                        onChange={(event) => setTotp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="000000"
                        className="code-id tracking-[0.3em]"
                        autoFocus
                      />
                    </Field>
                  )}

                  <div className="pt-1">
                    <Button type="submit" loading={busy} className="w-full">
                      {busy ? t.login.working : t.login.submit}
                    </Button>
                  </div>
                </form>
              )}

              {googleEnabled && !googleTotp && (
                <div className="mt-5">
                  <div className="mb-4 flex items-center gap-3">
                    <span aria-hidden className="h-px flex-1 bg-line" />
                    <span className="text-[0.68rem] font-semibold tracking-[0.12em] uppercase text-ink-400">
                      {t.login.googleOr}
                    </span>
                    <span aria-hidden className="h-px flex-1 bg-line" />
                  </div>
                  <a
                    href="/api/auth/google/start?target=accounting"
                    className="flex w-full items-center justify-center gap-2.5 rounded-md border border-line bg-white px-4 py-2 text-[0.84rem] font-medium text-ink-900 transition hover:bg-sand-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-700"
                  >
                    <GoogleMark />
                    {t.login.google}
                  </a>
                </div>
              )}

              <div className="mt-4 flex items-center justify-between text-[0.8rem]">
                <button
                  type="button"
                  onClick={() => setForgot(true)}
                  className="font-medium text-water-600 hover:underline"
                >
                  {t.session.forgot}
                </button>
              </div>
            </div>

            <div className="border-t border-line bg-[#FAFBFD] px-7 py-3.5 text-[0.74rem] leading-relaxed text-ink-400 dark:border-neutral-800 dark:bg-neutral-800 dark:text-neutral-400">
              {t.accounting.noAccess}
            </div>
          </div>
        </div>

        <p className="px-6 pb-5 text-center text-[0.72rem] text-ink-400 sm:px-10">{t.accounting.spaceNote}</p>
      </main>
    </div>
  );
}
