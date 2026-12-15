import { useCallback, useEffect, useState } from "react";
import { api } from "../../app/api";
import type { Invoice, PendingReading, Site, Subscriber } from "../../app/api";
import { errorText } from "../../app/errors";
import { money, number } from "../../app/format";
import { useAppI18n } from "../../app/i18n";
import { useSession } from "../../app/session";
import { useToast } from "../../app/toast";
import { Alert, Badge, Button, Card, Field, Input, Modal, PageTitle, Select, Table } from "../../app/ui";

type SubForm = {
  fullName: string;
  phone: string;
  address: string;
  category: string;
  siteId: string;
  meterSerial: string;
  initialIndex: string;
  quartier: string;
  commune: string;
  meterCaliber: string;
};

const emptySubForm: SubForm = {
  fullName: "",
  phone: "",
  address: "",
  category: "MENAGE",
  siteId: "",
  meterSerial: "",
  initialIndex: "0",
  quartier: "",
  commune: "Goma",
  meterCaliber: "15",
};

type ReadingForm = {
  subscriberId: string;
  currentIndex: string;
  readOn: string;
  periodYear: string;
  periodMonth: string;
};

const emptyReadingForm: ReadingForm = {
  subscriberId: "",
  currentIndex: "",
  readOn: "",
  periodYear: "",
  periodMonth: "",
};

type PayForm = {
  amount: string;
  method: string;
  payerName: string;
};

const emptyPayForm: PayForm = { amount: "", method: "ESPECES", payerName: "" };

/** Quartiers connus de Goma (références pour la saisie). */
const KNOWN_QUARTIERS = [
  "Katindo",
  "Keshero",
  "Karisimbi",
  "Aéroport",
  "Goma",
  "Himbi",
  "Les Volcans",
  "Mapendo",
  "Mabanga",
  "Virunga",
  "Kanyamuhanga",
  "Birere",
];

const QUARTIER_STORAGE_KEY = "regideso.quartiers";

function loadCustomQuartiers(): string[] {
  try {
    const raw = window.localStorage.getItem(QUARTIER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function saveCustomQuartiers(list: string[]) {
  try {
    window.localStorage.setItem(QUARTIER_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export default function Billing({
  sites,
  siteId,
}: {
  sites: Site[];
  siteId?: string;
}) {
  const { t, lang } = useAppI18n();
  const toast = useToast();
  const { user } = useSession();
  const isAdmin = user?.role === "ADMIN";
  const isDirector = user?.role === "DIRECTEUR";
  // Un chef d'agence (ou tout utilisateur rattaché à un site) ne voit que
  // les clients de son propre site : il ne peut ni consulter ni créer des
  // abonnés pour d'autres agences.
  const canSeeAllSites = isAdmin || isDirector;
  const lockedSiteId = canSeeAllSites ? "" : (user?.siteId ?? siteId ?? "");
  const availableSites = canSeeAllSites
    ? sites
    : sites.filter((s) => s.id === lockedSiteId);
  const [customQuartiers, setCustomQuartiers] = useState<string[]>(() => loadCustomQuartiers());
  const [newQuartier, setNewQuartier] = useState("");
  const [quartierSelect, setQuartierSelect] = useState("");
  const combinedQuartiers = Array.from(new Set([...KNOWN_QUARTIERS, ...customQuartiers])).sort();

  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(true);
  const [pending, setPending] = useState<PendingReading[]>([]);
  const [loadingPending, setLoadingPending] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingInv, setLoadingInv] = useState(false);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [localSite, setLocalSite] = useState(siteId ?? "");
  const [localQuartier, setLocalQuartier] = useState("");
  const [subSearch, setSubSearch] = useState("");
  const [pendingSearch, setPendingSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscriber | null>(null);
  const [subForm, setSubForm] = useState<SubForm>(emptySubForm);

  const [readingOpen, setReadingOpen] = useState(false);
  const [readingForm, setReadingForm] = useState<ReadingForm>(emptyReadingForm);
  const [readingSearch, setReadingSearch] = useState("");
  const [readingQuartierFilter, setReadingQuartierFilter] = useState("");

  const [payOpen, setPayOpen] = useState(false);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payForm, setPayForm] = useState<PayForm>(emptyPayForm);

  const [genResult, setGenResult] = useState<string | null>(null);

  const effectiveSite = siteId || lockedSiteId || localSite || "";
  const visibleSubscribers = subscribers.filter((s) => {
    if (effectiveSite && s.siteId !== effectiveSite) return false;
    if (localQuartier && s.quartier !== localQuartier) return false;
    return true;
  });
  const searchedSubscribers = visibleSubscribers.filter((s) => {
    const q = subSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.reference.toLowerCase().includes(q) ||
      s.fullName.toLowerCase().includes(q) ||
      (s.quartier ?? "").toLowerCase().includes(q) ||
      (s.phone ?? "").includes(q)
    );
  });
  const searchedPending = pending.filter((r) => {
    const q = pendingSearch.trim().toLowerCase();
    if (!q) return true;
    return r.reference.toLowerCase().includes(q) || r.fullName.toLowerCase().includes(q) || r.siteCode.toLowerCase().includes(q);
  });

  const filteredReadingSubs = subscribers.filter((s) => {
    if (readingQuartierFilter && s.quartier !== readingQuartierFilter) return false;
    const q = readingSearch.trim().toLowerCase();
    if (q && !s.reference.toLowerCase().includes(q) && !s.fullName.toLowerCase().includes(q) && !(s.quartier ?? "").toLowerCase().includes(q)) return false;
    return true;
  });
  const selectedReadingSub = subscribers.find((s) => s.id === readingForm.subscriberId);

  const loadSubscribers = useCallback(async () => {
    setLoadingSubs(true);
    setFailure("");
    try {
      const params: { size: number; siteId?: string } = { size: 500 };
      if (lockedSiteId) params.siteId = lockedSiteId;
      const page = await api.subscribers.search(params);
      setSubscribers(page.items ?? []);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setLoadingSubs(false);
    }
  }, [lockedSiteId, t]);

  const loadPending = useCallback(async () => {
    setLoadingPending(true);
    setFailure("");
    try {
      const rows = await api.readings.pending({
        siteId: effectiveSite || undefined,
        year: Number(year),
        month: Number(month),
      });
      setPending(rows ?? []);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setLoadingPending(false);
    }
  }, [effectiveSite, year, month, t]);

  const loadInvoices = useCallback(async () => {
    setLoadingInv(true);
    setFailure("");
    try {
      const page = await api.invoices.list({
        siteId: effectiveSite || undefined,
        year: Number(year),
        month: Number(month),
        size: 200,
      });
      setInvoices(page.items ?? []);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setLoadingInv(false);
    }
  }, [effectiveSite, year, month, t]);

  useEffect(() => {
    void loadSubscribers();
  }, [loadSubscribers]);

  useEffect(() => {
    if (notice) {
      toast.success(notice);
      setNotice("");
    }
  }, [notice, toast]);

  const openCreate = () => {
    setFailure("");
    setEditingSub(null);
    setSubForm({ ...emptySubForm, siteId: effectiveSite });
    setQuartierSelect("");
    setCreateOpen(true);
  };

  const openEdit = (sub: Subscriber) => {
    setFailure("");
    setEditingSub(sub);
    setSubForm({
      fullName: sub.fullName,
      phone: sub.phone ?? "",
      address: sub.address ?? "",
      category: sub.category,
      siteId: sub.siteId,
      meterSerial: sub.meterSerial ?? "",
      initialIndex: String(sub.initialIndex ?? 0),
      quartier: sub.quartier ?? "",
      commune: sub.commune ?? "Goma",
      meterCaliber: sub.meterCaliber ?? "15",
    });
    setQuartierSelect(
      combinedQuartiers.includes(sub.quartier ?? "") ? (sub.quartier ?? "") : sub.quartier ? "__other__" : "",
    );
    setCreateOpen(true);
  };

  const saveSubscriber = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const body = {
        fullName: subForm.fullName,
        phone: subForm.phone || null,
        address: subForm.address || null,
        category: subForm.category,
        siteId: subForm.siteId,
        meterSerial: subForm.meterSerial || null,
        initialIndex: Number(subForm.initialIndex) || 0,
        quartier: subForm.quartier || null,
        commune: subForm.commune || null,
        meterCaliber: subForm.meterCaliber || null,
      };
      if (editingSub) {
        const updated = await api.subscribers.update(editingSub.id, {
          reference: editingSub.reference,
          ...body,
          status: editingSub.status,
          notes: null,
          payerType: editingSub.payerType ?? "PRIVE",
        });
        setSubscribers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        setNotice(t.accounting.billingSubscriberUpdated);
      } else {
        const created = await api.subscribers.create({
          reference: null,
          ...body,
          status: "ACTIF",
          notes: null,
          payerType: "PRIVE",
        });
        setSubscribers((prev) => [created, ...prev]);
        setNotice(t.accounting.billingSubscriberCreated);
      }
      setCreateOpen(false);
      setEditingSub(null);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const deactivateSubscriber = async (sub: Subscriber) => {
    if (!window.confirm(t.accounting.billingSubDeactivateConfirm)) return;
    setBusy(true);
    setFailure("");
    try {
      const updated = await api.subscribers.suspend(sub.id, { reason: t.accounting.billingSubDeactivateReason });
      setSubscribers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setNotice(t.accounting.billingSubscriberDeactivated);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const reactivateSubscriber = async (sub: Subscriber) => {
    setBusy(true);
    setFailure("");
    try {
      const updated = await api.subscribers.restore(sub.id, { reason: t.accounting.billingSubReactivateReason });
      setSubscribers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setNotice(t.accounting.billingSubscriberReactivated);
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const openReading = (sub?: PendingReading | Subscriber) => {
    setFailure("");
    const today = new Date().toISOString().slice(0, 10);
    setReadingSearch("");
    setReadingQuartierFilter("");
    setReadingForm({
      ...emptyReadingForm,
      subscriberId: sub ? ( (sub as PendingReading).subscriberId ?? (sub as Subscriber).id ) : "",
      readOn: today,
      periodYear: year,
      periodMonth: month,
    });
    setReadingOpen(true);
  };

  const createReading = async (event: React.FormEvent) => {
    event.preventDefault();
    if (selectedReadingSub && Number(readingForm.currentIndex) < (selectedReadingSub.lastIndex ?? 0)) {
      setFailure(t.accounting.billingReadingIndexError);
      return;
    }
    setBusy(true);
    setFailure("");
    try {
      await api.readings.create({
        subscriberId: readingForm.subscriberId,
        currentIndex: Number(readingForm.currentIndex),
        readOn: readingForm.readOn || null,
        periodYear: Number(readingForm.periodYear),
        periodMonth: Number(readingForm.periodMonth),
        source: "RELEVE",
      });
      setReadingOpen(false);
      setNotice(t.accounting.billingReadingSaved);
      void loadPending();
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const generateInvoices = async () => {
    setBusy(true);
    setFailure("");
    setGenResult(null);
    try {
      const res = await api.invoices.generate(Number(year), Number(month), effectiveSite || null);
      const genTemplate = t.accounting.billingGenResult;
      setGenResult(
        genTemplate
          .replace("{issued}", String(res.issued))
          .replace("{skipped}", String(res.skipped))
          .replace("{without}", String(res.withoutReading))
          .replace("{total}", money(res.total, lang)),
      );
      setNotice(t.accounting.billingBillingLaunched);
      void loadInvoices();
      void loadPending();
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  const openPay = (inv: Invoice) => {
    setPayInvoice(inv);
    setPayForm({ amount: String(inv.balance), method: "ESPECES", payerName: inv.subscriberName });
    setPayOpen(true);
  };

  const recordPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!payInvoice) return;
    setBusy(true);
    setFailure("");
    try {
      await api.payments.pay({
        invoiceId: payInvoice.id,
        amount: Number(payForm.amount),
        method: payForm.method,
        payerName: payForm.payerName || null,
        idempotencyKey: `pay-${Date.now()}`,
      });
      setPayOpen(false);
      setPayInvoice(null);
      setNotice(t.accounting.billingPaymentSaved);
      void loadInvoices();
    } catch (error) {
      setFailure(errorText(error, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageTitle
        title={t.accounting.billingTitle}
        subtitle={t.accounting.billingSubtitle}
        actions={
          <div className="flex items-center gap-2">
            {!siteId && !lockedSiteId && (
              <Select value={localSite} onChange={(e) => setLocalSite(e.target.value)}>
                <option value="">Tous les sites</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </Select>
            )}
            <Input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-20"
            />
            <Input
              type="number"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-16"
            />
            <Button size="sm" variant="secondary" loading={loadingSubs || loadingPending || loadingInv} onClick={() => { void loadSubscribers(); void loadPending(); void loadInvoices(); }}>
              {t.accounting.billingRefresh}
            </Button>
          </div>
        }
      />

      {failure && <Alert tone="danger">{failure}</Alert>}
      {genResult && <Alert tone="water">{genResult}</Alert>}

      {/* Site distribution summary */}
      <Card title={t.accounting.billingSiteDistribution} subtitle={t.accounting.billingSiteDistributionHint}>
        <div className="flex flex-wrap gap-2">
          {canSeeAllSites && (
            <button
              type="button"
              onClick={() => setLocalSite("")}
              className={`rounded-md border px-3 py-1.5 text-[0.82rem] transition ${
                localSite === "" ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white text-ink-600 hover:bg-sand-50"
              }`}
            >
              {t.accounting.billingAllSites} · {subscribers.length}
            </button>
          )}
          {availableSites.map((s) => {
            const count = subscribers.filter((sub) => sub.siteId === s.id).length;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setLocalSite(s.id)}
                className={`rounded-md border px-3 py-1.5 text-[0.82rem] transition ${
                  localSite === s.id ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white text-ink-600 hover:bg-sand-50"
                }`}
              >
                {s.code} · {count}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Quartier distribution summary (les abonnés sont enregistrés par quartier) */}
      <Card title={t.accounting.billingQuartierDistribution} subtitle={t.accounting.billingQuartierDistributionHint}>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setLocalQuartier("")}
            className={`rounded-md border px-3 py-1.5 text-[0.82rem] transition ${
              localQuartier === "" ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white text-ink-600 hover:bg-sand-50"
            }`}
          >
            {t.accounting.billingAllQuartiers} · {subscribers.length}
          </button>
          {Array.from(new Set(subscribers.map((s) => s.quartier).filter(Boolean) as string[]))
            .sort()
            .map((q) => {
              const count = subscribers.filter((sub) => sub.quartier === q).length;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => setLocalQuartier(q)}
                  className={`rounded-md border px-3 py-1.5 text-[0.82rem] transition ${
                    localQuartier === q ? "border-brand-600 bg-brand-50 text-brand-700" : "border-line bg-white text-ink-600 hover:bg-sand-50"
                  }`}
                >
                  {q} · {count}
                </button>
              );
            })}
        </div>
      </Card>

      {/* Subscribers */}
      <Card
        title={t.accounting.billingSubscribers}
        subtitle={t.accounting.billingSubscribersHint}
        actions={
          <div className="flex items-center gap-2">
            <Input value={subSearch} onChange={(e) => setSubSearch(e.target.value)} placeholder="Rechercher…" className="w-44" />
            <Button size="sm" onClick={openCreate}>
              {t.accounting.billingNewSubscriber}
            </Button>
          </div>
        }
      >
        <Table
          rows={searchedSubscribers}
          keyOf={(r) => r.id}
          loading={loadingSubs}
          empty={t.accounting.billingSubNone}
          columns={[
            { header: t.common.reference, cell: (r) => <span className="code-id">{r.reference}</span> },
            { header: t.accounting.billingSubName, cell: (r) => r.fullName },
            { header: t.accounting.billingSubCategory, cell: (r) => r.category },
            { header: t.common.site, cell: (r) => r.siteCode },
            { header: t.accounting.billingSubQuartier, cell: (r) => r.quartier ?? "—" },
            { header: t.accounting.billingSubLastIndex, align: "right", cell: (r) => number(r.lastIndex ?? 0, lang, 2) },
            { header: t.common.status, cell: (r) => r.status },
            {
              header: t.common.actions,
              align: "right",
              cell: (r) => (
                <div className="flex flex-wrap justify-end gap-1">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(r)}>
                    {t.accounting.edit}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => openReading(r)}>
                    {t.accounting.billingEnterReading}
                  </Button>
                  {r.status === "ACTIF" ? (
                    <Button size="sm" variant="danger" onClick={() => void deactivateSubscriber(r)}>
                      {t.accounting.deactivate}
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => void reactivateSubscriber(r)}>
                      {t.accounting.reactivate}
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* Pending readings */}
      <Card
        title={t.accounting.billingPendingReadings}
        subtitle={t.accounting.billingPendingHint}
        actions={
          <div className="flex items-center gap-2">
            <Input value={pendingSearch} onChange={(e) => setPendingSearch(e.target.value)} placeholder="Rechercher…" className="w-44" />
            <Button size="sm" onClick={() => openReading()}>
              {t.accounting.billingEnterReading}
            </Button>
          </div>
        }
      >
        <Table
          rows={searchedPending}
          keyOf={(r) => r.subscriberId}
          loading={loadingPending}
          empty={t.accounting.billingPendingEmpty}
          columns={[
            { header: t.common.reference, cell: (r) => <span className="code-id">{r.reference}</span> },
            { header: t.accounting.billingSubName, cell: (r) => r.fullName },
            { header: t.common.site, cell: (r) => r.siteCode },
            { header: t.accounting.billingSubLastIndex, align: "right", cell: (r) => number(r.lastIndex ?? 0, lang, 2) },
            { header: t.common.period, cell: (r) => r.lastPeriod ?? "—" },
            { header: t.accounting.billingPendingHeader, cell: () => `${String(month).padStart(2, "0")}/${year}` },
                        { header: t.common.actions, align: "right", cell: (r) => (
                <Button size="sm" variant="secondary" onClick={() => openReading(r)}>
                  {t.accounting.billingEnterReading}
                </Button>
              ),
            },
          ]}
        />
      </Card>

      {/* Generate invoices */}
      <Card title={t.accounting.billingGenerate} subtitle={t.accounting.billingGenerateHint}>
        <div className="flex items-center gap-3">
          <Button loading={busy} onClick={() => void generateInvoices()}>
            {t.accounting.billingGenerateBtn}
          </Button>
          <span className="text-[0.82rem] text-ink-400">
            {t.accounting.billingPeriodLabel
              .replace("{year}", year)
              .replace("{month}", String(month).padStart(2, "0"))
              .replace("{site}", effectiveSite ? sites.find((s) => s.id === effectiveSite)?.code ?? effectiveSite : t.accounting.billingAllSitesWord)}
          </span>
        </div>
      </Card>

      {/* Invoices */}
      <Card
        title="Factures"
        subtitle={t.accounting.billingInvoicesHint}
        actions={
          <Button size="sm" variant="secondary" loading={loadingInv} onClick={() => void loadInvoices()}>
            Actualiser
          </Button>
        }
      >
        <Table
          rows={invoices}
          keyOf={(r) => r.id}
          loading={loadingInv}
          empty={t.accounting.billingInvoiceNone}
          columns={[
            { header: t.accounting.billingInvoiceNumber, cell: (r) => <span className="code-id">{r.number}</span> },
            { header: t.accounting.billingInvoiceSubscriber, cell: (r) => r.subscriberName },
            { header: t.accounting.billingInvoiceVolume, align: "right", cell: (r) => number(r.volume, lang, 2) },
            { header: t.accounting.billingInvoiceTotal, align: "right", cell: (r) => money(r.total, lang) },
            { header: t.accounting.billingInvoicePaid, align: "right", cell: (r) => money(r.paidAmount, lang) },
            { header: t.accounting.billingInvoiceBalance, align: "right", cell: (r) => <strong>{money(r.balance, lang)}</strong> },
            {
              header: t.accounting.billingInvoiceStatus,
              cell: (r) => (
                <Badge tone={r.status === "PAYEE" ? "success" : r.status === "PARTIELLE" ? "warning" : "danger"}>
                  {r.status}
                </Badge>
              ),
            },
            {
              header: "Action",
              align: "right",
              cell: (r) =>
                r.status !== "PAYEE" && r.status !== "ANNULEE" ? (
                  <Button size="sm" variant="secondary" onClick={() => openPay(r)}>
                    {t.accounting.billingCollect}
                  </Button>
                ) : null,
            },
          ]}
        />
      </Card>

      {/* Create subscriber modal */}
      <Modal
        open={createOpen}
        title={editingSub ? t.accounting.billingEditSubTitle : t.accounting.billingNewSubTitle}
        onClose={() => { if (!busy) setCreateOpen(false); }}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setCreateOpen(false)}>
              {t.accounting.billingSubCancel}
            </Button>
            <Button type="submit" form="sub-create-form" loading={busy}>
              {t.accounting.billingSubSave}
            </Button>
          </>
        }
      >
        <form id="sub-create-form" onSubmit={saveSubscriber} className="space-y-4">
          {failure && <Alert tone="danger">{failure}</Alert>}
          <Field label={t.accounting.billingSubFullName}>
            <Input value={subForm.fullName} onChange={(e) => setSubForm({ ...subForm, fullName: e.target.value })} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.billingSubPhone}>
              <Input value={subForm.phone} onChange={(e) => setSubForm({ ...subForm, phone: e.target.value })} />
            </Field>
            <Field label={t.accounting.billingSubCategoryLabel}>
              <Select value={subForm.category} onChange={(e) => setSubForm({ ...subForm, category: e.target.value })}>
                <option value="MENAGE">Ménage</option>
                <option value="COMMERCE">Commerce</option>
                <option value="INSTITUTION">Institution</option>
                <option value="BORNE_FONTAINE">Borne fontaine</option>
              </Select>
            </Field>
          </div>
          <Field label={t.accounting.billingSubSiteLabel}>
                          <Select value={subForm.siteId} onChange={(e) => setSubForm({ ...subForm, siteId: e.target.value })} required>
              <option value="">—</option>
              {availableSites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t.accounting.billingSubAddress}>
            <Input value={subForm.address} onChange={(e) => setSubForm({ ...subForm, address: e.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.billingSubQuartier}>
              <Select
                value={quartierSelect || (combinedQuartiers.includes(subForm.quartier) ? subForm.quartier : "__other__")}
                onChange={(e) => {
                  const v = e.target.value;
                  setQuartierSelect(v);
                  if (v !== "__other__") setSubForm({ ...subForm, quartier: v });
                }}
              >
                <option value="">—</option>
                {combinedQuartiers.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
                <option value="__other__">{t.accounting.billingQuartierOther}</option>
              </Select>
            </Field>
            <Field label={t.accounting.billingSubCommune}>
              <Input value={subForm.commune} onChange={(e) => setSubForm({ ...subForm, commune: e.target.value })} />
            </Field>
          </div>
          {quartierSelect === "__other__" && (
            <Field label={t.accounting.billingQuartierNew}>
              <Input
                value={subForm.quartier}
                onChange={(e) => setSubForm({ ...subForm, quartier: e.target.value })}
                placeholder={t.accounting.billingQuartierNew}
                required
              />
            </Field>
          )}

          {isAdmin && (
            <div className="flex items-center gap-2 rounded-md border border-dashed border-line bg-sand-50 px-3 py-2">
              <Input
                value={newQuartier}
                onChange={(e) => setNewQuartier(e.target.value)}
                placeholder={t.accounting.billingQuartierAddHint}
                className="flex-1"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={!newQuartier.trim()}
                onClick={() => {
                  const v = newQuartier.trim();
                  if (!v || combinedQuartiers.includes(v)) return;
                  const next = [...customQuartiers, v];
                  setCustomQuartiers(next);
                  saveCustomQuartiers(next);
                  setNewQuartier("");
                  toast.success(t.accounting.billingQuartierAdded);
                }}
              >
                {t.accounting.billingQuartierAdd}
              </Button>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.billingSubMeterSerial}>
              <Input value={subForm.meterSerial} onChange={(e) => setSubForm({ ...subForm, meterSerial: e.target.value })} />
            </Field>
            <Field label={t.accounting.billingSubInitialIndex}>
              <Input type="number" value={subForm.initialIndex} onChange={(e) => setSubForm({ ...subForm, initialIndex: e.target.value })} />
            </Field>
          </div>
          <Field label={t.accounting.billingSubMeterCaliber}>
            <Input value={subForm.meterCaliber} onChange={(e) => setSubForm({ ...subForm, meterCaliber: e.target.value })} />
          </Field>
        </form>
      </Modal>

      {/* Add reading modal */}
      <Modal
        open={readingOpen}
        title={t.accounting.billingReadingTitle}
        onClose={() => { if (!busy) setReadingOpen(false); }}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setReadingOpen(false)}>
              {t.accounting.billingReadingCancel}
            </Button>
            <Button type="submit" form="reading-form" loading={busy}>
              {t.accounting.billingReadingSave}
            </Button>
          </>
        }
      >
        <form id="reading-form" onSubmit={createReading} className="space-y-4">
          {failure && <Alert tone="danger">{failure}</Alert>}
                     <Field label={t.accounting.billingReadingSearch}>
            <Input value={readingSearch} onChange={(e) => setReadingSearch(e.target.value)} placeholder={t.accounting.billingReadingSearchPlaceholder} />
          </Field>
          <Field label={t.accounting.billingSubQuartier}>
            <Select value={readingQuartierFilter} onChange={(e) => setReadingQuartierFilter(e.target.value)}>
              <option value="">{t.accounting.billingAllQuartiers}</option>
              {combinedQuartiers.map((q) => (
                <option key={q} value={q}>{q}</option>
              ))}
            </Select>
          </Field>
          <Field label={t.accounting.billingReadingSubscriber}>
            <Select value={readingForm.subscriberId} onChange={(e) => setReadingForm({ ...readingForm, subscriberId: e.target.value })} required>
              <option value="">—</option>
              {filteredReadingSubs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.reference} · {s.fullName}{s.quartier ? ` · ${s.quartier}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          {selectedReadingSub && (
            <div className="rounded-md border border-line bg-sand-50 px-3 py-2 text-[0.82rem] text-ink-600">
              Dernier index : {number(selectedReadingSub.lastIndex ?? 0, lang, 2)} · Période : {selectedReadingSub.lastPeriod ?? "—"}
              {readingForm.currentIndex && (
                <span className="ml-2 font-medium text-ink-800">
                  → Volume : {number(Math.max(0, Number(readingForm.currentIndex) - (selectedReadingSub.lastIndex ?? 0)), lang, 2)}
                </span>
              )}
            </div>
          )}
          <Field label={t.accounting.billingReadingCurrentIndex}>
            <Input type="number" step="0.01" value={readingForm.currentIndex} onChange={(e) => setReadingForm({ ...readingForm, currentIndex: e.target.value })} required />
          </Field>
          <Field label={t.accounting.billingReadingDate}>
            <Input type="date" value={readingForm.readOn} onChange={(e) => setReadingForm({ ...readingForm, readOn: e.target.value })} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.billingReadingYear}>
              <Input type="number" value={readingForm.periodYear} onChange={(e) => setReadingForm({ ...readingForm, periodYear: e.target.value })} required />
            </Field>
            <Field label={t.accounting.billingReadingMonth}>
              <Input type="number" value={readingForm.periodMonth} onChange={(e) => setReadingForm({ ...readingForm, periodMonth: e.target.value })} required />
            </Field>
          </div>
        </form>
      </Modal>

      {/* Pay modal */}
      <Modal
        open={payOpen}
        title={t.accounting.billingPayTitle}
        onClose={() => { if (!busy) { setPayOpen(false); setPayInvoice(null); } }}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => { setPayOpen(false); setPayInvoice(null); }}>
              {t.accounting.billingPayCancel}
            </Button>
            <Button type="submit" form="pay-form" loading={busy}>
              {t.accounting.billingPaySave}
            </Button>
          </>
        }
      >
        <form id="pay-form" onSubmit={recordPayment} className="space-y-4">
          {failure && <Alert tone="danger">{failure}</Alert>}
          {payInvoice && (
            <div className="rounded-md border border-line bg-sand-50 px-3 py-2 text-[0.84rem]">
              <strong>{payInvoice.number}</strong> · {payInvoice.subscriberName} · solde {money(payInvoice.balance, lang)}
            </div>
          )}
          <Field label={t.accounting.billingPayAmount}>
            <Input type="number" step="0.01" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} required />
          </Field>
          <Field label={t.accounting.billingPayMethod}>
            <Select value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}>
              <option value="ESPECES">{t.accounting.billingPayCash}</option>
              <option value="MOBILE_MONEY">{t.accounting.billingPayMobile}</option>
              <option value="VIREMENT">{t.accounting.billingPayTransfer}</option>
              <option value="CHEQUE">{t.accounting.billingPayCheque}</option>
            </Select>
          </Field>
          <Field label={t.accounting.billingPayPayer}>
            <Input value={payForm.payerName} onChange={(e) => setPayForm({ ...payForm, payerName: e.target.value })} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
