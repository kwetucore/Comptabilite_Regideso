import { useCallback, useEffect, useState } from "react";
import { api } from "../../app/api";
import type { Site, UserAccount } from "../../app/api";
import { errorText } from "../../app/errors";
import { date, initials, timeOfDay } from "../../app/format";
import { useAppI18n } from "../../app/i18n";
import { useToast } from "../../app/toast";
import { Alert, Badge, Button, Card, Field, Input, Modal, PageTitle, Select, Table } from "../../app/ui";
import { downloadReportAsWord } from "../../app/report";

/** Rôles proposés à l'administrateur (cf. domain/Role.java). */
const ROLES = [
  "ADMIN",
  "DIRECTEUR",
  "CAISSIER",
  "CHEF_AGENCE",
  "CHEF_RECETTES",
  "FINANCE",
  "COORDINATEUR_FINANCE",
] as const;

/** Ces rôles sont rattachés à un site de service. */
const SITE_ROLES = ["CAISSIER", "CHEF_AGENCE"];

type EditForm = {
  fullName: string;
  email: string;
  role: string;
  siteId: string;
  active: boolean;
  password: string;
};

type CreateForm = {
  username: string;
  fullName: string;
  email: string;
  role: string;
  siteId: string;
  active: boolean;
  password: string;
};

const emptyForm: EditForm = {
  fullName: "",
  email: "",
  role: "CAISSIER",
  siteId: "",
  active: true,
  password: "",
};

const emptyCreateForm: CreateForm = {
  username: "",
  fullName: "",
  email: "",
  role: "CAISSIER",
  siteId: "",
  active: true,
  password: "",
};

/** Bouton d'action compact : le libellé reste accessible par le titre. */
function ActionIcon({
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
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-ink-400 transition hover:border-line hover:bg-sand-50 disabled:cursor-not-allowed disabled:opacity-40 ${
        danger ? "hover:text-danger-600" : "hover:text-ink-900"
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

/**
 * Administration des comptes agents : l'administrateur consulte la liste et
 * modifie le profil (nom, courriel, rôle, site, activation, mot de passe
 * temporaire), déverrouille un compte ou réinitialise ses accès.
 */
export default function Users({
  sites,
  siteId,
  onSitesChange,
}: {
  sites: Site[];
  siteId?: string;
  onSitesChange?: (updater: (prev: Site[]) => Site[]) => void;
}) {
  const { t, lang } = useAppI18n();
  const toast = useToast();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<UserAccount | null>(null);
  const [form, setForm] = useState<EditForm>(emptyForm);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState<CreateForm>(emptyCreateForm);
  const [siteOpen, setSiteOpen] = useState(false);
  const [siteForm, setSiteForm] = useState({ code: "", name: "", address: "", phone: "" });
  const [siteBusy, setSiteBusy] = useState(false);
  const [pending, setPending] = useState<{
    kind: "password" | "totp" | "deactivate";
    user: UserAccount;
    title: string;
    message: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFailure("");
    try {
      setUsers(await api.admin.users());
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (notice) {
      toast.success(notice);
      setNotice("");
    }
  }, [notice, toast]);

  const openEdit = (user: UserAccount) => {
    setNotice("");
    setFailure("");
    setEditing(user);
    setForm({
      fullName: user.fullName ?? "",
      email: user.email ?? "",
      role: user.role,
      siteId: user.siteId ?? "",
      active: user.active,
      password: "",
    });
  };

  const needsSite = SITE_ROLES.includes(form.role);
  const createNeedsSite = SITE_ROLES.includes(createForm.role);

  const openCreate = () => {
    setNotice("");
    setFailure("");
    setCreateForm(emptyCreateForm);
    setCreating(true);
  };

  const openSite = () => {
    setNotice("");
    setFailure("");
    setSiteForm({ code: "", name: "", address: "", phone: "" });
    setSiteOpen(true);
  };

  const saveSite = async (event: React.FormEvent) => {
    event.preventDefault();
    setSiteBusy(true);
    setFailure("");
    try {
      const created = await api.admin.createSite({
        code: siteForm.code.trim(),
        name: siteForm.name.trim(),
        address: siteForm.address.trim() || undefined,
        phone: siteForm.phone.trim() || undefined,
      });
      onSitesChange?.((prev) => [...prev, created]);
      setSiteOpen(false);
      setNotice(t.admin.siteSaved);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setSiteBusy(false);
    }
  };

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const created = await api.admin.createUser({
        username: createForm.username.trim(),
        fullName: createForm.fullName,
        email: createForm.email.trim() || null,
        role: createForm.role,
        siteId: createForm.siteId || null,
        password: createForm.password.trim() || null,
        active: createForm.active,
      });
      setUsers((current) => [created, ...current]);
      setCreating(false);
      setNotice(t.admin.userSaved);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  // Le sélecteur de site de l'en-tête restreint la liste aux comptes du site.
  const visible = siteId ? users.filter((row) => row.siteId === siteId) : users;

  const downloadText = (name: string, content: string, type = "text/csv;charset=utf-8") => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  };

  const csvEscape = (value: unknown) => {
    const text = String(value ?? "");
    return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  const exportCsv = () => {
    const header = [
      t.admin.username,
      t.admin.fullName,
      t.admin.role,
      t.common.site,
      t.common.status,
      t.admin.lastLogin,
    ];
    const lines = visible.map((row) => [
      row.username,
      row.fullName,
      t.roles[row.role as keyof typeof t.roles] ?? row.role,
      row.siteName ?? "",
      row.active ? t.common.active : t.accounting.inactive,
      row.lastLoginAt ? `${date(row.lastLoginAt, lang)} ${timeOfDay(row.lastLoginAt, lang)}` : "",
    ]);
    const content = [header, ...lines].map((row) => row.map(csvEscape).join(";")).join("\r\n");
    downloadText(`utilisateurs-${new Date().toISOString().slice(0, 10)}.csv`, "\uFEFF" + content);
  };

  const exportReport = async () => {
    setBusy(true);
    setFailure("");
    try {
      await downloadReportAsWord({
        title: t.admin.users,
        subtitle: t.admin.usersHint,
        summary: [{ label: t.admin.users, value: String(visible.length) }],
        columns: [
          { header: t.admin.username, weight: 22 },
          { header: t.admin.fullName, weight: 20 },
          { header: t.admin.role, weight: 18 },
          { header: t.common.site, weight: 14 },
          { header: t.common.status, weight: 12 },
          { header: t.admin.lastLogin, weight: 14 },
        ],
        rows: visible.map((row) => [
          row.username,
          row.fullName,
          t.roles[row.role as keyof typeof t.roles] ?? row.role,
          row.siteName ?? "—",
          row.active ? t.common.active : t.accounting.inactive,
          row.lastLoginAt ? `${date(row.lastLoginAt, lang)} ${timeOfDay(row.lastLoginAt, lang)}` : "—",
        ]),
        filename: `utilisateurs-${new Date().toISOString().slice(0, 10)}.docx`,
      });
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setFailure("");
    try {
      const updated = await api.admin.updateUser(editing.id, {
        username: editing.username,
        fullName: form.fullName,
        email: form.email.trim() || null,
        role: form.role,
        siteId: form.siteId || null,
        active: form.active,
        password: form.password.trim() || null,
      });
      setUsers((current) => current.map((row) => (row.id === updated.id ? updated : row)));
      setEditing(null);
      setNotice(t.admin.userSaved);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const unlock = async (user: UserAccount) => {
    setBusy(true);
    setFailure("");
    try {
      const updated = await api.admin.unlockUser(user.id);
      setUsers((current) => current.map((row) => (row.id === updated.id ? updated : row)));
      setNotice(t.admin.userSaved);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const confirmResetPassword = (user: UserAccount) => {
    setFailure("");
    setPending({
      kind: "password",
      user,
      title: t.admin.resetPassword,
      message: t.admin.resetConfirm,
    });
  };

  const confirmResetTotp = (user: UserAccount) => {
    setFailure("");
    setPending({
      kind: "totp",
      user,
      title: t.admin.resetTotp,
      message: t.admin.resetTotpConfirm,
    });
  };

  const confirmDeactivate = (user: UserAccount) => {
    setFailure("");
    setPending({
      kind: "deactivate",
      user,
      title: t.admin.deactivate,
      message: t.admin.deactivateConfirm,
    });
  };

  const runPending = async () => {
    if (!pending) return;
    const { kind, user } = pending;
    setBusy(true);
    setFailure("");
    try {
      if (kind === "password") {
        const updated = await api.admin.resetUserPassword(user.id);
        setUsers((current) => current.map((row) => (row.id === updated.id ? updated : row)));
      } else if (kind === "totp") {
        const updated = await api.admin.resetUserTotp(user.id);
        setUsers((current) => current.map((row) => (row.id === updated.id ? updated : row)));
      } else {
        await api.admin.deactivateUser(user.id);
        setUsers((current) =>
          current.map((row) => (row.id === user.id ? { ...row, active: false } : row)),
        );
      }
      setPending(null);
      setNotice(t.admin.userSaved);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageTitle
        title={t.admin.users}
        subtitle={t.admin.usersHint}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={exportCsv}>
              {t.admin.export}
            </Button>
            <Button variant="secondary" size="sm" loading={busy} onClick={() => void exportReport()}>
              {t.admin.auditReport}
            </Button>
            <Button variant="secondary" size="sm" loading={loading} onClick={() => void load()}>
              {t.common.refresh}
            </Button>
            {!siteId && (
              <Button variant="secondary" size="sm" onClick={openSite}>
                {t.admin.newSite}
              </Button>
            )}
            <Button size="sm" onClick={openCreate}>
              {t.admin.newUser}
            </Button>
          </div>
        }
      />

      {failure && <Alert tone="danger">{failure}</Alert>}

      <Card bodyClassName="pt-2">
        <Table
          rows={visible}
          keyOf={(row) => row.id}
          loading={loading}
          empty={siteId ? t.admin.usersNoSite : t.common.empty}
          minWidth="min-w-[880px]"
          columns={[
            {
              header: t.admin.username,
              cell: (row) => (
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-water-50 text-[0.7rem] font-semibold text-water-600"
                  >
                    {initials(row.fullName || row.username)}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <p className="font-medium whitespace-nowrap text-ink-900">{row.fullName}</p>
                    <p className="mt-0.5 text-[0.76rem] whitespace-nowrap text-ink-400">
                      <span className="code-id">{row.username}</span>
                      {row.email ? <span> · {row.email}</span> : null}
                    </p>
                  </div>
                </div>
              ),
            },
            {
              header: t.admin.role,
              cell: (row) => (
                <span className="whitespace-nowrap text-ink-700">
                  {t.roles[row.role as keyof typeof t.roles] ?? row.role}
                </span>
              ),
            },
            {
              header: t.common.site,
              cell: (row) => <span className="whitespace-nowrap text-ink-600">{row.siteName ?? "—"}</span>,
            },
            {
              header: t.common.status,
              cell: (row) => (
                <div className="flex flex-wrap gap-1">
                  {row.active ? (
                    <Badge tone="success">{t.common.active}</Badge>
                  ) : (
                    <Badge tone="neutral">{t.accounting.inactive}</Badge>
                  )}
                  {row.locked && <Badge tone="danger">{t.admin.locked}</Badge>}
                  {row.mustChangePassword && <Badge tone="warning">{t.admin.mustChange}</Badge>}
                  {row.totpEnabled && <Badge tone="water">{t.admin.totp}</Badge>}
                </div>
              ),
            },
            {
              header: t.admin.lastLogin,
              cell: (row) =>
                row.lastLoginAt ? (
                  <div className="leading-tight whitespace-nowrap">
                    <span className="block tnum text-ink-700">{date(row.lastLoginAt, lang)}</span>
                    <span className="block text-[0.74rem] tnum text-ink-400">
                      {timeOfDay(row.lastLoginAt, lang)}
                    </span>
                  </div>
                ) : (
                  <span className="text-ink-400">—</span>
                ),
            },
            {
              header: t.common.actions,
              align: "right",
              cell: (row) => (
                <div className="flex items-center justify-end gap-0.5">
                  <ActionIcon label={t.admin.edit} onClick={() => openEdit(row)}>
                    <path d="M4 20h4L18 10a2.83 2.83 0 0 0-4-4L4 16v4Z" />
                    <path d="m13.5 6.5 4 4" />
                  </ActionIcon>
                  {row.locked && (
                    <ActionIcon label={t.admin.unlock} disabled={busy} onClick={() => void unlock(row)}>
                      <rect x="5" y="10" width="14" height="10" rx="2" />
                      <path d="M8 10V7a4 4 0 0 1 7.5-2" />
                    </ActionIcon>
                  )}
                  <ActionIcon
                    label={t.admin.resetPassword}
                    disabled={busy}
                    onClick={() => confirmResetPassword(row)}
                  >
                    <circle cx="8" cy="15" r="3.5" />
                    <path d="m10.6 12.4 7.4-7.4M15 5l3 3M12.5 7.5l2.5 2.5" />
                  </ActionIcon>
                  {row.totpEnabled && (
                    <ActionIcon
                      label={t.admin.resetTotp}
                      disabled={busy}
                      onClick={() => confirmResetTotp(row)}
                    >
                      <rect x="5" y="10" width="14" height="10" rx="2" />
                      <path d="M8 10V7a4 4 0 0 1 7.5-2" />
                      <path d="m4 3 16 18" />
                    </ActionIcon>
                  )}
                  {row.active && (
                    <ActionIcon
                      label={t.admin.deactivate}
                      danger
                      disabled={busy}
                      onClick={() => confirmDeactivate(row)}
                    >
                      <path d="M12 3v8" />
                      <path d="M6.3 6.3a8 8 0 1 0 11.4 0" />
                    </ActionIcon>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={editing !== null}
        title={t.admin.editTitle}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" form="user-profile-form" loading={busy}>
              {t.common.save}
            </Button>
          </>
        }
      >
        <form id="user-profile-form" onSubmit={save} className="space-y-4">
          {failure && <Alert tone="danger">{failure}</Alert>}

          <Field label={t.admin.username}>
            <Input value={editing?.username ?? ""} readOnly disabled />
          </Field>

          <Field label={t.admin.fullName}>
            <Input
              value={form.fullName}
              onChange={(event) => setForm({ ...form, fullName: event.target.value })}
              required
            />
          </Field>

          <Field label={t.admin.email} hint={t.login.username}>
            <Input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.admin.role}>
              <Select
                value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value })}
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {t.roles[role]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={t.common.site} hint={needsSite ? undefined : t.admin.siteHint}>
              <Select
                value={form.siteId}
                onChange={(event) => setForm({ ...form, siteId: event.target.value })}
                required={needsSite}
              >
                <option value="">—</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.code} · {site.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label={t.admin.password} hint={t.admin.passwordKeep}>
            <Input
              type="password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              autoComplete="new-password"
            />
          </Field>

          <label className="flex items-center gap-2 text-[0.86rem] text-ink-600">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) => setForm({ ...form, active: event.target.checked })}
            />
            {t.admin.active}
          </label>
        </form>
      </Modal>

      <Modal
        open={creating}
        title={t.admin.newUserTitle}
        onClose={() => {
          if (!busy) setCreating(false);
        }}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setCreating(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" form="user-create-form" loading={busy}>
              {t.common.save}
            </Button>
          </>
        }
      >
        <form id="user-create-form" onSubmit={create} className="space-y-4">
          {failure && <Alert tone="danger">{failure}</Alert>}

          <Field label={t.admin.username}>
            <Input
              value={createForm.username}
              onChange={(event) => setCreateForm({ ...createForm, username: event.target.value })}
              required
              autoComplete="off"
              spellCheck={false}
            />
          </Field>

          <Field label={t.admin.fullName}>
            <Input
              value={createForm.fullName}
              onChange={(event) => setCreateForm({ ...createForm, fullName: event.target.value })}
              required
            />
          </Field>

          <Field label={t.admin.email} hint={t.login.username}>
            <Input
              type="email"
              value={createForm.email}
              onChange={(event) => setCreateForm({ ...createForm, email: event.target.value })}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.admin.role}>
              <Select
                value={createForm.role}
                onChange={(event) => setCreateForm({ ...createForm, role: event.target.value })}
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {t.roles[role]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label={t.common.site} hint={createNeedsSite ? undefined : t.admin.siteHint}>
              <Select
                value={createForm.siteId}
                onChange={(event) => setCreateForm({ ...createForm, siteId: event.target.value })}
                required={createNeedsSite}
              >
                <option value="">—</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.code} · {site.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label={t.admin.password} hint={t.admin.passwordGenerated}>
            <Input
              type="password"
              value={createForm.password}
              onChange={(event) => setCreateForm({ ...createForm, password: event.target.value })}
              autoComplete="new-password"
            />
          </Field>

          <label className="flex items-center gap-2 text-[0.86rem] text-ink-600">
            <input
              type="checkbox"
              checked={createForm.active}
              onChange={(event) => setCreateForm({ ...createForm, active: event.target.checked })}
            />
            {t.admin.active}
          </label>
        </form>
      </Modal>

      <Modal
        open={pending !== null}
        title={pending?.title ?? ""}
        onClose={() => {
          if (!busy) setPending(null);
        }}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setPending(null)}>
              {t.common.cancel}
            </Button>
            <Button
              variant={pending?.kind === "deactivate" ? "danger" : "primary"}
              loading={busy}
              onClick={() => void runPending()}
            >
              {pending?.title ?? t.common.confirm}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-[0.88rem] leading-relaxed text-ink-600">{pending?.message}</p>
          {pending && (
            <div className="flex items-center gap-2.5 rounded-md border border-line bg-sand-50 px-3 py-2.5">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-water-50 text-[0.65rem] font-semibold text-water-600"
              >
                {initials(pending.user.fullName || pending.user.username)}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[0.83rem] font-medium text-ink-900">
                  {pending.user.fullName}
                </p>
                <p className="truncate text-[0.75rem] text-ink-400">
                  <span className="code-id">{pending.user.username}</span>
                  {pending.user.email ? <span> · {pending.user.email}</span> : null}
                </p>
              </div>
            </div>
          )}
          {failure && <Alert tone="danger">{failure}</Alert>}
        </div>
      </Modal>

      <Modal
        open={siteOpen}
        title={t.admin.newSite}
        onClose={() => {
          if (!siteBusy) setSiteOpen(false);
        }}
        footer={
          <>
            <Button variant="secondary" disabled={siteBusy} onClick={() => setSiteOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" form="site-create-form" loading={siteBusy}>
              {t.common.save}
            </Button>
          </>
        }
      >
        <form id="site-create-form" onSubmit={saveSite} className="space-y-4">
          {failure && <Alert tone="danger">{failure}</Alert>}
          <Field label={t.admin.siteCode}>
            <Input
              value={siteForm.code}
              onChange={(event) => setSiteForm({ ...siteForm, code: event.target.value })}
              required
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
          <Field label={t.admin.siteName}>
            <Input
              value={siteForm.name}
              onChange={(event) => setSiteForm({ ...siteForm, name: event.target.value })}
              required
            />
          </Field>
          <Field label={t.admin.siteAddress}>
            <Input
              value={siteForm.address}
              onChange={(event) => setSiteForm({ ...siteForm, address: event.target.value })}
            />
          </Field>
          <Field label={t.admin.sitePhone}>
            <Input
              value={siteForm.phone}
              onChange={(event) => setSiteForm({ ...siteForm, phone: event.target.value })}
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
