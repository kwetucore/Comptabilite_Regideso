import { useEffect, useMemo, useState } from "react";
import { api } from "../../app/api";
import type { AuditRow, UserAccount } from "../../app/api";
import { errorText } from "../../app/errors";
import { date, initials, timeOfDay, today } from "../../app/format";
import { useAppI18n } from "../../app/i18n";
import { Alert, Badge, Button, Card, Field, Input, Select, Table } from "../../app/ui";
import { downloadReportAsWord } from "../../app/report";
import type { Tone } from "../../app/ui";
import { auditActionLabel, auditEntityLabel } from "../i18nData";

const PAGE_SIZE = 50;

/** "all" : aucune borne ; "day" : une seule journée ; "range" : Du/Au. */
type Mode = "all" | "day" | "range" | "month";

type Filters = {
  q: string;
  action: string;
  actor: string;
  mode: Mode;
  day: string;
  month: string;
  from: string;
  to: string;
};

const emptyFilters: Filters = {
  q: "",
  action: "",
  actor: "",
  mode: "all",
  day: "",
  month: "",
  from: "",
  to: "",
};

type Query = {
  q?: string;
  action?: string;
  actor?: string;
  from?: string;
  to?: string;
};

/** Jour local au format attendu par l'API (AAAA-MM-JJ). */
function isoDay(value: Date): string {
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${value.getFullYear()}-${month}-${day}`;
}

function bounds(filters: Filters): { from?: string; to?: string } {
  if (filters.mode === "day" && filters.day) {
    return { from: filters.day, to: filters.day };
  }
  if (filters.mode === "month" && filters.month) {
    const [year, month] = filters.month.split("-").map(Number);
    if (!year || !month) return {};
    const first = `${filters.month}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const last = `${filters.month}-${String(lastDay).padStart(2, "0")}`;
    return { from: first, to: last };
  }
  if (filters.mode === "range") {
    return { from: filters.from || undefined, to: filters.to || undefined };
  }
  return {};
}

function queryOf(filters: Filters): Query {
  return {
    q: filters.q.trim() || undefined,
    action: filters.action || undefined,
    actor: filters.actor.trim() || undefined,
    ...bounds(filters),
  };
}

/** Couleur discrète : seuls les échecs et les validations ressortent. */
function actionTone(action: string): Tone {
  if (/ECHEC|REFUSEE|SUPPRIMEE|ANNULEE|DESACTIVEE/.test(action)) return "danger";
  if (/ACCORDEE|CREE|ENREGISTRE|ENVOYEE|ENCAISSEMENT|CLOTUREE/.test(action)) return "success";
  return "neutral";
}

function csv(rows: string[][], separator = ";") {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell ?? "");
          return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(separator),
    )
    .join("\r\n");
}

function download(name: string, content: string) {
  const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

const ICON_BUTTON =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-white text-ink-500 transition hover:bg-sand-50 hover:text-ink-900 disabled:cursor-not-allowed disabled:opacity-45";

/**
 * Journal d'audit : l'administrateur retrouve toute action enregistrée par
 * l'application (connexions, caisse, facturation, comptabilité, comptes) avec
 * recherche libre, filtre par journée ou par période, pagination et export CSV.
 */
export default function Audit() {
  const { t, lang } = useAppI18n();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [total, setTotal] = useState(0);
  const [actions, setActions] = useState<string[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const query = useMemo(() => queryOf(filters), [filters]);

  const dayLabel = useMemo(() => {
    if (filters.mode === "day" && filters.day) {
      const parsed = new Date(`${filters.day}T12:00:00`);
      if (Number.isNaN(parsed.getTime())) return "";
      return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(parsed);
    }
    if (filters.mode === "month" && filters.month) {
      const parsed = new Date(`${filters.month}-01T12:00:00`);
      if (Number.isNaN(parsed.getTime())) return "";
      return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "fr-FR", {
        month: "long",
        year: "numeric",
      }).format(parsed);
    }
    return "";
  }, [filters.mode, filters.day, filters.month, lang]);

  useEffect(() => {
    let cancelled = false;
    void api.admin
      .auditActions()
      .then((list) => {
        if (!cancelled) setActions(list);
      })
      .catch(() => {
        if (!cancelled) setActions([]);
      });
    void api.admin
      .users()
      .then((list) => {
        if (!cancelled) setUsers(list);
      })
      .catch(() => {
        if (!cancelled) setUsers([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Chaque changement de filtre repart de la première page ; la frappe est
  // légèrement différée pour ne pas interroger le serveur à chaque caractère.
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFailure("");
      try {
        const data = await api.admin.audit({ page, size: PAGE_SIZE, ...query });
        if (!cancelled) {
          setRows(data.rows);
          setTotal(data.total);
        }
      } catch (error) {
        if (!cancelled) setFailure(errorText(error, t));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, page, t]);

  const update = (key: keyof Filters) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setPage(0);
    setFilters((current) => ({ ...current, [key]: event.target.value }));
  };

  const setMode = (mode: Mode) => {
    setPage(0);
    setFilters((current) => ({
      ...current,
      mode,
      // Passer en « Un jour » sans date choisie ouvre directement aujourd'hui.
      day: mode === "day" && !current.day ? today() : current.day,
    }));
  };

  const shiftDay = (delta: number) => {
    const base = filters.day ? new Date(`${filters.day}T12:00:00`) : new Date();
    if (Number.isNaN(base.getTime())) return;
    base.setDate(base.getDate() + delta);
    setPage(0);
    setFilters((current) => ({ ...current, mode: "day", day: isoDay(base) }));
  };

  const goToday = () => {
    setPage(0);
    setFilters((current) => ({ ...current, mode: "day", day: today() }));
  };

  const reset = () => {
    setFilters(emptyFilters);
    setPage(0);
  };

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const fetchAll = async (): Promise<AuditRow[]> => {
    const all: AuditRow[] = [];
    for (let index = 0; index < 50; index += 1) {
      const data = await api.admin.audit({ page: index, size: 200, ...query });
      all.push(...data.rows);
      if (all.length >= data.total || data.rows.length === 0) break;
    }
    return all;
  };

  const exportReport = async () => {
    setBusy(true);
    setFailure("");
    try {
      const all = await fetchAll();
      const periodLabel = dayLabel || (filters.mode === "all" ? t.admin.auditAllDates : "");
      await downloadReportAsWord({
        title: t.admin.audit,
        subtitle: t.admin.auditHint,
        summary: [
          { label: t.admin.actor, value: filters.actor.trim() || "—" },
          { label: t.admin.auditDateFilter, value: periodLabel || "—" },
          { label: t.admin.auditEntries, value: String(all.length) },
        ],
        columns: [
          { header: t.admin.when, weight: 16 },
          { header: t.admin.actor, weight: 16 },
          { header: t.admin.action, weight: 16 },
          { header: t.admin.entity, weight: 12 },
          { header: t.admin.detail, weight: 30 },
          { header: t.admin.ip, weight: 10 },
        ],
        rows: all.map((row) => [
          `${date(row.at, lang)} ${timeOfDay(row.at, lang)}`,
          row.actorName ?? "—",
          auditActionLabel(row.action, lang),
          auditEntityLabel(row.entity, lang),
          row.detail ?? "—",
          row.ip ?? "—",
        ]),
        filename: `rapport-audit-${filters.actor.trim() || "tous"}-${filters.month || filters.day || today()}.docx`,
      });
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    setBusy(true);
    setFailure("");
    try {
      // L'export reprend tous les enregistrements du filtre, pas seulement la page ouverte.
      const all = await fetchAll();
      const header = [
        t.admin.when,
        t.admin.actor,
        t.admin.action,
        t.admin.entity,
        t.admin.detail,
        t.admin.ip,
      ];
      const lines = all.map((row) => [
        `${date(row.at, lang)} ${timeOfDay(row.at, lang)}`,
        row.actorName ?? "",
        auditActionLabel(row.action, lang),
        auditEntityLabel(row.entity, lang),
        row.detail ?? "",
        row.ip ?? "",
      ]);
      download(`journal-audit-${today()}.csv`, csv([header, ...lines]));
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const modeOptions: { value: Mode; label: string }[] = [
    { value: "all", label: t.admin.auditAllDates },
    { value: "day", label: t.admin.auditSingleDay },
    { value: "month", label: t.admin.auditMonth },
    { value: "range", label: t.admin.auditRange },
  ];

  return (
    <div className="space-y-5">
      {failure && <Alert tone="danger">{failure}</Alert>}

      <Card
        title={t.admin.audit}
        subtitle={t.admin.auditHint}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={reset}>
              {t.admin.auditReset}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={busy}
              disabled={total === 0}
              onClick={() => void exportCsv()}
            >
              {t.admin.export}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              loading={busy}
              disabled={total === 0}
              onClick={() => void exportReport()}
            >
              {t.admin.auditReport}
            </Button>
          </>
        }
      >
        <div className="mb-4 space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <Field label={t.common.search} className="lg:flex-1">
              <span className="relative block">
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="m20 20-3.6-3.6" />
                </svg>
                <Input
                  type="search"
                  value={filters.q}
                  onChange={update("q")}
                  placeholder={t.admin.auditSearchHint}
                  className="pl-9"
                />
              </span>
            </Field>
            <Field label={t.admin.action} className="lg:w-56">
              <Select value={filters.action} onChange={update("action")}>
                <option value="">{t.admin.allActions}</option>
                {actions.map((action) => (
                  <option key={action} value={action}>
                    {auditActionLabel(action, lang)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.admin.actor} className="lg:w-52">
              <Select value={filters.actor} onChange={update("actor")}>
                <option value="">{t.common.all}</option>
                {users
                  .slice()
                  .sort((a, b) => (a.fullName || a.username).localeCompare(b.fullName || b.username))
                  .map((user) => (
                    <option key={user.id} value={user.fullName || user.username}>
                      {user.fullName || user.username}
                    </option>
                  ))}
              </Select>
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-line bg-[#F7F9FB] px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900">
            <span className="text-[0.7rem] font-semibold tracking-[0.07em] uppercase text-ink-400 dark:text-neutral-400">
              {t.admin.auditDateFilter}
            </span>
            <div
              role="group"
              aria-label={t.admin.auditDateFilter}
              className="flex items-center gap-0.5 rounded-md border border-line bg-white p-0.5 dark:border-neutral-700 dark:bg-neutral-800"
            >
              {modeOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMode(option.value)}
                  aria-pressed={filters.mode === option.value}
                  className={`rounded px-2.5 py-1 text-[0.75rem] font-medium transition ${
                    filters.mode === option.value
                      ? "bg-brand-600 text-white shadow-sm"
                      : "text-ink-500 hover:bg-sand-50 hover:text-ink-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {filters.mode === "day" && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-label={t.admin.auditPrevDay}
                  title={t.admin.auditPrevDay}
                  onClick={() => shiftDay(-1)}
                  className={ICON_BUTTON}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m14 6-6 6 6 6" />
                  </svg>
                </button>
                <span className="block w-[148px]">
                  <Input
                    type="date"
                    value={filters.day}
                    onChange={update("day")}
                    aria-label={t.admin.auditSingleDay}
                    className="py-1.5 text-[0.82rem]"
                  />
                </span>
                <button
                  type="button"
                  aria-label={t.admin.auditNextDay}
                  title={t.admin.auditNextDay}
                  onClick={() => shiftDay(1)}
                  className={ICON_BUTTON}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m10 6 6 6-6 6" />
                  </svg>
                </button>
                <Button variant="ghost" size="sm" disabled={filters.day === today()} onClick={goToday}>
                  {t.nav.today}
                </Button>
              </div>
            )}

            {filters.mode === "month" && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="block w-[160px]">
                  <Input
                    type="month"
                    value={filters.month}
                    onChange={update("month")}
                    aria-label={t.admin.auditMonth}
                    className="py-1.5 text-[0.82rem]"
                  />
                </span>
              </div>
            )}

            {filters.mode === "range" && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-[0.78rem] text-ink-500">
                  <span>{t.admin.from}</span>
                  <span className="block w-[136px]">
                    <Input
                      type="date"
                      value={filters.from}
                      onChange={update("from")}
                      className="py-1.5 text-[0.82rem]"
                    />
                  </span>
                </label>
                <label className="flex items-center gap-1.5 text-[0.78rem] text-ink-500">
                  <span>{t.admin.to}</span>
                  <span className="block w-[136px]">
                    <Input
                      type="date"
                      value={filters.to}
                      onChange={update("to")}
                      className="py-1.5 text-[0.82rem]"
                    />
                  </span>
                </label>
              </div>
            )}

            <div className="ml-auto flex flex-wrap items-center gap-2 text-[0.78rem] text-ink-500 dark:text-neutral-400">
              {dayLabel && <span className="capitalize">{dayLabel}</span>}
              <span className="rounded border border-line bg-white px-2 py-0.5 tnum dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                {total} {t.admin.auditEntries}
              </span>
            </div>
          </div>
        </div>

        <Table
          rows={rows}
          keyOf={(row) => String(row.id)}
          loading={loading}
          empty={t.admin.auditEmpty}
          minWidth="min-w-[900px]"
          columns={[
            {
              header: t.admin.when,
              cell: (row) => (
                <div className="leading-tight whitespace-nowrap">
                  <span className="block font-medium tnum text-ink-900">
                    {timeOfDay(row.at, lang)}
                  </span>
                  <span className="block text-[0.74rem] tnum text-ink-400">
                    {date(row.at, lang)}
                  </span>
                </div>
              ),
            },
            {
              header: t.admin.actor,
              cell: (row) => (
                <div className="flex items-center gap-2.5 whitespace-nowrap">
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand-100 text-[0.66rem] font-semibold text-ink-600"
                  >
                    {row.actorName ? initials(row.actorName) : "—"}
                  </span>
                  <span className="font-medium text-ink-900">{row.actorName ?? "—"}</span>
                </div>
              ),
            },
            {
              header: t.admin.action,
              cell: (row) => (
                <Badge tone={actionTone(row.action)}>{auditActionLabel(row.action, lang)}</Badge>
              ),
            },
            {
              header: t.admin.entity,
              cell: (row) => (
                <span className="whitespace-nowrap text-ink-600">
                  {auditEntityLabel(row.entity, lang)}
                </span>
              ),
            },
            {
              header: t.admin.detail,
              cell: (row) => (
                <span className="block max-w-[300px] truncate text-ink-600" title={row.detail ?? undefined}>
                  {row.detail ?? "—"}
                </span>
              ),
            },
            {
              header: t.admin.ip,
              cell: (row) => <span className="code-id whitespace-nowrap text-ink-400">{row.ip ?? "—"}</span>,
            },
          ]}
          footer={
            <tr>
              <td colSpan={6} className="px-5 py-2.5">
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={page === 0 || loading}
                    onClick={() => setPage((current) => Math.max(0, current - 1))}
                  >
                    {t.common.previous}
                  </Button>
                  <span className="code-id text-ink-500">
                    {t.common.page} {page + 1} / {pages}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={page + 1 >= pages || loading}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    {t.common.next}
                  </Button>
                </div>
              </td>
            </tr>
          }
        />
      </Card>
    </div>
  );
}
