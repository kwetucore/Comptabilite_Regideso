import { useState } from "react";
import { api } from "../api";
import { errorText } from "../errors";
import { useAppI18n } from "../i18n";
import { useSession } from "../session";
import { Alert, Button, Field, Input } from "../ui";
import BrandMark from "../../components/BrandMark";

/** Formulaire de changement de mot de passe, réutilisé par la page Sécurité. */
export function ChangePasswordCard({ onDone }: { onDone?: () => void }) {
  const { t } = useAppI18n();
  const { user, applyUser } = useSession();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setDone(false);
    if (next !== confirm) {
      setError(t.session.mismatch);
      return;
    }
    setBusy(true);
    try {
      const updated = await api.auth.changePassword(current, next);
      applyUser(updated);
      setCurrent("");
      setNext("");
      setConfirm("");
      setDone(true);
      onDone?.();
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-[440px] space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      {done && <Alert tone="success">{t.session.changed}</Alert>}
      {user?.mustChangePassword && <Alert tone="warning">{t.session.temporary}</Alert>}

      <Field label={t.session.current}>
        <Input
          type="password"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
          autoComplete="current-password"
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
      <Button type="submit" loading={busy}>
        {t.session.change}
      </Button>
    </form>
  );
}

/** Écran plein affiché tant que le mot de passe temporaire n'a pas été remplacé. */
export default function PasswordGate() {
  const { t } = useAppI18n();
  const { logout, user } = useSession();

  return (
    <div className="flex min-h-screen items-center justify-center bg-sand-50 px-5 py-12">
      <div className="w-full max-w-[500px] overflow-hidden rounded-lg border border-line bg-white">
        <div className="border-b border-line bg-[#FAFBFD] px-6 py-5">
          <div className="mb-3 flex items-center gap-3">
            <BrandMark size="sm" />
            <p className="eyebrow text-water-600">REGIDESO NK</p>
          </div>
          <h1 className="text-[1.35rem] font-semibold text-ink-900">{t.session.changeTitle}</h1>
          <p className="mt-1.5 text-[0.84rem] leading-relaxed text-ink-600">{t.session.changeIntro}</p>
          {user && (
            <p className="mt-1 text-[0.78rem] text-ink-400">
              {user.fullName} · {t.roles[user.role]}
            </p>
          )}
        </div>
        <div className="px-6 py-6">
          <ChangePasswordCard />
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-5 text-[0.8rem] text-ink-400 hover:text-ink-900"
          >
            {t.nav.logout}
          </button>
        </div>
      </div>
    </div>
  );
}
