import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../app/api";
import type {
  ApprovalItem,
  CollabContact,
  CollabMessage,
  CollabNotification,
} from "../../app/api";
import { errorText } from "../../app/errors";
import { date, dateTime, initials, timeOfDay } from "../../app/format";
import { useAppI18n } from "../../app/i18n";
import { useSession } from "../../app/session";
import { Alert, Badge, Button, Card, Field, Input, Modal, PageTitle, Table } from "../../app/ui";
import { notificationText } from "../i18nData";

const STATUS_TONE = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
} as const;

const STATUS_LABEL = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
} as const;

/**
 * Demandes soumises à approbation. Chacun voit ses propres demandes ; un rôle
 * supérieur voit en plus celles qu'il doit trancher (le serveur tranche le
 * droit de décision, jamais le navigateur).
 */
export function Approvals() {
  const { t, lang } = useAppI18n();
  const { user } = useSession();
  const [rows, setRows] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ title: "", detail: "" });
  const [deciding, setDeciding] = useState<{ row: ApprovalItem; approved: boolean } | null>(null);
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    setFailure("");
    try {
      setRows(await api.collab.approvals());
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const created = await api.collab.requestApproval({
        title: form.title,
        detail: form.detail.trim() || null,
      });
      setRows((current) => [created, ...current]);
      setForm({ title: "", detail: "" });
      setFormOpen(false);
      setNotice(t.collab.requestSaved);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const decide = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!deciding) return;
    setBusy(true);
    setFailure("");
    try {
      const updated = await api.collab.decideApproval(deciding.row.id, {
        approved: deciding.approved,
        note: note.trim() || null,
      });
      setRows((current) => current.map((row) => (row.id === updated.id ? updated : row)));
      setDeciding(null);
      setNote("");
      setNotice(t.collab.approvalSaved);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const filteredRows =
    filter === "ALL" ? rows : rows.filter((row) => row.status === filter);
  const countOf = (status: "PENDING" | "APPROVED" | "REJECTED") =>
    rows.filter((row) => row.status === status).length;
  const filterChips: { key: "ALL" | "PENDING" | "APPROVED" | "REJECTED"; label: string; count: number }[] = [
    { key: "ALL", label: t.common.all, count: rows.length },
    { key: "PENDING", label: t.collab.pending, count: countOf("PENDING") },
    { key: "APPROVED", label: t.collab.approved, count: countOf("APPROVED") },
    { key: "REJECTED", label: t.collab.rejected, count: countOf("REJECTED") },
  ];

  return (
    <div className="space-y-5">
      {failure && <Alert tone="danger">{failure}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <Card
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" loading={loading} onClick={() => void load()}>
              {t.common.refresh}
            </Button>
            <Button size="sm" onClick={() => setFormOpen(true)}>
              {t.collab.newRequest}
            </Button>
          </div>
        }
        bodyClassName="pt-2"
      >
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {filterChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilter(chip.key)}
              aria-pressed={filter === chip.key}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.74rem] font-medium transition ${
                filter === chip.key
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-line bg-white text-ink-600 hover:bg-sand-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
              }`}
            >
              {chip.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[0.66rem] tabular-nums ${
                  filter === chip.key
                    ? "bg-white/20 text-white"
                    : "bg-sand-100 text-ink-500 dark:bg-neutral-800 dark:text-neutral-400"
                }`}
              >
                {chip.count}
              </span>
            </button>
          ))}
        </div>
        <Table
          rows={filteredRows}
          keyOf={(row) => row.id}
          loading={loading}
          empty={t.common.empty}
          columns={[
            {
              header: t.collab.requestTitle,
              cell: (row) => (
                <div>
                  <p className="font-medium text-ink-900">{row.title}</p>
                  {row.detail && <p className="mt-0.5 text-[0.8rem] text-ink-600">{row.detail}</p>}
                  {row.decisionNote && (
                    <p className="mt-1 text-[0.78rem] text-ink-400">
                      {t.collab.decisionNote} : {row.decisionNote}
                    </p>
                  )}
                </div>
              ),
            },
            {
              header: t.collab.requestedBy,
              cell: (row) => (
                <div>
                  <p>{row.createdByName}</p>
                  <p className="text-[0.78rem] text-ink-400">
                    {t.roles[row.createdByRole as keyof typeof t.roles] ?? row.createdByRole}
                  </p>
                </div>
              ),
            },
            { header: t.common.date, cell: (row) => dateTime(row.createdAt, lang) },
            {
              header: t.common.status,
              cell: (row) => (
                <div>
                  <Badge tone={STATUS_TONE[row.status]}>{t.collab[STATUS_LABEL[row.status]]}</Badge>
                  {row.decidedByName && (
                    <p className="mt-1 text-[0.75rem] text-ink-400">{row.decidedByName}</p>
                  )}
                </div>
              ),
            },
            {
              header: t.common.actions,
              align: "right",
              cell: (row) =>
                row.canDecide ? (
                  <div className="flex justify-end gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => {
                        setDeciding({ row, approved: true });
                        setNote("");
                      }}
                    >
                      {t.collab.approve}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => {
                        setDeciding({ row, approved: false });
                        setNote("");
                      }}
                    >
                      {t.collab.reject}
                    </Button>
                  </div>
                ) : (
                  <span className="text-[0.78rem] text-ink-400">
                    {row.status === "PENDING"
                      ? user && row.createdBy === user.id
                        ? t.collab.awaiting
                        : t.common.empty
                      : "—"}
                  </span>
                ),
            },
          ]}
        />
      </Card>

      <Modal
        open={formOpen}
        title={t.collab.newRequestTitle}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" form="approval-form" loading={busy}>
              {t.collab.submit}
            </Button>
          </>
        }
      >
        <form id="approval-form" onSubmit={submit} className="space-y-4">
          <Field label={t.collab.requestTitle}>
            <Input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              maxLength={160}
              required
              autoFocus
            />
          </Field>
          <Field label={t.collab.requestDetail}>
            <textarea
              value={form.detail}
              onChange={(event) => setForm({ ...form, detail: event.target.value })}
              rows={4}
              className="w-full rounded-md border border-line bg-white px-3 py-2 text-[0.88rem] text-ink-900 outline-none focus-visible:border-water-600 dark:bg-neutral-900 dark:text-neutral-100 dark:border-neutral-700"
            />
          </Field>
        </form>
      </Modal>

      <Modal
        open={deciding !== null}
        title={deciding?.approved ? t.collab.approve : t.collab.reject}
        onClose={() => setDeciding(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeciding(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" form="decision-form" loading={busy}>
              {deciding?.approved ? t.collab.approve : t.collab.reject}
            </Button>
          </>
        }
      >
        <form id="decision-form" onSubmit={decide} className="space-y-4">
          <p className="text-[0.88rem] text-ink-600">{deciding?.row.title}</p>
          <Field label={t.collab.decisionNote}>
            <Input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}

/**
 * Messagerie interne : liste des correspondants à gauche, conversation à
 * droite. L'ouverture d'une conversation marque les messages reçus comme lus.
 */
export function Messages() {
  const { t, lang } = useAppI18n();
  const { user } = useSession();
  const [contacts, setContacts] = useState<CollabContact[]>([]);
  const [conversations, setConversations] = useState<CollabMessage[]>([]);
  const [activeId, setActiveId] = useState("");
  const [thread, setThread] = useState<CollabMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [query, setQuery] = useState("");
  const bottom = useRef<HTMLDivElement | null>(null);

  const open = useCallback(
    async (contactId: string) => {
      setActiveId(contactId);
      setFailure("");
      try {
        const messages = await api.collab.thread(contactId);
        setThread(messages);
        setConversations(await api.collab.conversations());
      } catch (error) {
        setFailure(errorText(error, t));
      }
    },
    [t],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setFailure("");
    try {
      const [people, recent] = await Promise.all([api.collab.contacts(), api.collab.conversations()]);
      setContacts(people);
      setConversations(recent);
      const first = recent[0]
        ? recent[0].senderId === user?.id
          ? recent[0].recipientId
          : recent[0].senderId
        : people[0]?.id;
      if (first && !activeId) {
        await open(first);
      }
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setLoading(false);
    }
  }, [activeId, open, t, user?.id]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeId) return;
    const timer = setInterval(() => {
      void (async () => {
        try {
          setThread(await api.collab.thread(activeId));
          setConversations(await api.collab.conversations());
        } catch {
          // ignore transient polling errors
        }
      })();
    }, 8000);
    return () => clearInterval(timer);
  }, [activeId]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [thread]);

  const lastOf = (contactId: string) =>
    conversations.find(
      (message) => message.senderId === contactId || message.recipientId === contactId,
    );

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeId || !draft.trim()) return;
    setBusy(true);
    setFailure("");
    try {
      await api.collab.sendMessage({ toUserId: activeId, body: draft.trim() });
      setDraft("");
      setThread(await api.collab.thread(activeId));
      setConversations(await api.collab.conversations());
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const active = contacts.find((contact) => contact.id === activeId);
  const needle = query.trim().toLowerCase();
  const visibleContacts = contacts.filter((contact) => {
    if (!needle) return true;
    const role = t.roles[contact.role as keyof typeof t.roles] ?? contact.role;
    return [contact.fullName, contact.username, role, contact.siteName]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLowerCase().includes(needle));
  });

  return (
    <div className="space-y-5">
      <PageTitle
        title={t.collab.messages}
        subtitle={t.collab.messagesHint}
        actions={
          <Button variant="secondary" size="sm" loading={loading} onClick={() => void load()}>
            {t.common.refresh}
          </Button>
        }
      />

      {failure && <Alert tone="danger">{failure}</Alert>}

      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <section className="flex flex-col overflow-hidden rounded-lg border border-line bg-white dark:bg-neutral-900 dark:border-neutral-800 lg:h-[600px]">
          <div className="border-b border-line px-4 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[0.95rem] font-semibold text-ink-900">{t.collab.contacts}</h2>
              <span className="text-[0.72rem] font-medium tabular-nums text-ink-400">
                {visibleContacts.length}
              </span>
            </div>
            <div className="relative mt-2.5">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-400"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4 4" />
              </svg>
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.collab.searchContacts}
                aria-label={t.collab.searchContacts}
                className="py-1.5 pl-8 text-[0.82rem]"
              />
            </div>
          </div>
          <ul className="flex-1 divide-y divide-line/60 overflow-y-auto">
            {loading && contacts.length === 0 && (
              <li className="space-y-2 p-3">
                {[0, 1, 2, 3].map((line) => (
                  <div key={line} className="h-12 animate-pulse rounded bg-sand-100/70" />
                ))}
              </li>
            )}
            {!loading && visibleContacts.length === 0 && (
              <li className="px-4 py-8 text-center text-[0.82rem] text-ink-400">
                {contacts.length === 0 ? t.common.empty : t.collab.noContactMatch}
              </li>
            )}
            {visibleContacts.map((contact) => {
              const last = lastOf(contact.id);
              const unread = last != null && last.recipientId === user?.id && !last.read;
              const current = contact.id === activeId;
              return (
                <li key={contact.id}>
                  <button
                    type="button"
                    onClick={() => void open(contact.id)}
                    aria-current={current ? "true" : undefined}
                    className={`flex w-full gap-2.5 border-l-2 px-3.5 py-2.5 text-left transition-colors ${
                      current
                        ? "border-water-600 bg-water-50/60"
                        : "border-transparent hover:bg-[#F7F9FC] dark:bg-neutral-800"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[0.68rem] font-semibold ring-1 ${
                        current
                          ? "bg-white text-water-600 ring-water-100"
                          : "bg-sand-50 text-ink-600 ring-line"
                      }`}
                    >
                      {initials(contact.fullName)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span
                          className={`min-w-0 flex-1 truncate text-[0.85rem] text-ink-900 ${
                            unread ? "font-semibold" : "font-medium"
                          }`}
                        >
                          {contact.fullName}
                        </span>
                        {last && (
                          <span className="shrink-0 text-[0.66rem] text-ink-400">
                            {timeOfDay(last.sentAt, lang)}
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-[0.72rem] text-ink-400">
                        {t.roles[contact.role as keyof typeof t.roles] ?? contact.role}
                        {contact.siteName ? ` · ${contact.siteName}` : ""}
                      </span>
                      {last && (
                        <span className="mt-0.5 flex items-center gap-1.5">
                          <span
                            className={`min-w-0 flex-1 truncate text-[0.74rem] ${
                              unread ? "font-medium text-ink-600" : "text-ink-400"
                            }`}
                          >
                            {last.senderId === user?.id ? `${t.collab.send} : ` : ""}
                            {last.body}
                          </span>
                          {unread && (
                            <span
                              aria-label={t.collab.unread}
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-water-600"
                            />
                          )}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="flex flex-col overflow-hidden rounded-lg border border-line bg-white dark:bg-neutral-900 dark:border-neutral-800 lg:h-[600px]">
          {active ? (
            <>
              <header className="flex items-center gap-3 border-b border-line bg-[#FAFBFD] px-4 py-3 dark:bg-neutral-800 dark:border-neutral-800">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-water-50 text-[0.72rem] font-semibold text-water-600 ring-1 ring-water-100"
                >
                  {initials(active.fullName)}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[0.92rem] font-semibold text-ink-900">
                    {active.fullName}
                  </h2>
                  <p className="mt-0.5 truncate text-[0.74rem] text-ink-400">
                    {t.roles[active.role as keyof typeof t.roles] ?? active.role}
                    {active.siteName ? ` · ${active.siteName}` : ""}
                  </p>
                </div>
              </header>

              <div className="flex-1 space-y-2 overflow-y-auto bg-[#FBFCFE] dark:bg-neutral-900 px-4 py-4 dark:bg-neutral-900">
                {thread.length === 0 && (
                  <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-7 w-7 text-ink-400/70"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 19.5l1.4-4.5A7.5 7.5 0 1 1 20 11.5Z" />
                    </svg>
                    <p className="text-[0.82rem] text-ink-400">{t.collab.noMessagesHint}</p>
                  </div>
                )}
                {thread.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-lg border px-3 py-2 text-[0.86rem] ${
                        message.mine
                          ? "rounded-br-sm border-water-100 bg-water-50 text-ink-900"
                          : "rounded-bl-sm border-line bg-white text-ink-900 dark:bg-neutral-800 dark:text-neutral-100"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{message.body}</p>
                      <p
                        className={`mt-1 text-[0.68rem] ${
                          message.mine ? "text-water-600/70" : "text-ink-400"
                        }`}
                        title={dateTime(message.sentAt, lang)}
                      >
                        {timeOfDay(message.sentAt, lang)}
                      </p>
                    </div>
                  </div>
                ))}
                <div ref={bottom} />
              </div>

              <form onSubmit={send} className="border-t border-line bg-white px-3 py-2.5 dark:bg-neutral-900 dark:border-neutral-800">
                <div className="flex items-end gap-2">
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder={t.collab.writeMessage}
                    aria-label={t.collab.writeMessage}
                    rows={1}
                    disabled={!activeId}
                    className="max-h-32 min-h-[42px] flex-1 resize-none rounded-md border border-line bg-white px-3 py-2.5 text-[0.86rem] leading-snug outline-none transition placeholder:text-ink-400 focus-visible:border-water-600 dark:bg-neutral-900 dark:text-neutral-100 dark:border-neutral-700"
                  />
                  <Button type="submit" loading={busy} disabled={!draft.trim()} className="h-[42px] shrink-0">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 12 20 4l-3.5 16-4.5-6-5-2Z" />
                    </svg>
                    {t.collab.send}
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex min-h-[360px] flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-7 w-7 text-ink-400/70"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 19.5l1.4-4.5A7.5 7.5 0 1 1 20 11.5Z" />
              </svg>
              <p className="text-[0.84rem] text-ink-400">{t.collab.selectConversation}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/**
 * Cloche de l'en-tête : demandes à traiter, messages et notifications non
 * lus. Les compteurs viennent du serveur, rafraîchis à l'ouverture.
 */
type NotificationKind = "approval" | "approved" | "rejected" | "message" | "other";

/** Les notifications sont écrites en français par le serveur ; le préfixe
 * donne le type et le suffixe (après le tiret cadratin) l'auteur. */
function parseNotification(text: string): {
  kind: NotificationKind;
  subject: string;
  actor: string | null;
} {
  if (text.startsWith("Nouveau message de ")) {
    return { kind: "message", subject: "", actor: text.slice("Nouveau message de ".length) };
  }
  const split = text.lastIndexOf(" — ");
  const actor = split > 0 ? text.slice(split + 3).trim() || null : null;
  const body = split > 0 ? text.slice(0, split) : text;
  const prefixes: [string, NotificationKind][] = [
    ["Demande à approuver : ", "approval"],
    ["Demande approuvée : ", "approved"],
    ["Demande refusée : ", "rejected"],
  ];
  for (const [prefix, kind] of prefixes) {
    if (body.startsWith(prefix)) {
      return { kind, subject: body.slice(prefix.length), actor };
    }
  }
  return { kind: "other", subject: text, actor };
}

const NOTIFICATION_TONE: Record<NotificationKind, string> = {
  approval: "bg-amber-50 text-amber-700 ring-amber-200/70",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-200/70",
  rejected: "bg-danger-50 text-danger-600 ring-red-200/80",
  message: "bg-water-50 text-water-600 ring-water-100",
  other: "bg-sand-50 text-ink-600 ring-line",
};

function NotificationGlyph({ kind }: { kind: NotificationKind }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "h-[15px] w-[15px]",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (kind === "approved") {
    return (
      <svg {...common}>
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    );
  }
  if (kind === "rejected") {
    return (
      <svg {...common}>
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    );
  }
  if (kind === "message") {
    return (
      <svg {...common}>
        <path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 19.5l1.4-4.5A7.5 7.5 0 1 1 20 11.5Z" />
      </svg>
    );
  }
  if (kind === "other") {
    return (
      <svg {...common}>
        <path d="M18 8.5a6 6 0 1 0-12 0c0 5.2-2 6.5-2 6.5h16s-2-1.3-2-6.5" />
        <path d="M10.3 19a2 2 0 0 0 3.4 0" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M9 12h6M9 16h6" />
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5" />
    </svg>
  );
}

/** Clé locale AAAA-MM-JJ, indépendante du fuseau du serveur. */
function dayKey(value: string | Date): string {
  const parsed = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(parsed.getTime())) return "";
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(
    parsed.getDate(),
  ).padStart(2, "0")}`;
}

export function NotificationBell({ onNavigate }: { onNavigate?: (tab: string) => void } = {}) {
  const { t, lang } = useAppI18n();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CollabNotification[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const refresh = useCallback(async () => {
    try {
      const summary = await api.collab.summary();
      setCount(
        summary.pendingApprovals + summary.unreadMessages + summary.unreadNotifications,
      );
    } catch {
      setCount(0);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  const show = async () => {
    setOpen(true);
    setFailure("");
    try {
      // On ne marque rien comme lu à l'ouverture : le bouton du pied de page
      // reste le seul geste qui éteint les pastilles.
      setItems(await api.collab.notifications());
    } catch (error) {
      setFailure(errorText(error, t));
    }
  };

  const markAll = async () => {
    setBusy(true);
    try {
      await api.collab.markNotificationsRead();
      setItems((current) => current.map((item) => ({ ...item, read: true })));
      await refresh();
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const unread = items.filter((item) => !item.read).length;
  const todayKey = dayKey(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = dayKey(yesterday);
  const groups: { key: string; label: string; rows: CollabNotification[] }[] = [];
  for (const item of items) {
    const key = dayKey(item.createdAt);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      group = {
        key,
        label:
          key === todayKey
            ? t.collab.today
            : key === yesterdayKey
              ? t.collab.yesterday
              : date(item.createdAt, lang),
        rows: [],
      };
      groups.push(group);
    }
    group.rows.push(item);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void show()}
        title={t.collab.notifications}
        aria-label={t.collab.notifications}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative flex h-8 w-8 items-center justify-center rounded-full text-ink-600 transition hover:bg-sand-50 hover:text-ink-900"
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
          <path d="M18 8.5a6 6 0 1 0-12 0c0 5.2-2 6.5-2 6.5h16s-2-1.3-2-6.5" />
          <path d="M10.3 19a2 2 0 0 0 3.4 0" />
        </svg>
        {count > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-600 px-1 text-[0.62rem] font-semibold text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      <Modal
        open={open}
        title={t.collab.notifications}
        onClose={() => setOpen(false)}
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="text-[0.74rem] font-medium text-ink-400">
              {unread > 0 ? `${unread} ${t.collab.unread}` : t.collab.allRead}
            </span>
            <Button
              variant="secondary"
              size="sm"
              loading={busy}
              disabled={unread === 0}
              onClick={() => void markAll()}
            >
              {t.collab.markAllRead}
            </Button>
          </div>
        }
      >
        {failure && <Alert tone="danger">{failure}</Alert>}
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-7 w-7 text-ink-400/70"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 8.5a6 6 0 1 0-12 0c0 5.2-2 6.5-2 6.5h16s-2-1.3-2-6.5" />
              <path d="M10.3 19a2 2 0 0 0 3.4 0" />
            </svg>
            <p className="text-[0.85rem] text-ink-400">{t.collab.noNotifications}</p>
          </div>
        ) : (
          <div className="-mx-5 -my-4 divide-y divide-line/70">
            {groups.map((group) => (
              <section key={group.key}>
                <h3 className="bg-sand-50/80 px-5 py-1.5 text-[0.66rem] font-semibold tracking-[0.08em] uppercase text-ink-400">
                  {group.label}
                </h3>
                <ul className="divide-y divide-line/70">
                  {group.rows.map((item) => {
                    const note = parseNotification(item.text);
                    const label =
                      note.kind === "approval"
                        ? t.collab.kindApproval
                        : note.kind === "approved"
                          ? t.collab.kindApproved
                          : note.kind === "rejected"
                            ? t.collab.kindRejected
                            : note.kind === "message"
                              ? t.collab.kindMessage
                              : t.collab.notifications;
                    const subject =
                      note.kind === "other" ? notificationText(item.text, lang) : note.subject;
                    return (
                      <li
                        key={item.id}
                        onClick={() => {
                          const target =
                            note.kind === "message" ? "messages" : "approvals";
                          onNavigate?.(target);
                          setOpen(false);
                        }}
                        className={`relative flex cursor-pointer gap-3 px-5 py-3 hover:bg-sand-50 ${
                          item.read ? "" : "bg-water-50/40"
                        }`}
                      >
                        {!item.read && (
                          <span
                            aria-label={t.collab.unread}
                            className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-water-600"
                          />
                        )}
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 ${
                            NOTIFICATION_TONE[note.kind]
                          }`}
                        >
                          <NotificationGlyph kind={note.kind} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <p className="min-w-0 flex-1 text-[0.86rem] font-medium text-ink-900">
                              {subject || label}
                            </p>
                            <time
                              dateTime={item.createdAt}
                              title={dateTime(item.createdAt, lang)}
                              className="shrink-0 text-[0.7rem] text-ink-400"
                            >
                              {group.key === todayKey
                                ? timeOfDay(item.createdAt, lang)
                                : date(item.createdAt, lang)}
                            </time>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.73rem] text-ink-400">
                            <span className="font-medium text-ink-600">{label}</span>
                            {note.actor && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1.5">
                                  <span
                                    aria-hidden="true"
                                    className="flex h-4 w-4 items-center justify-center rounded-full bg-navy-900/5 text-[0.55rem] font-semibold text-ink-600"
                                  >
                                    {initials(note.actor)}
                                  </span>
                                  {t.collab.from} {note.actor}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Modal>
    </>
  );
}
