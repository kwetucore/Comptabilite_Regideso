import { useState } from "react";
import type { ReactNode } from "react";
import { api } from "../app/api";
import { errorText } from "../app/errors";
import { useAppI18n } from "../app/i18n";
import { Alert, Button, Field, Input } from "../app/ui";
import BrandMark from "../components/BrandMark";

/**
 * Écrans de mot de passe de l'application comptable. Ils restent dans cette
 * application : aucun renvoi vers le site de facturation.
 */
function Card({
  eyebrow,
  heading,
  intro,
  children,
}: {
  eyebrow: string;
  heading: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-sand-50 px-5 py-12">
      <div className="w-full max-w-[440px] overflow-hidden rounded-lg border border-line bg-white">
        <div className="border-b border-line bg-[#FAFBFD] px-6 py-5">
          <div className="mb-3 flex items-center gap-3">
            <BrandMark size="sm" />
            <p className="eyebrow text-water-600">{eyebrow}</p>
          </div>
          <h1 className="text-[1.35rem] font-semibold text-ink-900">{heading}</h1>
          <p className="mt-1.5 text-[0.84rem] leading-relaxed text-ink-600">{intro}</p>
        </div>
        <div className="px-6 py-6">{children}</div>
      </div>
    </div>
  );
}

/** Demande d'envoi, puis réinitialisation par le code à six chiffres reçu. */
export function ForgotPassword({ onBack }: { onBack: () => void }) {
  const { t } = useAppI18n();
  const [login, setLogin] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const request = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.auth.forgot(login.trim(), "accounting");
      setSent(true);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const reset = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (next !== confirm) {
      setError(t.session.mismatch);
      return;
    }
    setBusy(true);
    try {
      await api.auth.resetWithCode(login.trim(), code.trim(), next);
      setDone(true);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const back = (
    <button
      type="button"
      onClick={onBack}
      className="block w-full text-center text-[0.82rem] text-ink-400 hover:text-navy-900 dark:hover:text-neutral-100"
    >
      {t.session.forgotBack}
    </button>
  );

  return (
    <Card
      eyebrow={`REGIDESO NK · ${t.accounting.title}`}
      heading={t.session.forgotTitle}
      intro={t.session.forgotIntro}
    >
      {done ? (
        <div className="space-y-4">
          <Alert tone="success">{t.session.resetDone}</Alert>
          <Button onClick={onBack} className="w-full">
            {t.login.submit}
          </Button>
        </div>
      ) : sent ? (
        <form onSubmit={reset} className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <Alert tone="success">{t.session.forgotSent}</Alert>
          <p className="text-[0.8rem] leading-relaxed text-ink-400">{t.session.resetCodeHint}</p>
          <Field label={t.session.resetCode}>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              className="tnum max-w-[180px] tracking-[0.3em]"
              required
              autoFocus
            />
          </Field>
          <Field label={t.session.next} hint={t.session.rules}>
            <Input
              type="password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
              autoComplete="new-password"
              required
            />
          </Field>
          <Field label={t.session.confirm}>
            <Input
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
              required
            />
          </Field>
          <Button type="submit" loading={busy} className="w-full">
            {t.session.resetSubmit}
          </Button>
          {back}
        </form>
      ) : (
        <form onSubmit={request} className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <Field label={t.login.username}>
            <Input
              value={login}
              onChange={(event) => setLogin(event.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              autoFocus
            />
          </Field>
          <Button type="submit" loading={busy} className="w-full">
            {t.session.forgotSubmit}
          </Button>
          {back}
        </form>
      )}
    </Card>
  );
}

/** Ouverture d'un lien de réinitialisation reçu par courriel. */
export function ResetPassword({ token }: { token: string }) {
  const { t } = useAppI18n();
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (next !== confirm) {
      setError(t.session.mismatch);
      return;
    }
    setBusy(true);
    try {
      await api.auth.reset(token, next);
      setDone(true);
      window.history.replaceState(null, "", window.location.pathname);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Card
        eyebrow={`REGIDESO NK · ${t.accounting.title}`}
        heading={t.session.resetTitle}
        intro={t.session.resetIntro}
      >
        <div className="space-y-4">
          <Alert tone="success">{t.session.resetDone}</Alert>
          <Button
            className="w-full"
            onClick={() => {
              window.location.href = window.location.pathname;
            }}
          >
            {t.login.submit}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card
      eyebrow={`REGIDESO NK · ${t.accounting.title}`}
      heading={t.session.resetTitle}
      intro={t.session.resetIntro}
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label={t.session.next} hint={t.session.rules}>
          <Input
            type="password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
            autoComplete="new-password"
            required
            autoFocus
          />
        </Field>
        <Field label={t.session.confirm}>
          <Input
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            required
          />
        </Field>
        <Button type="submit" loading={busy} className="w-full">
          {t.session.resetSubmit}
        </Button>
      </form>
    </Card>
  );
}
