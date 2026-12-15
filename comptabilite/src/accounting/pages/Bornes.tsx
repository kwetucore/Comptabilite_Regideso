import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../app/api";
import type { BorneDailyCollecte, Invoice, Reading, Site, Subscriber } from "../../app/api";
import { errorText } from "../../app/errors";
import { number } from "../../app/format";
import { useAppI18n } from "../../app/i18n";
import { useSession } from "../../app/session";
import { Alert, Badge, Button, Card, Field, Input, Modal, PageTitle, Select, Table } from "../../app/ui";
import * as XLSX from "xlsx";

const MANAGERS = ["DEKE", "KWD", "FPD", "KHP", "Invert", "Fic", "Roka", "DAVID", "SOGELEC", "EMERGENCE"];
const EMPTY_BORNES: Subscriber[] = [];

function loadCustomManagers(): string[] {
  try {
    const raw = window.localStorage.getItem("regideso.borne.managers");
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}
function saveCustomManagers(list: string[]) {
  try {
    window.localStorage.setItem("regideso.borne.managers", JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

type BorneForm = {
  manager: string;
  name: string;
  initialIndex: string;
  meterSerial: string;
  siteId: string;
};

const emptyBorneForm: BorneForm = {
  manager: MANAGERS[0],
  name: "",
  initialIndex: "0",
  meterSerial: "",
  siteId: "",
};

function currentPeriod() {
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export default function Bornes({ sites, siteId }: { sites: Site[]; siteId?: string }) {
  const { t, lang } = useAppI18n();
  const { user } = useSession();

  const isAdmin = user?.role === "ADMIN";
  const isDirector = user?.role === "DIRECTEUR";
  const canSeeAllSites = isAdmin || isDirector;
  const lockedSiteId = canSeeAllSites ? "" : (user?.siteId ?? siteId ?? "");
  const availableSites = canSeeAllSites ? sites : sites.filter((s) => s.id === lockedSiteId);

  const [bornes, setBornes] = useState<Subscriber[]>([]);
  const [loadingBornes, setLoadingBornes] = useState(true);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingReadings, setLoadingReadings] = useState(false);
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const [customManagers, setCustomManagers] = useState<string[]>(() => loadCustomManagers());
  const managers = useMemo(() => {
    const set = new Set<string>([...MANAGERS, ...customManagers]);
    for (const b of bornes) {
      const m = (b.notes ?? "").trim();
      if (m) set.add(m);
    }
    if (set.size === 0) set.add("—");
    return Array.from(set);
  }, [bornes, customManagers]);

  const [selectedManager, setSelectedManager] = useState<string>(MANAGERS[0]);
  useEffect(() => {
    if (!managers.includes(selectedManager) && managers.length > 0) {
      setSelectedManager(managers[0]);
    }
  }, [managers, selectedManager]);
  const [collectDate, setCollectDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [viewDate, setViewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const initial = currentPeriod();
  const [periodYear, setPeriodYear] = useState(String(initial.year));
  const [periodMonth, setPeriodMonth] = useState(String(initial.month));

  const [newIndexes, setNewIndexes] = useState<Record<string, string>>({});
  const [dailyRows, setDailyRows] = useState<BorneDailyCollecte[]>([]);
  const [loadingDaily, setLoadingDaily] = useState(false);
  const [paymentOnDay, setPaymentOnDay] = useState<Record<string, number>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<BorneForm>({ ...emptyBorneForm, siteId: lockedSiteId || (availableSites[0]?.id ?? "") });

  const effectiveSite = lockedSiteId || "";

  const loadBornes = useCallback(async () => {
    setLoadingBornes(true);
    try {
      const res = await api.subscribers.search({
        siteId: effectiveSite || undefined,
        status: "ACTIF",
        size: 500,
      });
      const filtered = (res.items ?? []).filter((s) => s.category === "BORNE_FONTAINE");
      setBornes(filtered);
    } catch (e) {
      setFailure(errorText(e, t));
    } finally {
      setLoadingBornes(false);
    }
  }, [effectiveSite, t]);

  useEffect(() => {
    void loadBornes();
  }, [loadBornes]);

  const loadReadings = useCallback(async () => {
    setLoadingReadings(true);
    try {
      const r = await api.readings.list({
        siteId: effectiveSite || undefined,
        year: Number(periodYear),
        month: Number(periodMonth),
      });
      setReadings(r ?? []);
    } catch {
      setReadings([]);
    } finally {
      setLoadingReadings(false);
    }
  }, [effectiveSite, periodYear, periodMonth]);

  useEffect(() => {
    void loadReadings();
  }, [loadReadings]);

  const loadDaily = useCallback(async () => {
    setLoadingDaily(true);
    try {
      const rows = await api.bornes.collecte.daily({
        siteId: effectiveSite || undefined,
        date: viewDate,
      });
      setDailyRows(rows ?? []);
    } catch {
      setDailyRows([]);
    } finally {
      setLoadingDaily(false);
    }
  }, [effectiveSite, viewDate]);

  useEffect(() => {
    void loadDaily();
  }, [loadDaily]);

  const loadInvoices = useCallback(async () => {
    try {
      const page = await api.invoices.list({
        siteId: effectiveSite || undefined,
        year: Number(periodYear),
        month: Number(periodMonth),
        size: 500,
      });
      setInvoices(page.items ?? []);
    } catch {
      setInvoices([]);
    }
  }, [effectiveSite, periodYear, periodMonth]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  const byManager = useMemo(() => {
    const map = new Map<string, Subscriber[]>();
    for (const b of bornes) {
      const m = (b.notes ?? "").trim() || "—";
      if (!map.has(m)) map.set(m, []);
      map.get(m)!.push(b);
    }
    return map;
  }, [bornes]);

  const managerBornes = byManager.get(selectedManager) ?? EMPTY_BORNES;

  const managerReadings = useMemo(() => {
    const ids = new Set(managerBornes.map((b) => b.id));
    return readings.filter((r) => ids.has(r.subscriberId));
  }, [readings, managerBornes]);

  const readingBySub = useMemo(() => {
    const m = new Map<string, Reading>();
    for (const r of readings) m.set(r.subscriberId, r);
    return m;
  }, [readings]);

  const invoiceBySub = useMemo(() => {
    const m = new Map<string, Invoice>();
    for (const inv of invoices) m.set(inv.subscriberId, inv);
    return m;
  }, [invoices]);

  const dailyBySub = useMemo(() => {
    const m = new Map<string, BorneDailyCollecte>();
    for (const d of dailyRows) m.set(d.subscriberId, d);
    return m;
  }, [dailyRows]);

  const loadPaymentsOnDay = useCallback(async () => {
    const map: Record<string, number> = {};
    try {
      await Promise.all(
        managerBornes.map(async (b) => {
          const inv = invoiceBySub.get(b.id);
          if (!inv) return;
          try {
            const pays = await api.payments.byInvoice(inv.id);
            let sum = 0;
            for (const p of pays ?? []) {
              const paidDate = (p.paidAt ?? "").slice(0, 10);
              if (paidDate === viewDate) sum += (p.amount ?? 0);
            }
            if (sum > 0) map[b.id] = sum;
          } catch {
            // ignore
          }
        })
      );
    } catch {
      // ignore
    }
    setPaymentOnDay(map);
  }, [managerBornes, invoiceBySub, viewDate]);

  useEffect(() => {
    void loadPaymentsOnDay();
  }, [loadPaymentsOnDay]);

  const saveBorne = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const manager = form.manager.trim() || MANAGERS[0];
      if (manager && !customManagers.includes(manager) && !MANAGERS.includes(manager)) {
        const next = [...customManagers, manager];
        setCustomManagers(next);
        saveCustomManagers(next);
      }
      const name = form.name.trim() || `Borne ${manager}`;
      const created = await api.subscribers.create({
        reference: null,
        fullName: name,
        phone: null,
        address: null,
        category: "BORNE_FONTAINE",
        siteId: form.siteId,
        meterSerial: form.meterSerial || null,
        initialIndex: Number(form.initialIndex) || 0,
        status: "ACTIF",
        notes: manager,
        quartier: null,
        commune: null,
        meterCaliber: null,
        payerType: "PRIVE",
      });
      setBornes((prev) => [created, ...prev]);
      setCreateOpen(false);
      setForm({ ...emptyBorneForm, siteId: form.siteId, manager });
      setNotice(t.accounting.bornes.added);
    } catch (err) {
      setFailure(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  const saveCollection = async () => {
    setBusy(true);
    setFailure("");
    setNotice("");
    let count = 0;
    // Validation préalable (synchrone) pour éviter les enregistrements partiels.
    const toSave: { b: Subscriber; idx: number; prev: number }[] = [];
    for (const b of managerBornes) {
      const v = newIndexes[b.id];
      if (v === undefined || v === "") continue;
      const idx = Number(v);
      if (Number.isNaN(idx)) continue;
      const daily = dailyBySub.get(b.id);
      const prev = daily?.previousIndex ?? (b.lastIndex ?? b.initialIndex ?? 0);
      if (idx < Number(prev)) {
        setFailure(t.accounting.bornes.invalidIndex.replace("{name}", b.fullName).replace("{prev}", String(prev)));
        setBusy(false);
        return;
      }
      toSave.push({ b, idx, prev: Number(prev) });
    }
    try {
      await Promise.all(
        toSave.map(async ({ b, idx, prev }) => {
          await api.bornes.collecte.saveDaily({
            subscriberId: b.id,
            collectDate: viewDate,
            currentIndex: idx,
            previousIndex: prev,
          });
          if (!readingBySub.has(b.id)) {
            await api.readings.create({
              subscriberId: b.id,
              currentIndex: idx,
              readOn: collectDate,
              periodYear: Number(periodYear),
              periodMonth: Number(periodMonth),
              source: "RELEVE",
            });
          }
        })
      );
      count = toSave.length;
      if (count === 0) {
        setNotice(t.accounting.bornes.noneEntered);
      } else {
        setNotice(t.accounting.bornes.savedCount.replace("{count}", String(count)));
      }
      setNewIndexes({});
      await loadBornes();
      await loadReadings();
      await loadDaily();
      await loadPaymentsOnDay();
      await loadInvoices();
    } catch (err) {
      setFailure(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  const removeBorne = async (b: Subscriber) => {
    if (!window.confirm(t.accounting.bornes.deactivateConfirm)) return;
    setBusy(true);
    try {
      const updated = await api.subscribers.suspend(b.id, { reason: t.accounting.bornes.deactivateReason });
      setBornes((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      setNotice(t.accounting.bornes.deactivated);
    } catch (err) {
      setFailure(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  const exportExcel = () => {
    const title = `${t.accounting.bornesTitle} — ${selectedManager} — ${viewDate}`;
    const header = [
      t.accounting.bornes.colNum,
      t.accounting.bornes.colCode,
      t.accounting.bornes.colName,
      t.accounting.bornes.colType,
      t.accounting.bornes.colPaid,
      t.accounting.bornes.colPrev,
      t.accounting.bornes.colNew,
      t.accounting.bornes.colDiff,
      t.accounting.bornes.colPaidDay,
      t.accounting.bornes.colToCollect,
      t.accounting.bornes.colStatus,
      t.accounting.bornes.colSign,
      t.accounting.bornes.colObs,
    ];
    const rows: (string | number)[][] = [];
    let totVolume = 0;
    let totPaid = 0;
    let totRemain = 0;
    for (const b of managerBornes) {
      const daily = dailyBySub.get(b.id);
      const prev = daily?.previousIndex ?? (b.lastIndex ?? b.initialIndex ?? 0);
      const nv = newIndexes[b.id] !== undefined ? newIndexes[b.id] : (daily?.currentIndex !== undefined ? String(daily.currentIndex) : "");
      const finalIdx = (nv !== "") ? Number(nv) : null;
      const volume = finalIdx !== null && !Number.isNaN(finalIdx) ? Math.max(0, finalIdx - Number(prev)) : 0;
      const inv = invoiceBySub.get(b.id);
      const paid = inv ? inv.paidAmount : 0;
      const remain = inv ? inv.balance : 0;
      const paidDay = paymentOnDay[b.id] ?? 0;
      totVolume += volume;
      totPaid += paid;
      totRemain += remain;
      rows.push([
        String(managerBornes.indexOf(b) + 1),
        b.reference,
        b.fullName,
        b.meterSerial ? t.accounting.bornes.withMeter : t.accounting.bornes.withoutMeter,
        paid,
        prev,
        finalIdx ?? "",
        volume,
        paidDay,
        inv ? inv.total : volume,
        inv ? inv.status : "—",
        "",
        b.notes ?? "",
      ]);
    }
    // totals row
    rows.push([
      "",
      "",
      "TOTAL",
      "",
      totPaid,
      "",
      "",
      totVolume,
      Object.values(paymentOnDay).reduce((a,b)=>a+b,0),
      "",
      "",
      "",
      "",
    ]);

    const data = [[title], [], header, ...rows];
    const ws = XLSX.utils.aoa_to_sheet(data);
    // merges title across columns
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: header.length - 1 } }];
    ws["!cols"] = [
      { wch: 5 }, { wch: 14 }, { wch: 22 }, { wch: 16 }, { wch: 14 },
      { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 16 }, { wch: 12 },
      { wch: 16 }, { wch: 16 },
    ];
    // style header row (row index 2)
    const headerRow = 2;
    for (let c = 0; c < header.length; c++) {
      const addr = XLSX.utils.encode_cell({ r: headerRow, c });
      if (ws[addr]) {
        ws[addr].s = {
          font: { bold: true, color: { rgb: "FFFFFF" } },
          fill: { fgColor: { rgb: "2563EB" } },
          alignment: { horizontal: "center", vertical: "center", wrapText: true },
          border: { top: { style: "thin" }, bottom: { style: "thin" }, left: { style: "thin" }, right: { style: "thin" } },
        };
      }
    }
    // title style
    if (ws["A1"]) {
      ws["A1"].s = { font: { bold: true, size: 14, color: { rgb: "1E3A8A" } }, alignment: { horizontal: "left", vertical: "center" } };
    }
    // number format for numeric columns (index 2..11)
    for (let r = headerRow + 1; r < headerRow + 1 + rows.length; r++) {
      for (let c = 4; c <= 8; c++) {
        const addr = XLSX.utils.encode_cell({ r, c });
        if (ws[addr] && typeof ws[addr].v === "number") {
          ws[addr].s = { numFmt: "#,##0", alignment: { horizontal: "right" } };
        }
      }
      // bold totals row
      if (r === headerRow + rows.length) {
        for (let c = 0; c < header.length; c++) {
          const addr = XLSX.utils.encode_cell({ r, c });
          if (ws[addr]) ws[addr].s = { ...(ws[addr].s || {}), font: { bold: true }, fill: { fgColor: { rgb: "E5E7EB" } } };
        }
      }
    }
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, selectedManager.slice(0, 31));
    XLSX.writeFile(wb, `collecte_${selectedManager}_${periodYear}-${String(periodMonth).padStart(2, "0")}.xlsx`);
  };

  const monthlyVolume = useMemo(() => {
    let tot = 0;
    for (const b of managerBornes) {
      const daily = dailyBySub.get(b.id);
      const nv = newIndexes[b.id] !== undefined ? newIndexes[b.id] : (daily?.currentIndex !== undefined ? String(daily.currentIndex) : "");
      if (nv !== "") {
        const idx = Number(nv);
        if (!Number.isNaN(idx)) {
          const prev = daily?.previousIndex ?? (b.lastIndex ?? b.initialIndex ?? 0);
          tot += Math.max(0, idx - Number(prev));
        }
      }
    }
    return tot;
  }, [managerBornes, newIndexes, dailyBySub]);

  const monthlyPaid = useMemo(() => managerBornes.reduce((s, b) => s + (invoiceBySub.get(b.id)?.paidAmount ?? 0), 0), [managerBornes, invoiceBySub]);

  return (
    <div className="space-y-6">
      <PageTitle title={t.accounting.bornesTitle} subtitle={t.accounting.bornesSubtitle} />

      {notice && <Alert tone="success">{notice}</Alert>}
      {failure && <Alert tone="danger">{failure}</Alert>}

      <Card title={t.accounting.bornes.managerCard} subtitle={t.accounting.bornes.managerSubtitle}>
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t.accounting.bornes.manager}>
            <Select value={selectedManager} onChange={(e) => setSelectedManager(e.target.value)}>
              {managers.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </Select>
          </Field>
          <Field label={t.accounting.bornes.collectDate}>
            <Input type="date" value={collectDate} onChange={(e) => setCollectDate(e.target.value)} />
          </Field>
          <Field label={t.accounting.bornes.viewDate}>
            <Input type="date" value={viewDate} onChange={(e) => setViewDate(e.target.value)} />
          </Field>
          <Field label={t.accounting.bornes.year}>
            <Input type="number" value={periodYear} onChange={(e) => setPeriodYear(e.target.value)} />
          </Field>
          <Field label={t.accounting.bornes.month}>
            <Input type="number" value={periodMonth} onChange={(e) => setPeriodMonth(e.target.value)} />
          </Field>
          <Button size="sm" onClick={() => setCreateOpen(true)}>{t.accounting.bornes.newBorne}</Button>
          <Button size="sm" variant="secondary" onClick={exportExcel}>{t.accounting.bornes.exportExcel}</Button>
        </div>
      </Card>

      <Card title={`${t.accounting.bornes.bornesOf} — ${selectedManager}`} subtitle={`${managerBornes.length} ${t.accounting.bornes.tableSubtitle.replace("{date}", viewDate)}`}>
        <div className="overflow-x-auto">
          {(loadingBornes || loadingDaily) && managerBornes.length === 0 ? (
            <div className="py-6 text-center text-ink-400 dark:text-neutral-400">{t.accounting.bornes.loading}</div>
          ) : (
            <table className="w-full min-w-[1180px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-ink-400 dark:text-neutral-400 border-b border-line">
                <th className="px-2 py-2 border border-line">{t.accounting.bornes.colNum}</th>
                <th className="px-2 py-2 border border-line">{t.accounting.bornes.colCode}</th>
                <th className="px-2 py-2 border border-line">{t.accounting.bornes.colName}</th>
                <th className="px-2 py-2 border border-line">{t.accounting.bornes.colType}</th>
                <th className="px-2 py-2 border border-line text-right">{t.accounting.bornes.colPaid}</th>
                <th className="px-2 py-2 border border-line text-right">{t.accounting.bornes.colPrev}</th>
                <th className="px-2 py-2 border border-line text-center">{t.accounting.bornes.colNew}</th>
                <th className="px-2 py-2 border border-line text-right">{t.accounting.bornes.colDiff}</th>
                <th className="px-2 py-2 border border-line text-right">{t.accounting.bornes.colPaidDay}</th>
                <th className="px-2 py-2 border border-line text-right">{t.accounting.bornes.colToCollect}</th>
                <th className="px-2 py-2 border border-line">{t.accounting.bornes.colStatus}</th>
                <th className="px-2 py-2 border border-line">{t.accounting.bornes.colSign}</th>
                <th className="px-2 py-2 border border-line">{t.accounting.bornes.colObs}</th>
                <th className="px-2 py-2 border border-line text-right">{t.accounting.bornes.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {managerBornes.map((b, idx) => {
                const daily = dailyBySub.get(b.id);
                const prev = daily?.previousIndex ?? (b.lastIndex ?? b.initialIndex ?? 0);
                const nv = newIndexes[b.id] !== undefined ? newIndexes[b.id] : (daily?.currentIndex !== undefined ? String(daily.currentIndex) : "");
                const finalIdx = (nv !== "") ? Number(nv) : null;
                const volume = finalIdx !== null && !Number.isNaN(finalIdx) ? Math.max(0, finalIdx - Number(prev)) : 0;
                const inv = invoiceBySub.get(b.id);
                const paidDay = paymentOnDay[b.id] ?? 0;
                return (
                  <tr key={b.id} className="border-t border-line">
                    <td className="px-2 py-2 border border-line text-center">{idx + 1}</td>
                    <td className="px-2 py-2 border border-line code-id">{b.reference}</td>
                    <td className="px-2 py-2 border border-line">{b.fullName}</td>
                    <td className="px-2 py-2 border border-line">{b.meterSerial ? t.accounting.bornes.withMeter : t.accounting.bornes.withoutMeter}</td>
                    <td className="px-2 py-2 border border-line text-right">{number(inv?.paidAmount ?? 0, lang, 0)}</td>
                    <td className="px-2 py-2 border border-line text-right">{number(prev, lang, 0)}</td>
                    <td className="px-2 py-2 border border-line">
                      <Input
                        type="number"
                        step="1"
                        value={nv}
                        onChange={(e) => setNewIndexes((p) => ({ ...p, [b.id]: e.target.value }))}
                        className="w-24 text-center"
                      />
                    </td>
                    <td className="px-2 py-2 border border-line text-right font-semibold">{number(volume, lang, 0)}</td>
                    <td className="px-2 py-2 border border-line text-right">{number(paidDay, lang, 0)}</td>
                    <td className="px-2 py-2 border border-line text-right">{number(inv ? inv.total : volume, lang, 0)}</td>
                    <td className="px-2 py-2 border border-line">
                      <Badge tone={inv ? (inv.status === "PAYEE" ? "success" : inv.status === "PARTIELLE" ? "warning" : "danger") : "neutral"}>
                        {inv ? inv.status : "—"}
                      </Badge>
                    </td>
                    <td className="px-2 py-2 border border-line text-ink-400 dark:text-neutral-400"></td>
                    <td className="px-2 py-2 border border-line">
                      <Input value={b.notes ?? ""} readOnly className="w-24" />
                    </td>
                    <td className="px-2 py-2 border border-line text-right">
                      <Button size="sm" variant="danger" onClick={() => void removeBorne(b)}>
                        {t.accounting.bornes.deactivate}
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {managerBornes.length > 0 && (
                <tr className="border-t-2 border-line font-bold bg-sand-100 dark:bg-neutral-800">
                  <td className="px-2 py-2 border border-line" colSpan={3}>{t.accounting.bornes.total}</td>
                  <td className="px-2 py-2 border border-line" />
                  <td className="px-2 py-2 border border-line text-right">{number(monthlyPaid, lang, 0)}</td>
                  <td className="px-2 py-2 border border-line" />
                  <td className="px-2 py-2 border border-line" />
                  <td className="px-2 py-2 border border-line text-right">{number(monthlyVolume, lang, 0)}</td>
                  <td className="px-2 py-2 border border-line text-right">{number(Object.values(paymentOnDay).reduce((a,b)=>a+b,0), lang, 0)}</td>
                  <td className="px-2 py-2 border border-line" />
                  <td className="px-2 py-2 border border-line" />
                  <td className="px-2 py-2 border border-line" />
                  <td className="px-2 py-2 border border-line" />
                  <td className="px-2 py-2 border border-line" />
                </tr>
              )}
            </tbody>
          </table>
          )}
          {managerBornes.length === 0 && !loadingBornes && !loadingDaily && (
            <div className="py-4 text-center text-ink-400 dark:text-neutral-400">{t.accounting.bornes.none}</div>
          )}
        </div>
        <div className="mt-4 flex justify-end">
          <Button onClick={() => void saveCollection()} disabled={busy}>
            {t.accounting.bornes.saveCollection}
          </Button>
        </div>
      </Card>

      <Card title={t.accounting.bornes.historyTitle} subtitle={t.accounting.bornes.historySubtitle}>
        <Table
          rows={managerReadings}
          keyOf={(r) => r.id}
          loading={loadingReadings}
          empty={t.accounting.bornes.noReadings}
          columns={[
            { header: t.accounting.bornes.colBorne, cell: (r) => r.subscriberReference },
            { header: t.accounting.bornes.colPrevIndex, align: "right", cell: (r) => number(r.previousIndex ?? 0, lang, 0) },
            { header: t.accounting.bornes.colNewIndex, align: "right", cell: (r) => number(r.currentIndex, lang, 0) },
            { header: t.accounting.bornes.colDifference, align: "right", cell: (r) => number(r.volume ?? 0, lang, 0) },
            { header: t.accounting.bornes.colDate, cell: (r) => r.readOn },
          ]}
        />
      </Card>

      <Modal
        open={createOpen}
        title={t.accounting.bornes.modalTitle}
        onClose={() => { if (!busy) setCreateOpen(false); }}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setCreateOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" form="borne-form" disabled={busy}>
              {t.common.save}
            </Button>
          </>
        }
      >
        <form id="borne-form" onSubmit={saveBorne} className="space-y-4">
          {failure && <Alert tone="danger">{failure}</Alert>}
          <Field label={t.accounting.bornes.managerInitials}>
            <Input value={form.manager} onChange={(e) => setForm({ ...form, manager: e.target.value })} list="borne-managers" required placeholder={t.accounting.bornes.meterPlaceholder} />
            <datalist id="borne-managers">
              {managers.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Field>
          <Field label={t.accounting.bornes.borneName}>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t.accounting.bornes.namePlaceholder} />
          </Field>
          <Field label={t.accounting.bornes.initialIndex}>
            <Input type="number" step="1" value={form.initialIndex} onChange={(e) => setForm({ ...form, initialIndex: e.target.value })} />
          </Field>
          <Field label={t.accounting.bornes.meterSerial}>
            <Input value={form.meterSerial} onChange={(e) => setForm({ ...form, meterSerial: e.target.value })} />
          </Field>
          <Field label={t.accounting.bornes.site}>
            <Select value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })} required>
              {availableSites.map((s) => (
                <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
              ))}
            </Select>
          </Field>
        </form>
      </Modal>
    </div>
  );
}