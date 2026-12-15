import {
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { api } from "../../app/api";
import type {
  AccountingOverview,
  AccountingPeriod,
  AccountingSummary,
  AccountView,
  AgingReport,
  AssetView,
  BudgetRow,
  ChargeItem,
  ClosingReport,
  CompanyIdentity,
  Deposit,
  ExpenseView,
  FinancialStatements,
  JournalReport,
  ManualEntryView,
  MeterRental,
  PenaltySettings,
  Site,
  SupplierAgingReport,
  SupplierInvoiceView,
  SupplierView,
  TrialBalanceReport,
  VatReport,
} from "../../app/api";
import { errorText } from "../../app/errors";
import { currentPeriod, date, dateTime, money, number, period as periodLabel, today } from "../../app/format";
import { useAppI18n } from "../../app/i18n";
import { appFr } from "../../i18n/appFr";
import { appEn } from "../../i18n/appEn";
import { useSession } from "../../app/session";
import { Alert, Badge, Button, Card, Field, IconButton, Input, Modal, PageTitle, Select, StatStrip, Table, type Tone } from "../../app/ui";
import { Report, printReport, downloadReportAsWord } from "../../app/report";
import { accountLabel, chargeLabel, entryLabel, siteLabel } from "../i18nData";
import Audit from "./Audit";
import Users from "./Users";
import Billing from "./Billing";
import Bornes from "./Bornes";
import { Approvals, Messages } from "./Collaboration";

type Tab =
  | "overview"
  | "recovery"
  | "journal"
  | "ledger"
  | "statements"
  | "vat"
  | "expenses"
  | "suppliers"
  | "assets"
  | "budget"
  | "closing"
  | "charges"
  | "billing"
  | "bornes"
  | "users"
  | "audit"
  | "approvals"
  | "messages";

const EXPENSE_CATEGORIES = [
  "PRODUITS",
  "ENERGIE",
  "ENTRETIEN",
  "PERSONNEL",
  "LOCATION",
  "TRANSPORT",
  "IMPOTS",
  "FINANCIER",
  "ADMINISTRATIF",
  "AUTRE",
];

const ATTENTION_DOT: Record<Tone, string> = {
  neutral: "bg-ink-400",
  water: "bg-water-600",
  navy: "bg-navy-900",
  danger: "bg-danger-600",
  success: "bg-emerald-700",
  warning: "bg-amber-500",
};

const ASSET_CATEGORIES = [
  "PRODUCTION",
  "RESEAU",
  "RESERVOIR",
  "COMPTEUR",
  "BATIMENT",
  "VEHICULE",
  "INFORMATIQUE",
  "AUTRE",
];

/** Le journal peut compter des milliers de lignes sur un exercice : on le pagine côté client. */
const JOURNAL_PAGE_SIZE = 100;
const TRIAL_PAGE_SIZE = 50;
const EXPENSE_PAGE_SIZE = 50;

function csv(rows: (string | number)[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell ?? "");
          return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(";"),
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

type Paged<Row> = {
  rows: Row[];
  pageIndex: number;
  pageCount: number;
  first: number;
  last: number;
  total: number;
};

/** Découpe une liste pour n'afficher qu'une page à la fois. */
function paginate<Row>(all: Row[], page: number, size: number): Paged<Row> {
  const pageCount = Math.max(1, Math.ceil(all.length / size));
  const pageIndex = Math.min(Math.max(0, page), pageCount - 1);
  const start = pageIndex * size;
  return {
    rows: all.slice(start, start + size),
    pageIndex,
    pageCount,
    first: all.length === 0 ? 0 : start + 1,
    last: Math.min(start + size, all.length),
    total: all.length,
  };
}

/** Rangée de pagination, à placer dans le pied du tableau. */
function PageFooterRow({
  colSpan,
  paging,
  onChange,
}: {
  colSpan: number;
  paging: Paged<unknown>;
  onChange: (page: number) => void;
}) {
  const { t, lang } = useAppI18n();
  if (paging.pageCount <= 1) return null;
  return (
    <tr className="border-t border-line/60 font-normal text-ink-500">
      <td colSpan={colSpan} className="px-5 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="code-id">
            {number(paging.first, lang, 0)}–{number(paging.last, lang, 0)} {t.common.of}{" "}
            {number(paging.total, lang, 0)}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={paging.pageIndex === 0}
              onClick={() => onChange(paging.pageIndex - 1)}
            >
              {t.common.previous}
            </Button>
            <span className="code-id">
              {t.common.page} {paging.pageIndex + 1} / {paging.pageCount}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={paging.pageIndex + 1 >= paging.pageCount}
              onClick={() => onChange(paging.pageIndex + 1)}
            >
              {t.common.next}
            </Button>
          </div>
        </div>
      </td>
    </tr>
  );
}

type EntryLineForm = { accountCode: string; label: string; debit: string; credit: string };

function TabIcon({ tab }: { tab: Tab }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "h-[17px] w-[17px]",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (tab) {
    case "overview":
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
        </svg>
      );
    case "recovery":
      return (
        <svg {...common}>
          <path d="M3.5 9.5h13a3 3 0 0 1 3 3v4.5a2 2 0 0 1-2 2h-14a2 2 0 0 1-2-2V11.5a2 2 0 0 1 2-2Z" />
          <path d="M3.5 9.5V8a2 2 0 0 1 2-2h9" />
          <circle cx="16.4" cy="14.6" r="1.2" />
        </svg>
      );
    case "journal":
      return (
        <svg {...common}>
          <path d="M6.5 3.5h9a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z" />
          <path d="M9 8h5M9 11.5h5M9 15h3" />
        </svg>
      );
    case "ledger":
      return (
        <svg {...common}>
          <path d="M4 20h16" />
          <path d="M6.5 20v-5.5M12 20V7.5M17.5 20v-9" />
          <path d="M4.5 4.5h5M14.5 4.5h5" />
        </svg>
      );
    case "statements":
      return (
        <svg {...common}>
          <path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5a1.5 1.5 0 0 1 1-1.5Z" />
          <path d="M14 3.7V8h4.3" />
          <path d="M9.5 16.5v-3M12 16.5v-4.5M14.5 16.5v-2" />
        </svg>
      );
    case "vat":
      return (
        <svg {...common}>
          <circle cx="8.2" cy="8.2" r="2.4" />
          <circle cx="15.8" cy="15.8" r="2.4" />
          <path d="M18.5 5.5 5.5 18.5" />
        </svg>
      );
    case "expenses":
      return (
        <svg {...common}>
          <path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2v-17Z" />
          <path d="M9 8h6M9 12h6" />
        </svg>
      );
    case "suppliers":
      return (
        <svg {...common}>
          <path d="M3.5 7.5h9v9h-9z" />
          <path d="M12.5 11h3.8l3.2 3.2v2.3h-7z" />
          <circle cx="7" cy="18.2" r="1.6" />
          <circle cx="17" cy="18.2" r="1.6" />
        </svg>
      );
    case "assets":
      return (
        <svg {...common}>
          <path d="M4 20.5V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14.5" />
          <path d="M14 10.5h3.5a2 2 0 0 1 2 2v8" />
          <path d="M3 20.5h18" />
          <path d="M7.5 8h3M7.5 11.5h3M7.5 15h3" />
        </svg>
      );
    case "budget":
      return (
        <svg {...common}>
          <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12V3.5Z" />
          <path d="M15.2 3.9A8.5 8.5 0 0 1 20.1 8.8h-4.9V3.9Z" />
        </svg>
      );
    case "closing":
      return (
        <svg {...common}>
          <rect x="4.5" y="10.5" width="15" height="9.5" rx="1.8" />
          <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" />
          <path d="M9.5 15.3h1.2M13.3 15.3h1.2" />
        </svg>
      );
    case "charges":
      return (
        <svg {...common}>
          <path d="M12 3.5c3.2 4 5.6 6.9 5.6 9.8A5.6 5.6 0 0 1 6.4 13.3c0-2.9 2.4-5.8 5.6-9.8Z" />
        </svg>
      );
    case "approvals":
      return (
        <svg {...common}>
          <path d="M9 4.5h6M6.5 7.5h11a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5V9a1.5 1.5 0 0 1 1.5-1.5Z" />
          <path d="m9 13.5 2.2 2.2 4.1-4.4" />
        </svg>
      );
    case "messages":
      return (
        <svg {...common}>
          <path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H9l-4 3.5v-3.5H4A1.5 1.5 0 0 1 2.5 15V7A1.5 1.5 0 0 1 4 5.5Z" />
          <path d="M7 10h10M7 12.8h6" />
        </svg>
      );
    case "users":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 20c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
          <path d="M16 5.6a3 3 0 0 1 0 5.8" />
          <path d="M17.5 15.4c2 .7 3 2.2 3 4.6" />
        </svg>
      );
    case "audit":
      return (
        <svg {...common}>
          <path d="M12 3.5 20 7v5.5c0 4.3-3.2 7.3-8 8.5-4.8-1.2-8-4.2-8-8.5V7l8-3.5Z" />
          <path d="m8.8 11.8 2.2 2.2 4.2-4.4" />
        </svg>
      );
    default:
      return null;
  }
}

/** Bornes et mémorisation de la largeur du rail latéral. */
const RAIL_DEFAULT = 248;
const RAIL_MIN = 208;
const RAIL_MAX = 360;
const RAIL_STORAGE_KEY = "regideso.railWidth";

const clampRail = (width: number) => Math.min(RAIL_MAX, Math.max(RAIL_MIN, Math.round(width)));

function ActionsMenu({
  items,
  label = "Actions",
}: {
  items: { label: string; onClick: () => void; danger?: boolean; disabled?: boolean }[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!open) return;
    const btn = btnRef.current;
    if (btn) {
      const r = btn.getBoundingClientRect();
      setPos({ top: r.bottom + 4, left: Math.max(8, r.right - 160) });
    }
    const onPointer = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      if (btnRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center justify-center gap-1 rounded-md border border-transparent px-1.5 py-0.5 text-[0.72rem] font-medium text-ink-600 transition hover:border-line hover:bg-sand-100/70 hover:text-ink-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
      >
        {label} <span className="text-[0.6rem]">▾</span>
      </button>
      {open && (
        <div
          ref={menuRef}
          style={{ position: "fixed", top: pos.top, left: pos.left, zIndex: 60 }}
          className="min-w-[150px] overflow-hidden rounded-md border border-line bg-white shadow-[0_18px_40px_-18px_rgba(15,35,60,0.35)] dark:border-neutral-800 dark:bg-neutral-900"
        >
          {items.map((item, index) => (
            <button
              key={index}
              type="button"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={`block w-full px-3 py-1.5 text-left text-[0.78rem] transition ${
                item.danger
                  ? "text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-900/20"
                  : "text-ink-700 hover:bg-sand-50 dark:text-neutral-200 dark:hover:bg-neutral-800"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export default function Accounting({
  jump,
}: {
  /** Fiche choisie dans la recherche globale : onglet à ouvrir. */
  jump?: { tab: string; q: string; nonce: number } | null;
}) {
  const { t, lang } = useAppI18n();
  const dict = lang === "en" ? appEn : appFr;
  const { user, logout } = useSession();
  const initial = currentPeriod();
  // Tous les rôles comptables voient et manipulent la même chose : la
  // comptabilité n'est pas cloisonnée par rôle au-delà de l'accès global.
  const canEdit = user
    ? ["ADMIN", "DIRECTEUR", "CHEF_AGENCE", "CHEF_RECETTES", "FINANCE", "COORDINATEUR_FINANCE"].includes(
        user.role,
      )
    : false;
  const canManageExpenseCategories = user?.role === "ADMIN";
  const canManageCharges = user?.role === "ADMIN";

  const [tab, setTab] = useState<Tab>(
    user?.role === "CHEF_AGENCE" || user?.role === "CHEF_RECETTES" ? "billing" : "overview",
  );
  /** Recherche globale : la liste de l'onglet visé est filtrée sur ce texte. */
  const [jumpQuery, setJumpQuery] = useState("");
  const [jumpTab, setJumpTab] = useState("");

  const [railWidth, setRailWidth] = useState(() => {
    const stored = Number(window.localStorage.getItem(RAIL_STORAGE_KEY));
    return Number.isFinite(stored) && stored >= RAIL_MIN && stored <= RAIL_MAX
      ? Math.round(stored)
      : RAIL_DEFAULT;
  });
  const [resizingRail, setResizingRail] = useState(false);
  const railDrag = useRef<{ startX: number; startWidth: number } | null>(null);
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState(user?.siteId ?? "");
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [asOf, setAsOf] = useState(today());
  const [from, setFrom] = useState(`${initial.year}-${String(initial.month).padStart(2, "0")}-01`);
  const [to, setTo] = useState(today());
  const [category, setCategory] = useState("");
  const [chargeQuery, setChargeQuery] = useState("");
  const [chargeKind, setChargeKind] = useState("");
  const [chargeStatus, setChargeStatus] = useState<"" | "active" | "inactive">("");

  const [overview, setOverview] = useState<AccountingOverview | null>(null);
  const [previousOverview, setPreviousOverview] = useState<AccountingOverview | null>(null);
  const [attentionAging, setAttentionAging] = useState<AgingReport | null>(null);
  const [attentionBudget, setAttentionBudget] = useState<BudgetRow[]>([]);
  const [attentionClosing, setAttentionClosing] = useState<ClosingReport | null>(null);
  const [aging, setAging] = useState<AgingReport | null>(null);
  const [journal, setJournal] = useState<JournalReport | null>(null);
  const [journalPage, setJournalPage] = useState(0);
  const [trialPage, setTrialPage] = useState(0);
  const [expensePage, setExpensePage] = useState(0);
  const [summary, setSummary] = useState<AccountingSummary | null>(null);
  const [trial, setTrial] = useState<TrialBalanceReport | null>(null);
  const [statements, setStatements] = useState<FinancialStatements | null>(null);
  const [vat, setVat] = useState<VatReport | null>(null);
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [charges, setCharges] = useState<ChargeItem[]>([]);
  const [rentals, setRentals] = useState<MeterRental[]>([]);
  const [expenses, setExpenses] = useState<ExpenseView[]>([]);
  const [assets, setAssets] = useState<AssetView[]>([]);
  const [budget, setBudget] = useState<BudgetRow[]>([]);
  const [budgetDraft, setBudgetDraft] = useState<Record<string, string>>({});
  const [entries, setEntries] = useState<ManualEntryView[]>([]);
  const [accounts, setAccounts] = useState<AccountView[]>([]);
  const [penalty, setPenalty] = useState<PenaltySettings>({ rate: 2, graceDays: 15 });
  const [company, setCompany] = useState<CompanyIdentity | null>(null);
  const [closing, setClosing] = useState<ClosingReport | null>(null);
  const [suppliers, setSuppliers] = useState<SupplierView[]>([]);
  const [supplierInvoices, setSupplierInvoices] = useState<SupplierInvoiceView[]>([]);
  const [supplierAging, setSupplierAging] = useState<SupplierAgingReport | null>(null);

  const [supplierOpen, setSupplierOpen] = useState(false);
  const [supplierEditingId, setSupplierEditingId] = useState<string | null>(null);
  const [supplierForm, setSupplierForm] = useState({
    code: "",
    name: "",
    taxId: "",
    phone: "",
    address: "",
    category: "PRODUITS",
  });
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [invoiceEditingId, setInvoiceEditingId] = useState<string | null>(null);
  const [invoiceForm, setInvoiceForm] = useState({
    supplierId: "",
    number: "",
    invoiceDate: today(),
    dueDate: today(),
    accountCode: "6010",
    label: "",
    amountHt: "",
    vatAmount: "0",
    reference: "",
  });
  const [payFor, setPayFor] = useState<SupplierInvoiceView | null>(null);
  const [payForm, setPayForm] = useState({
    date: today(),
    amount: "",
    method: "VIREMENT",
    reference: "",
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{ message: string; onConfirm: () => void | Promise<void> } | null>(null);
  const [usdOpen, setUsdOpen] = useState(false);
  const [usdRate, setUsdRate] = useState(() => {
    const stored = Number(window.localStorage.getItem("regideso.usdRate"));
    return Number.isFinite(stored) && stored > 0 ? stored : 2800;
  });

  // Recherche globale : ouvrir l'onglet de la fiche choisie.
  useEffect(() => {
    if (!jump) return;
    setTab(jump.tab as Tab);
    setJumpTab(jump.tab);
    setJumpQuery(jump.q.trim());
    setNotice("");
  }, [jump]);

  // Pagination : tout changement de période, de site ou de filtre repart de la première page.
  useEffect(() => {
    setJournalPage(0);
    setTrialPage(0);
    setExpensePage(0);
  }, [from, to, siteId, tab, jumpQuery, category]);

  const [depositOpen, setDepositOpen] = useState(false);
  const [depositForm, setDepositForm] = useState({ amount: "", bank: "", reference: "", date: today() });
  const [chargeOpen, setChargeOpen] = useState(false);
  const [chargeForm, setChargeForm] = useState({
    id: "",
    code: "",
    label: "",
    kind: "AUTRE",
    defaultAmount: "",
    vatRate: "16",
  });
  const [chargeTarget, setChargeTarget] = useState<{
    row: ChargeItem;
    action: "activate" | "deactivate" | "delete";
  } | null>(null);
  const [chargeTargetBusy, setChargeTargetBusy] = useState(false);
  const [chargeTargetError, setChargeTargetError] = useState("");

  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expenseEditingId, setExpenseEditingId] = useState<string | null>(null);
  const [newExpenseCategory, setNewExpenseCategory] = useState("");
  const [expenseForm, setExpenseForm] = useState({
    date: today(),
    accountCode: "6050",
    label: "",
    supplier: "",
    category: "ENERGIE",
    amountHt: "",
    vatAmount: "0",
    reference: "",
    paid: false,
    paidFrom: "BANQUE",
  });

  const [assetOpen, setAssetOpen] = useState(false);
  const [assetEditingId, setAssetEditingId] = useState<string | null>(null);
  const [assetForm, setAssetForm] = useState({
    code: "",
    label: "",
    category: "PRODUCTION",
    siteId: "",
    acquiredOn: today(),
    cost: "",
    residualValue: "0",
    usefulLifeYears: "10",
    accountCode: "2410",
  });

  const [entryOpen, setEntryOpen] = useState(false);
  const [entryForm, setEntryForm] = useState({
    date: today(),
    journal: "OD",
    label: "",
    document: "",
  });
  const [entryLines, setEntryLines] = useState<EntryLineForm[]>([
    { accountCode: "", label: "", debit: "", credit: "" },
    { accountCode: "", label: "", debit: "", credit: "" },
  ]);

  useEffect(() => {
    window.localStorage.setItem("regideso.usdRate", String(usdRate));
  }, [usdRate]);

  useEffect(() => {
    void api.sites().then(setSites).catch(() => undefined);
    void api.accounting.accounts().then(setAccounts).catch(() => undefined);
    void api.accounting.company().then(setCompany).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (tab === "overview") {
        const periodEnd = `${year}-${String(month).padStart(2, "0")}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`;
        const previous = new Date(year, month - 2, 1);
        const [current, before, agingReport, budgetRows, closingReport] = await Promise.all([
          api.accounting.overview({ year, month, siteId: siteId || undefined }),
          api.accounting
            .overview({
              year: previous.getFullYear(),
              month: previous.getMonth() + 1,
              siteId: siteId || undefined,
            })
            .catch(() => null),
          api.accounting.aging({ siteId: siteId || undefined, asOf: periodEnd }).catch(() => null),
          api.accounting.budget(year).catch(() => null),
          api.accounting.closingCheck({ year, month }).catch(() => null),
        ]);
        setOverview(current);
        setPreviousOverview(before);
        setAttentionAging(agingReport);
        setAttentionBudget(budgetRows ?? []);
        setAttentionClosing(closingReport);
      } else if (tab === "recovery") {
        const [report, settings] = await Promise.all([
          api.accounting.aging({ siteId: siteId || undefined, asOf }),
          api.accounting.penaltySettings(),
        ]);
        setAging(report);
        setPenalty(settings);
      } else if (tab === "journal") {
        const [entriesReport, monthSummary, manual] = await Promise.all([
          api.accounting.journal({ from, to, siteId: siteId || undefined }),
          api.accounting.summary({ year, month, siteId: siteId || undefined }),
          api.accounting.entries({ from, to }),
        ]);
        setJournal(entriesReport);
        setSummary(monthSummary);
        setEntries(manual);
      } else if (tab === "ledger") {
        setTrial(await api.accounting.trialBalance({ from, to, siteId: siteId || undefined }));
      } else if (tab === "statements") {
        setStatements(await api.accounting.statements({ year, month, siteId: siteId || undefined }));
      } else if (tab === "vat") {
        setVat(await api.accounting.vat({ year, month, siteId: siteId || undefined }));
      } else if (tab === "expenses") {
        setExpenses(
          await api.accounting.expenses({ from, to, category: category || undefined }),
        );
      } else if (tab === "suppliers") {
        const [list, invoices, ap] = await Promise.all([
          api.accounting.suppliers(),
          api.accounting.supplierInvoices({ from, to }),
          api.accounting.supplierAging({ asOf }),
        ]);
        setSuppliers(list);
        setSupplierInvoices(invoices);
        setSupplierAging(ap);
      } else if (tab === "assets") {
        setAssets(await api.accounting.assets());
      } else if (tab === "billing" || tab === "bornes") {
        // Ces modules gèrent leur propre chargement (Billing, Bornes).
        // On ne déclenche aucune requête lourde ici pour éviter le lag.
      } else if (tab === "budget") {
        const rows = await api.accounting.budget(year);
        setBudget(rows);
        setBudgetDraft(Object.fromEntries(rows.map((row) => [row.accountCode, String(row.annualAmount)])));
      } else if (tab === "closing") {
        const [list, versements, check] = await Promise.all([
          api.accounting.periods(),
          api.accounting.deposits({ siteId: siteId || undefined, limit: 50 }),
          api.accounting.closingCheck({ year, month }),
        ]);
        setPeriods(list);
        setDeposits(versements);
        setClosing(check);
      } else {
        const [items, locations] = await Promise.all([
          api.accounting.charges(),
          api.accounting.rentals(),
        ]);
        setCharges(items);
        setRentals(locations);
      }
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setLoading(false);
    }
  }, [tab, siteId, asOf, from, to, year, month, category, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const runPenalties = () => {
    setConfirmDialog({
      message: t.accounting.penaltyHint,
      onConfirm: async () => {
        setConfirmDialog(null);
        setBusy(true);
        setError("");
        try {
          const result = await api.accounting.runPenalties({ year, month, siteId: siteId || undefined });
          setNotice(`${result.applied} ${t.accounting.penaltiesRun} ${money(result.total, lang)}`);
          await load();
        } catch (failure) {
          setError(errorText(failure, t));
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const savePenalty = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setPenalty(await api.accounting.savePenaltySettings(penalty));
      setNotice(t.accounting.penaltySaved);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const closePeriod = () => {
    setConfirmDialog({
      message: t.accounting.closeConfirm,
      onConfirm: async () => {
        setConfirmDialog(null);
        setBusy(true);
        setError("");
        try {
          setPeriods(await api.accounting.closePeriod({ year, month, note: null }));
          setNotice(t.accounting.closed);
        } catch (failure) {
          setError(errorText(failure, t));
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const saveDeposit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setDeposits(
        await api.accounting.deposit({
          siteId: siteId || user?.siteId || sites[0]?.id || "",
          businessDate: depositForm.date,
          amount: Number(depositForm.amount),
          bank: depositForm.bank.trim() || null,
          reference: depositForm.reference.trim() || null,
        }),
      );
      setDepositOpen(false);
      setNotice(t.accounting.depositSaved);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const emptyChargeForm = () => ({
    id: "",
    code: "",
    label: "",
    kind: "AUTRE",
    defaultAmount: "",
    vatRate: "16",
  });

  const newCharge = () => {
    setChargeForm(emptyChargeForm());
    setChargeOpen(true);
  };

  const editCharge = (row: ChargeItem) => {
    setChargeForm({
      id: row.id,
      code: row.code,
      label: row.label,
      kind: row.kind,
      defaultAmount: String(row.defaultAmount),
      vatRate: String(row.vatRate),
    });
    setChargeOpen(true);
  };

  const saveCharge = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        code: chargeForm.code,
        label: chargeForm.label,
        kind: chargeForm.kind,
        defaultAmount: Number(chargeForm.defaultAmount),
        vatRate: Number(chargeForm.vatRate),
      };
      setCharges(
        chargeForm.id
          ? await api.accounting.updateCharge(chargeForm.id, payload)
          : await api.accounting.createCharge(payload),
      );
      setChargeOpen(false);
      setChargeForm(emptyChargeForm());
      setNotice(t.accounting.chargeSaved);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const runChargeTarget = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!chargeTarget) return;
    setChargeTargetBusy(true);
    setChargeTargetError("");
    try {
      const { row, action } = chargeTarget;
      setCharges(
        action === "delete"
          ? await api.accounting.deleteCharge(row.id)
          : await api.accounting.setChargeActive(row.id, action === "activate"),
      );
      setNotice(
        action === "delete"
          ? t.accounting.chargeDeleted
          : action === "activate"
            ? t.accounting.chargeReactivated
            : t.accounting.chargeDeactivated,
      );
      setChargeTarget(null);
    } catch (failure) {
      setChargeTargetError(errorText(failure, t));
    } finally {
      setChargeTargetBusy(false);
    }
  };

  const saveRental = async (rental: MeterRental, amount: number, rate: number, active: boolean) => {
    try {
      setRentals(await api.accounting.saveRental(rental.caliber, { monthlyAmount: amount, vatRate: rate, active }));
    } catch (failure) {
      setError(errorText(failure, t));
    }
  };

  const resetExpenseForm = () => {
    setExpenseEditingId(null);
    setNewExpenseCategory("");
    setExpenseForm({
      date: today(),
      accountCode: "6050",
      label: "",
      supplier: "",
      category: "ENERGIE",
      amountHt: "",
      vatAmount: "0",
      reference: "",
      paid: false,
      paidFrom: "BANQUE",
    });
  };

  const openNewExpense = () => {
    resetExpenseForm();
    setExpenseOpen(true);
  };

  const openEditExpense = (row: ExpenseView) => {
    setExpenseEditingId(row.id);
    const isCustom = !EXPENSE_CATEGORIES.includes(row.category as (typeof EXPENSE_CATEGORIES)[number]);
    setNewExpenseCategory(isCustom ? row.category : "");
    setExpenseForm({
      date: row.businessDate,
      accountCode: row.accountCode,
      label: row.label,
      supplier: row.supplier ?? "",
      category: isCustom ? "__new__" : row.category,
      amountHt: String(row.amountHt),
      vatAmount: String(row.vatAmount),
      reference: row.reference ?? "",
      paid: row.paid,
      paidFrom: row.paidFrom,
    });
    setExpenseOpen(true);
  };

  const saveExpense = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      businessDate: expenseForm.date,
      accountCode: expenseForm.accountCode,
      supplier: expenseForm.supplier.trim() || null,
      label: expenseForm.label,
      category:
        expenseForm.category === "__new__"
          ? newExpenseCategory.trim() || "AUTRE"
          : expenseForm.category,
      amountHt: Number(expenseForm.amountHt),
      vatAmount: Number(expenseForm.vatAmount),
      reference: expenseForm.reference.trim() || null,
      paid: expenseForm.paid,
      paidFrom: expenseForm.paidFrom,
    };
    try {
      setExpenses(
        expenseEditingId
          ? await api.accounting.updateExpense(expenseEditingId, body)
          : await api.accounting.createExpense(body),
      );
      setExpenseOpen(false);
      resetExpenseForm();
      setNotice(expenseEditingId ? t.accounting.expenseUpdated : t.accounting.expenseSaved);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const deleteExpense = (row: ExpenseView) => {
    setConfirmDialog({
      message: t.accounting.deleteConfirm,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          setExpenses(await api.accounting.deleteExpense(row.id));
        } catch (failure) {
          setError(errorText(failure, t));
        }
      },
    });
  };

  const openNewSupplier = () => {
    setSupplierEditingId(null);
    setSupplierForm({ code: "", name: "", taxId: "", phone: "", address: "", category: "PRODUITS" });
    setSupplierOpen(true);
  };

  const openEditSupplier = (row: SupplierView) => {
    setSupplierEditingId(row.id);
    setSupplierForm({
      code: row.code,
      name: row.name,
      taxId: row.taxId ?? "",
      phone: row.phone ?? "",
      address: row.address ?? "",
      category: row.category,
    });
    setSupplierOpen(true);
  };

  const saveSupplier = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const editing = supplierEditingId;
    const body = {
      code: supplierForm.code.trim(),
      name: supplierForm.name.trim(),
      taxId: supplierForm.taxId.trim() || null,
      phone: supplierForm.phone.trim() || null,
      address: supplierForm.address.trim() || null,
      category: supplierForm.category,
      active: true,
    };
    try {
      setSuppliers(
        editing
          ? await api.accounting.updateSupplier(editing, body)
          : await api.accounting.saveSupplier(body),
      );
      setSupplierOpen(false);
      setSupplierEditingId(null);
      setSupplierForm({ code: "", name: "", taxId: "", phone: "", address: "", category: "PRODUITS" });
      setNotice(editing ? t.accounting.supplierUpdated : t.accounting.supplierSaved);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const activateSupplier = (row: SupplierView) => {
    setConfirmDialog({
      message: t.accounting.supplierActivateConfirm,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          setSuppliers(await api.accounting.activateSupplier(row.id));
          setNotice(t.accounting.supplierActivated);
        } catch (failure) {
          setError(errorText(failure, t));
        }
      },
    });
  };

  const deactivateSupplier = (row: SupplierView) => {
    setConfirmDialog({
      message: t.accounting.supplierDeactivateConfirm,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          setSuppliers(await api.accounting.deactivateSupplier(row.id));
        } catch (failure) {
          setError(errorText(failure, t));
        }
      },
    });
  };

  const openNewInvoice = () => {
    setInvoiceEditingId(null);
    setInvoiceForm({
      supplierId: "",
      number: "",
      invoiceDate: today(),
      dueDate: today(),
      accountCode: "6010",
      label: "",
      amountHt: "",
      vatAmount: "0",
      reference: "",
    });
    setInvoiceOpen(true);
  };

  const openEditInvoice = (row: SupplierInvoiceView) => {
    setInvoiceEditingId(row.id);
    setInvoiceForm({
      supplierId: row.supplierId,
      number: row.number,
      invoiceDate: row.invoiceDate,
      dueDate: row.dueDate,
      accountCode: row.accountCode,
      label: row.label,
      amountHt: String(row.amountHt),
      vatAmount: String(row.vatAmount),
      reference: row.reference ?? "",
    });
    setInvoiceOpen(true);
  };

  const saveInvoice = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const editing = invoiceEditingId;
    const body = {
      supplierId: invoiceForm.supplierId,
      number: invoiceForm.number.trim(),
      invoiceDate: invoiceForm.invoiceDate,
      dueDate: invoiceForm.dueDate,
      accountCode: invoiceForm.accountCode,
      label: invoiceForm.label.trim(),
      amountHt: Number(invoiceForm.amountHt) || 0,
      vatAmount: Number(invoiceForm.vatAmount) || 0,
      reference: invoiceForm.reference.trim() || null,
    };
    try {
      if (editing) {
        await api.accounting.updateSupplierInvoice(editing, body);
      } else {
        await api.accounting.createSupplierInvoice(body);
      }
      setInvoiceOpen(false);
      setInvoiceEditingId(null);
      setInvoiceForm({
        supplierId: "",
        number: "",
        invoiceDate: today(),
        dueDate: today(),
        accountCode: "6010",
        label: "",
        amountHt: "",
        vatAmount: "0",
        reference: "",
      });
      setNotice(editing ? t.accounting.supplierInvoiceUpdated : t.accounting.supplierInvoiceSaved);
      await load();
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const deleteInvoice = (row: SupplierInvoiceView) => {
    setConfirmDialog({
      message: t.accounting.supplierInvoiceDeleteConfirm,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          setSupplierInvoices(await api.accounting.deleteSupplierInvoice(row.id));
          setSuppliers(await api.accounting.suppliers());
          setSupplierAging(await api.accounting.supplierAging({ asOf }));
          setNotice(t.accounting.supplierInvoiceDeleted);
        } catch (failure) {
          setError(errorText(failure, t));
        }
      },
    });
  };

  const openPayment = (row: SupplierInvoiceView) => {
    setPayFor(row);
    setPayForm({ date: today(), amount: String(row.balance), method: "VIREMENT", reference: "" });
  };

  const payInvoice = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!payFor) return;
    setBusy(true);
    setError("");
    try {
      setSupplierInvoices(
        await api.accounting.paySupplierInvoice(payFor.id, {
          businessDate: payForm.date,
          amount: Number(payForm.amount) || 0,
          method: payForm.method,
          reference: payForm.reference.trim() || null,
        }),
      );
      setPayFor(null);
      setSuppliers(await api.accounting.suppliers());
      setSupplierAging(await api.accounting.supplierAging({ asOf }));
      setNotice(t.accounting.supplierPaymentSaved);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const exportSupplierAging = () => {
    if (!supplierAging) return;
    const rows: (string | number)[][] = [
      [company?.legalName ?? "REGIDESO", company?.taxCenter ?? ""],
      [`${t.accounting.supplierAgingTitle} — ${supplierAging.asOf}`],
      [],
      [
        t.accounting.supplier,
        t.accounting.code,
        t.accounting.current,
        t.accounting.d30,
        t.accounting.d60,
        t.accounting.d90,
        t.accounting.d180,
        t.common.total,
      ],
      ...supplierAging.rows.map((row) => [row.name, row.code, row.d0, row.d30, row.d60, row.d90, row.d180, row.balance]),
    ];
    download(`dettes-fournisseurs-${supplierAging.asOf}.csv`, csv(rows));
  };

  const openNewAsset = () => {
    setAssetEditingId(null);
    setAssetForm({
      code: "",
      label: "",
      category: "PRODUCTION",
      siteId: "",
      acquiredOn: today(),
      cost: "",
      residualValue: "0",
      usefulLifeYears: "10",
      accountCode: "2410",
    });
    setAssetOpen(true);
  };

  const openEditAsset = (row: AssetView) => {
    setAssetEditingId(row.id);
    setAssetForm({
      code: row.code,
      label: row.label,
      category: row.category,
      siteId: row.siteId ?? "",
      acquiredOn: row.acquiredOn,
      cost: String(row.cost),
      residualValue: String(row.residualValue),
      usefulLifeYears: String(row.usefulLifeYears),
      accountCode: row.accountCode,
    });
    setAssetOpen(true);
  };

  const saveAsset = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const editing = assetEditingId;
    const body = {
      code: assetForm.code.trim() || null,
      label: assetForm.label,
      category: assetForm.category,
      siteId: assetForm.siteId || null,
      acquiredOn: assetForm.acquiredOn,
      cost: Number(assetForm.cost),
      residualValue: Number(assetForm.residualValue),
      usefulLifeYears: Number(assetForm.usefulLifeYears),
      accountCode: assetForm.accountCode,
    };
    try {
      setAssets(
        editing
          ? await api.accounting.updateAsset(editing, body)
          : await api.accounting.createAsset(body),
      );
      setAssetOpen(false);
      setAssetEditingId(null);
      setNotice(editing ? t.accounting.assetUpdated : t.accounting.assetSaved);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const activateAsset = (row: AssetView) => {
    setConfirmDialog({
      message: t.accounting.assetActivateConfirm,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          setAssets(await api.accounting.activateAsset(row.id));
          setNotice(t.accounting.assetReactivated);
        } catch (failure) {
          setError(errorText(failure, t));
        }
      },
    });
  };

  const deactivateAsset = (row: AssetView) => {
    setConfirmDialog({
      message: t.accounting.writeOffConfirm,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          setAssets(await api.accounting.deactivateAsset(row.id));
        } catch (failure) {
          setError(errorText(failure, t));
        }
      },
    });
  };

  const saveBudget = async () => {
    setBusy(true);
    setError("");
    try {
      const rows = await api.accounting.saveBudget({
        year,
        lines: budget.map((row) => ({
          accountCode: row.accountCode,
          annualAmount: Number(budgetDraft[row.accountCode] ?? row.annualAmount) || 0,
        })),
      });
      setBudget(rows);
      setBudgetDraft(Object.fromEntries(rows.map((row) => [row.accountCode, String(row.annualAmount)])));
      setNotice(t.accounting.budgetSaved);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const saveEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    const lines = entryLines.filter((line) => line.accountCode && (line.debit || line.credit));
    const totalDebit = lines.reduce((sum, line) => sum + (Number(line.debit) || 0), 0);
    const totalCredit = lines.reduce((sum, line) => sum + (Number(line.credit) || 0), 0);
    if (lines.length === 0 || Math.abs(totalDebit - totalCredit) > 0.005) {
      setError(t.accounting.entryUnbalanced);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.accounting.createEntry({
        businessDate: entryForm.date,
        journal: entryForm.journal,
        document: entryForm.document.trim() || null,
        label: entryForm.label,
        lines: lines.map((line) => ({
            accountCode: line.accountCode,
            label: line.label.trim() || null,
            debit: Number(line.debit) || 0,
            credit: Number(line.credit) || 0,
          })),
      });
      setEntries(await api.accounting.entries({ from, to }));
      setEntryOpen(false);
      setEntryForm({ date: today(), journal: "OD", label: "", document: "" });
      setEntryLines([
        { accountCode: "", label: "", debit: "", credit: "" },
        { accountCode: "", label: "", debit: "", credit: "" },
      ]);
      setNotice(t.accounting.entrySaved);
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  const deleteEntry = (row: ManualEntryView) => {
    setConfirmDialog({
      message: t.accounting.entryDeleteConfirm,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          await api.accounting.deleteEntry(row.id);
          setEntries((current) => current.filter((item) => item.id !== row.id));
          setNotice(t.accounting.entryDeleted);
        } catch (failure) {
          setError(errorText(failure, t));
        }
      },
    });
  };

  const setLine = (index: number, patch: Partial<EntryLineForm>) => {
    setEntryLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };

  const exportJournal = () => {
    if (!journal) return;
    const rows: (string | number)[][] = [
      [t.common.date, t.accounting.account, t.accounting.accountLabel, t.accounting.label, t.accounting.debit, t.accounting.credit],
      ...journal.entries.map((entry) => [
        entry.date,
        entry.account,
        accountLabel(entry.account, entry.accountLabel, lang),
        `${entry.journal}/${entry.document} — ${entryLabel(entry.label, lang)}`,
        entry.debit || "",
        entry.credit || "",
      ]),
    ];
    download(`journal-${journal.from}-${journal.to}.csv`, csv(rows));
  };

  const exportTrial = () => {
    if (!trial) return;
    const rows: (string | number)[][] = [
      [t.accounting.account, t.accounting.accountLabel, t.accounting.debit, t.accounting.credit, t.accounting.balance],
      ...trial.rows.map((row) => [row.account, accountLabel(row.account, row.label, lang), row.debit, row.credit, row.balance]),
    ];
    download(`balance-${trial.from}-${trial.to}.csv`, csv(rows));
  };

  const selectedSite = sites.find((site) => site.id === siteId);

  /** Filtre actif : seulement sur l'onglet ouvert par la recherche globale. */
  const activeFilter = tab === jumpTab ? jumpQuery : "";

  /** Restreint une liste au texte de la recherche globale, sans toucher aux données. */
  const matching = <Row,>(rows: Row[], fields: (row: Row) => (string | number | null | undefined)[]) => {
    const needle = activeFilter.toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
      fields(row).some((value) => value != null && String(value).toLowerCase().includes(needle)),
    );
  };

  /** Journaux et listes longues : seules les lignes de la page ouverte sont montées. */
  const journalPaging = paginate(
    matching(journal?.entries ?? [], (row) => [
      row.journal,
      row.document,
      row.account,
      row.accountLabel,
      row.label,
    ]),
    journalPage,
    JOURNAL_PAGE_SIZE,
  );
  const trialPaging = paginate(
    matching(trial?.rows ?? [], (row) => [row.account, row.label, row.accountClass]),
    trialPage,
    TRIAL_PAGE_SIZE,
  );
  const expensePaging = paginate(
    matching(expenses, (row) => [
      row.label,
      row.supplier,
      row.reference,
      row.category,
      row.accountCode,
      row.accountLabel,
    ]),
    expensePage,
    EXPENSE_PAGE_SIZE,
  );

  /** Barre de filtres : chaque onglet n'affiche que les filtres qui le concernent. */
  const showSiteFilter =
    tab === "overview" ||
    tab === "recovery" ||
    tab === "journal" ||
    tab === "ledger" ||
    tab === "statements" ||
    tab === "vat" ||
    tab === "assets" ||
    tab === "closing" ||
    tab === "users";
  const showMonthFilter =
    tab === "overview" ||
    tab === "journal" ||
    tab === "statements" ||
    tab === "vat" ||
    tab === "closing";
  /** Le budget se saisit à l'année : le mois ne le concerne pas. */
  const showYearFilter = showMonthFilter || tab === "budget";
  const showAsOfFilter = tab === "recovery";
  const showDateFilter =
    tab === "journal" || tab === "ledger" || tab === "expenses" || tab === "suppliers";
  const showCategoryFilter = tab === "expenses";
  const showToolbar =
    showSiteFilter || showYearFilter || showAsOfFilter || showDateFilter || showCategoryFilter;

  /** Immobilisations : le serveur ne filtre pas par site, on le fait ici ;
   * les biens sans site sont communs et restent visibles. */
  const filteredAssets = assets.filter(
    (row) => siteId === "" || row.siteId === siteId || row.siteId == null,
  );

  /** Prestations : catalogue commun à tous les sites, filtré localement. */
  const chargeKindOptions = Array.from(new Set(charges.map((row) => row.kind))).sort();
  const chargeNeedle = chargeQuery.trim().toLowerCase();
  const filteredCharges = matching(
    charges.filter((row) => {
      if (chargeKind && row.kind !== chargeKind) return false;
      if (chargeStatus === "active" && !row.active) return false;
      if (chargeStatus === "inactive" && row.active) return false;
      if (!chargeNeedle) return true;
      return [row.code, row.label, t.accounting.chargeKinds[row.kind as "AUTRE"] ?? row.kind]
        .some((value) => value.toLowerCase().includes(chargeNeedle));
    }),
    (row) => [row.code, row.label],
  );
  const chargesFiltered = chargeNeedle !== "" || chargeKind !== "" || chargeStatus !== "";
  const chargeTotalPreview =
    (Number(chargeForm.defaultAmount) || 0) * (1 + (Number(chargeForm.vatRate) || 0) / 100);

  // Un chef d'agence / chef des recettes n'utilise que le guichet : on masque
  // la comptabilité générale, le budget, la clôture, etc.
  const billingOnlyRole = user?.role === "CHEF_AGENCE" || user?.role === "CHEF_RECETTES";

  const navGroups: { heading: string; items: { key: Tab; label: string }[] }[] = [
    ...(billingOnlyRole
      ? []
      : [
          {
            heading: t.accounting.navGroups.steering,
            items: [
              { key: "overview" as Tab, label: t.accounting.tabs.overview },
              { key: "recovery" as Tab, label: t.accounting.tabs.recovery },
            ],
          },
          {
            heading: t.accounting.navGroups.ledger,
            items: [
              { key: "journal" as Tab, label: t.accounting.tabs.journal },
              { key: "ledger" as Tab, label: t.accounting.tabs.ledger },
              { key: "statements" as Tab, label: t.accounting.tabs.statements },
              { key: "vat" as Tab, label: t.accounting.tabs.vat },
            ],
          },
          {
            heading: t.accounting.navGroups.payables,
            items: [
              { key: "expenses" as Tab, label: t.accounting.tabs.expenses },
              { key: "suppliers" as Tab, label: t.accounting.tabs.suppliers },
              { key: "assets" as Tab, label: t.accounting.tabs.assets },
            ],
          },
          {
            heading: t.accounting.navGroups.planning,
            items: [
              { key: "budget" as Tab, label: t.accounting.tabs.budget },
              { key: "closing" as Tab, label: t.accounting.tabs.closing },
              { key: "charges" as Tab, label: t.accounting.tabs.charges },
            ],
          },
        ]),
    ...( ["ADMIN", "DIRECTEUR", "CHEF_AGENCE", "CHEF_RECETTES"].includes(user?.role ?? "")
      ? [{
          heading: t.accounting.billingTitle,
          items: [{ key: "billing" as Tab, label: t.accounting.tabs.billing }],
        }]
      : []),
    ...( (user?.role === "ADMIN" || user?.role === "DIRECTEUR" ||
          sites.some((s) => s.id === (user?.siteId ?? "") && s.code === "CSP"))
      ? [{
          heading: t.accounting.bornesTitle,
          items: [{ key: "bornes" as Tab, label: t.accounting.tabs.bornes }],
        }]
      : []),
    {
      heading: t.collab.title,
      items: [
        { key: "approvals", label: t.collab.approvals },
        { key: "messages", label: t.collab.messages },
      ],
    },
  ];

  // Gestion des comptes : réservée à l'administrateur. C'est lui qui tient les
  // profils, les rôles et les accès, y compris son propre courriel de secours.
  if (user?.role === "ADMIN") {
    navGroups.push({
      heading: t.admin.title,
      items: [
        { key: "users", label: t.admin.users },
        { key: "audit", label: t.admin.audit },
      ],
    });
  }

  useEffect(() => {
    document.documentElement.style.setProperty("--rail-w", `${railWidth}px`);
    window.localStorage.setItem(RAIL_STORAGE_KEY, String(railWidth));
    return () => {
      document.documentElement.style.removeProperty("--rail-w");
    };
  }, [railWidth]);

  useEffect(() => {
    if (!resizingRail) return;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [resizingRail]);

  const onRailDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    railDrag.current = { startX: event.clientX, startWidth: railWidth };
    setResizingRail(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onRailMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = railDrag.current;
    if (!drag) return;
    setRailWidth(clampRail(drag.startWidth + event.clientX - drag.startX));
  };

  const onRailUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!railDrag.current) return;
    railDrag.current = null;
    setResizingRail(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onRailKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 32 : 16;
    if (event.key === "ArrowLeft") setRailWidth((width) => clampRail(width - step));
    else if (event.key === "ArrowRight") setRailWidth((width) => clampRail(width + step));
    else if (event.key === "Home") setRailWidth(RAIL_MIN);
    else if (event.key === "End") setRailWidth(RAIL_MAX);
    else return;
    event.preventDefault();
  };

  const activeTabLabel =
    navGroups.flatMap((group) => group.items).find((item) => item.key === tab)?.label ??
    t.accounting.title;

  const trendMax = Math.max(
    1,
    ...(overview?.trend ?? []).map((row) => Math.max(row.billed, row.collected)),
  );
  const expenseTotal = Math.max(
    1,
    (overview?.expensesByCategory ?? []).reduce((sum, row) => sum + row.amount, 0),
  );

  // --- Contexte de la période et comparaison avec le mois précédent ---------
  const periodText = periodLabel(year, month, t.months);
  const periodEnd = `${year}-${String(month).padStart(2, "0")}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`;
  const scopeText = selectedSite
    ? siteLabel(selectedSite.code, selectedSite.name, lang)
    : t.common.allSites;
  const previousDate = new Date(year, month - 2, 1);
  const previousPeriodText = periodLabel(previousDate.getFullYear(), previousDate.getMonth() + 1, t.months);
  const currentKey = `${year}-${String(month).padStart(2, "0")}`;
  const currentTrendRow = (overview?.trend ?? []).find((row) => row.period === currentKey);
  const trendQuiet = currentTrendRow
    ? currentTrendRow.billed === 0 && currentTrendRow.collected === 0
    : true;
  const hasActivity = overview
    ? overview.revenue !== 0 || overview.expenses !== 0 || overview.volume !== 0
    : true;

  const changeHint = (
    currentValue: number,
    previousValue: number | undefined,
    upIsGood: boolean,
  ): ReactNode => {
    if (previousValue === undefined || previousValue === 0) return undefined;
    const percent = ((currentValue - previousValue) / previousValue) * 100;
    if (!Number.isFinite(percent)) return undefined;
    const up = percent >= 0;
    const tone =
      Math.abs(percent) < 0.05
        ? "text-ink-400"
        : up === upIsGood
          ? "text-emerald-700"
          : "text-danger-600";
    return (
      <span className={tone}>
        {up ? "▲" : "▼"} {number(Math.abs(percent), lang, 1)} % {t.accounting.comparedTo}{" "}
        {previousPeriodText}
      </span>
    );
  };

  const rateHint = (() => {
    if (!overview || !previousOverview) return undefined;
    const delta = overview.collectionRate - previousOverview.collectionRate;
    const up = delta >= 0;
    const tone = Math.abs(delta) < 0.05 ? "text-ink-400" : up ? "text-emerald-700" : "text-danger-600";
    return (
      <span className={tone}>
        {up ? "▲" : "▼"} {number(Math.abs(delta), lang, 1)} {t.accounting.points}{" "}
        {t.accounting.comparedTo} {previousPeriodText}
      </span>
    );
  })();

  // --- Points à traiter -----------------------------------------------------
  const overdue = attentionAging
    ? attentionAging.rows.reduce(
        (total, row) => {
          const late = row.d60 + row.d90 + row.d180;
          return late > 0.005
            ? { count: total.count + 1, amount: total.amount + late }
            : total;
        },
        { count: 0, amount: 0 },
      )
    : null;
  const budgetOverruns = attentionBudget.filter(
    (row) => row.annualAmount > 0 && row.actual > row.annualAmount + 0.005,
  );
  const overrunAmount = budgetOverruns.reduce(
    (sum, row) => sum + (row.actual - row.annualAmount),
    0,
  );
  const closingFailed = (attentionClosing?.checks ?? []).filter((check) => !check.ok);
  const closingBlocking = closingFailed.filter((check) => check.blocking);
  const checkLabel = (key: string) =>
    t.accounting.closingChecks[key as "supplierDue"] ?? key;

  const attentionItems: {
    key: string;
    label: string;
    detail: string;
    amount?: string;
    tone: Tone;
    onOpen: () => void;
  }[] = [];

  if (overdue && overdue.count > 0) {
    attentionItems.push({
      key: "overdue",
      label: t.accounting.attentionOverdue,
      detail: `${overdue.count} ${t.accounting.attentionLateCustomers}`,
      amount: money(overdue.amount, lang),
      tone: "danger",
      onOpen: () => setTab("recovery"),
    });
  }
  if (budgetOverruns.length > 0) {
    attentionItems.push({
      key: "budget",
      label: t.accounting.attentionBudget,
      detail: `${budgetOverruns.length} ${t.accounting.attentionOverruns}`,
      amount: money(overrunAmount, lang),
      tone: "warning",
      onOpen: () => setTab("budget"),
    });
  }
  if (closingBlocking.length > 0) {
    attentionItems.push({
      key: "closing-blocking",
      label: t.accounting.attentionClosing,
      detail: closingBlocking.slice(0, 3).map((check) => checkLabel(check.key)).join(" · "),
      amount: String(closingBlocking.length),
      tone: "danger",
      onOpen: () => setTab("closing"),
    });
  } else if (closingFailed.length > 0) {
    attentionItems.push({
      key: "closing-watch",
      label: t.accounting.attentionClosingWatch,
      detail: closingFailed.slice(0, 3).map((check) => checkLabel(check.key)).join(" · "),
      amount: String(closingFailed.length),
      tone: "warning",
      onOpen: () => setTab("closing"),
    });
  }

  const budgetRatio =
    overview && overview.budgetExpenses > 0
      ? (overview.budgetActual / overview.budgetExpenses) * 100
      : null;
  const budgetRatioTone: Tone =
    budgetRatio === null
      ? "neutral"
      : budgetRatio > 100
        ? "danger"
        : budgetRatio >= 80
          ? "warning"
          : "success";

  // --- Trésorerie par mode d'encaissement ----------------------------------
  const cashBuckets = overview?.cashBuckets ?? [];
  const cashBucket = (key: "ESPECES" | "BANQUE" | "MOBILE_MONEY" | "DEPOSITS") =>
    cashBuckets.find((row) => row.key === key)?.amount ?? 0;
  const cashOnHand = cashBucket("ESPECES");
  const cashBank = cashBucket("BANQUE");
  const cashMobile = cashBucket("MOBILE_MONEY");
  const cashDeposits = cashBucket("DEPOSITS");
  const cashReceived = cashOnHand + cashDeposits + cashBank + cashMobile;
  const cashShare = (amount: number) =>
    cashReceived > 0 && amount > 0
      ? `${t.accounting.share} · ${number((amount / cashReceived) * 100, lang, 0)} %`
      : undefined;

  return (
    <>
      {confirmDialog && (
        <Modal open title={t.common.confirm ?? "Confirmation"} onClose={() => setConfirmDialog(null)} footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDialog(null)}>{t.common.cancel}</Button>
            <Button variant="danger" onClick={() => { void confirmDialog.onConfirm(); }}>{t.common.confirm ?? "Confirmer"}</Button>
          </>
        }>
          <p className="text-[0.88rem] text-ink-600">{confirmDialog.message}</p>
        </Modal>
      )}
      <div className="lg:grid lg:grid-cols-[var(--rail-w)_minmax(0,1fr)] lg:items-start">
        <div className="px-4 pt-6 sm:px-6 lg:col-start-2 lg:row-start-1">
        <div className="mx-auto w-full max-w-[1440px]">
      <PageTitle
        title={activeTabLabel}
        subtitle={
          tab === "overview"
            ? `${periodText} · ${scopeText} — ${t.accounting.subtitle}`
            : tab === "approvals"
              ? t.collab.approvalsHint
              : t.accounting.subtitle
        }
        meta={undefined}
        actions={
          tab === "approvals" ? undefined : (
            <Button variant="secondary" size="sm" loading={loading} onClick={() => void load()}>
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 11a8 8 0 1 0-2.6 5.9" />
                <path d="M20 4.5V11h-6.3" />
              </svg>
              {t.common.refresh}
            </Button>
          )
        }
      />
        </div>
        </div>

        <aside className="relative border-b border-white/15 bg-linear-to-b from-brand-500 via-brand-600 to-brand-700 lg:fixed lg:top-16 lg:bottom-0 lg:left-0 lg:z-20 lg:w-[var(--rail-w)] lg:border-b-0 lg:border-r lg:border-r-white/20">
          <nav
            aria-label={t.accounting.title}
            className="rail-scroll lg:flex lg:h-full lg:flex-col lg:overflow-y-auto lg:overscroll-contain lg:pr-3 lg:pt-6 lg:pb-2"
          >
            <div className="rail-scroll flex gap-1 overflow-x-auto px-2 py-2 lg:flex-1 lg:block lg:space-y-6 lg:px-3 lg:py-5">
              {navGroups.map((group) => (
                <div key={group.heading} className="flex shrink-0 gap-1 lg:block">
                  <p className="hidden px-2.5 pb-2 text-[0.6rem] font-semibold tracking-[0.16em] uppercase text-white/60 lg:block">
                    {group.heading}
                  </p>
                  <ul className="flex gap-1 overflow-visible lg:flex-col lg:gap-0.5">
                    {group.items.map((item) => {
                      const active = tab === item.key;
                      return (
                        <li key={item.key} className="shrink-0 overflow-visible lg:shrink">
                          <button
                            type="button"
                            aria-current={active ? "page" : undefined}
                            onClick={() => {
                              setTab(item.key);
                              setJumpQuery("");
                              setNotice("");
                            }}
                            className={`relative flex w-full items-center gap-2.5 whitespace-nowrap px-2.5 py-2 text-left text-[0.83rem] transition-colors duration-150 ${
                              active
                                ? "z-10 -mr-3 bg-white font-semibold text-navy-900 dark:text-neutral-100 rounded-l-xl rounded-r-none dark:bg-black dark:text-neutral-100 before:content-[''] before:absolute before:-top-6 before:right-0 before:h-6 before:w-6 before:rounded-br-2xl before:shadow-[24px_24px_0_0_#ffffff] dark:before:shadow-[24px_24px_0_0_#000000] after:content-[''] after:absolute after:-bottom-6 after:right-0 after:h-6 after:w-6 after:rounded-tr-2xl after:shadow-[24px_-24px_0_0_#ffffff] dark:after:shadow-[24px_-24px_0_0_#000000]"
                                : "font-medium text-white/80 hover:bg-white/10 hover:text-white"
                            }`}
                          >
                            {active && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-y-0 left-0 hidden w-1 bg-navy-900 dark:bg-brand-500 lg:block"
                              />
                            )}
                            <span
                              className={`hidden lg:block ${
                                active ? "text-white" : "text-white/60"
                              }`}
                            >
                              <TabIcon tab={item.key} />
                            </span>
                            {item.label}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            <div className="hidden border-t border-white/15 px-4 py-2 lg:block space-y-1">
              <p className="truncate text-[0.78rem] font-semibold text-white/90">
                RÉGIE DE DISTRIBUTION D'EAU
              </p>
              <button
                type="button"
                onClick={() => void logout()}
                className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-[0.85rem] font-medium text-white/90 transition hover:bg-white/10 hover:text-white"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0"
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
          </nav>

          {/* Poignée de redimensionnement : glisser, ou flèches au clavier. */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t.common.resizeSidebar}
            aria-valuenow={railWidth}
            aria-valuemin={RAIL_MIN}
            aria-valuemax={RAIL_MAX}
            tabIndex={0}
            title={t.common.resizeSidebar}
            onPointerDown={onRailDown}
            onPointerMove={onRailMove}
            onPointerUp={onRailUp}
            onPointerCancel={onRailUp}
            onDoubleClick={() => setRailWidth(RAIL_DEFAULT)}
            onKeyDown={onRailKey}
            className={`absolute inset-y-0 -right-1 hidden w-2 cursor-col-resize touch-none outline-none transition-colors duration-150 lg:block ${
              resizingRail
                ? "bg-white/70"
                : "bg-transparent hover:bg-white/40 focus-visible:bg-white/60"
            }`}
          />
        </aside>

        <div className="min-w-0 px-4 pb-10 sm:px-6 lg:col-start-2 lg:row-start-2">
          <div className="mx-auto w-full max-w-[1440px]">

      {error && <div className="mb-4"><Alert tone="danger">{error}</Alert></div>}
      {notice && <div className="mb-4"><Alert tone="success">{notice}</Alert></div>}
      {activeFilter && (
        <div className="mb-4">
          <Alert tone="water">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{t.accounting.filteredBy.replace("{q}", activeFilter)}</span>
              <button
                type="button"
                onClick={() => {
                  setJumpQuery("");
                  setJumpTab("");
                }}
                className="font-semibold underline underline-offset-2"
              >
                {t.accounting.showAll}
              </button>
            </span>
          </Alert>
        </div>
      )}

      {showToolbar && (
        <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-lg border border-line bg-white px-3.5 py-2.5 dark:bg-neutral-900 dark:border-neutral-800">
          <span className="flex items-center gap-1.5 text-[0.68rem] font-semibold tracking-[0.08em] uppercase text-ink-400">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z" />
            </svg>
            {t.accounting.filters}
          </span>

          {showSiteFilter && (
            <label className="flex items-center gap-2">
              <span className="text-[0.76rem] font-medium text-ink-600 dark:text-neutral-300">{t.common.site}</span>
              <span className="w-[185px]">
                <Select
                  value={siteId}
                  onChange={(event) => setSiteId(event.target.value)}
                  className="py-1.5 text-[0.82rem]"
                >
                  <option value="">{t.common.allSites}</option>
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>{siteLabel(site.code, site.name, lang)}</option>
                  ))}
                </Select>
              </span>
            </label>
          )}

          {showAsOfFilter && (
            <label className="flex items-center gap-2">
              <span className="text-[0.76rem] font-medium text-ink-600 dark:text-neutral-300">{t.accounting.agingAsOf}</span>
              <span className="w-[145px]">
                <Input
                  type="date"
                  value={asOf}
                  onChange={(event) => setAsOf(event.target.value)}
                  className="py-1.5 text-[0.82rem]"
                />
              </span>
            </label>
          )}

          {showYearFilter && (
            <>
              {showMonthFilter && (
                <label className="flex items-center gap-2">
                  <span className="text-[0.76rem] font-medium text-ink-600 dark:text-neutral-300">{t.common.month}</span>
                  <span className="w-[140px]">
                    <Select
                      value={month}
                      onChange={(event) => setMonth(Number(event.target.value))}
                      className="py-1.5 text-[0.82rem]"
                    >
                      {t.months.map((label, position) => (
                        <option key={label} value={position + 1}>
                          {label.charAt(0).toUpperCase() + label.slice(1)}
                        </option>
                      ))}
                    </Select>
                  </span>
                </label>
              )}
              <label className="flex items-center gap-2">
                <span className="text-[0.76rem] font-medium text-ink-600 dark:text-neutral-300">{t.common.year}</span>
                <span className="w-[92px]">
                  <Select
                    value={year}
                    onChange={(event) => setYear(Number(event.target.value))}
                    className="py-1.5 text-[0.82rem]"
                  >
                    {[initial.year - 1, initial.year, initial.year + 1].map((value) => (
                      <option key={value} value={value}>{value}</option>
                    ))}
                  </Select>
                </span>
              </label>
            </>
          )}

          {showDateFilter && (
            <>
              <label className="flex items-center gap-2">
                <span className="text-[0.76rem] font-medium text-ink-600 dark:text-neutral-300">{t.accounting.from}</span>
                <span className="w-[145px]">
                  <Input
                    type="date"
                    value={from}
                    onChange={(event) => setFrom(event.target.value)}
                    className="py-1.5 text-[0.82rem]"
                  />
                </span>
              </label>
              <label className="flex items-center gap-2">
                <span className="text-[0.76rem] font-medium text-ink-600 dark:text-neutral-300">{t.accounting.to}</span>
                <span className="w-[145px]">
                  <Input
                    type="date"
                    value={to}
                    onChange={(event) => setTo(event.target.value)}
                    className="py-1.5 text-[0.82rem]"
                  />
                </span>
              </label>
            </>
          )}

          {showCategoryFilter && (
            <label className="flex items-center gap-2">
              <span className="text-[0.76rem] font-medium text-ink-600 dark:text-neutral-300">{t.accounting.expenseCategory}</span>
              <span className="w-[185px]">
                <Select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className="py-1.5 text-[0.82rem]"
                >
                  <option value="">{t.accounting.allCategories}</option>
                  {EXPENSE_CATEGORIES.map((value) => (
                    <option key={value} value={value}>{t.accounting.expenseCategories[value as "PRODUITS"]}</option>
                  ))}
                </Select>
              </span>
            </label>
          )}

          {((showSiteFilter && siteId !== "") || (showCategoryFilter && category !== "")) && (
            <button
              type="button"
              onClick={() => {
                setSiteId("");
                setCategory("");
              }}
              className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-1 text-[0.74rem] font-medium text-ink-400 transition-colors hover:bg-sand-50 hover:text-ink-900"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
              {t.accounting.resetFilters}
            </button>
          )}
        </div>
      )}

      {tab === "charges" && (
        <div className="mb-5 rounded-lg border border-line bg-white px-3.5 py-2.5 dark:bg-neutral-900 dark:border-neutral-800">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
            <span className="flex items-center gap-1.5 text-[0.68rem] font-semibold tracking-[0.08em] uppercase text-ink-400">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z" />
              </svg>
              {t.accounting.filters}
            </span>
            <div className="relative min-w-[220px] flex-1">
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
                value={chargeQuery}
                onChange={(event) => setChargeQuery(event.target.value)}
                placeholder={t.accounting.searchCharge}
                aria-label={t.accounting.searchCharge}
                className="py-1.5 pl-8 text-[0.82rem]"
              />
            </div>
            <span className="w-[165px]">
              <Select
                value={chargeKind}
                onChange={(event) => setChargeKind(event.target.value)}
                aria-label={t.accounting.kind}
                className="py-1.5 text-[0.82rem]"
              >
                <option value="">{t.accounting.allKinds}</option>
                {chargeKindOptions.map((value) => (
                  <option key={value} value={value}>
                    {t.accounting.chargeKinds[value as "AUTRE"] ?? value}
                  </option>
                ))}
              </Select>
            </span>
            <span className="w-[145px]">
              <Select
                value={chargeStatus}
                onChange={(event) => setChargeStatus(event.target.value as "" | "active" | "inactive")}
                aria-label={t.common.status}
                className="py-1.5 text-[0.82rem]"
              >
                <option value="">{t.accounting.allStatuses}</option>
                <option value="active">{t.common.active}</option>
                <option value="inactive">{t.accounting.inactive}</option>
              </Select>
            </span>
            {chargesFiltered && (
              <button
                type="button"
                onClick={() => {
                  setChargeQuery("");
                  setChargeKind("");
                  setChargeStatus("");
                }}
                className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[0.74rem] font-medium text-ink-400 transition-colors hover:bg-sand-50 hover:text-ink-900"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
                {t.accounting.resetFilters}
              </button>
            )}
          </div>
          <p className="mt-2 border-t border-line/70 pt-2 text-[0.72rem] text-ink-400">
            {t.accounting.chargeScope}
          </p>
        </div>
      )}

      {tab === "overview" && (
        <div className="space-y-5">
          <div className="flex justify-end">
            <Button variant="secondary" size="sm" onClick={() => setUsdOpen(true)}>
              {t.accounting.usdButton}
            </Button>
          </div>
          <Modal open={usdOpen} title={t.accounting.usdTitle} onClose={() => setUsdOpen(false)}>
            <div className="space-y-4 p-5">
              <p className="text-[0.84rem] text-ink-400 dark:text-neutral-400">
                {t.accounting.usdRateHint}
              </p>
              <Field label={t.accounting.usdRateLabel}>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={usdRate || ""}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (event.target.value === "") setUsdRate(0);
                    else if (Number.isFinite(value) && value > 0) setUsdRate(value);
                  }}
                  placeholder="2800"
                />
              </Field>
              {usdRate > 0 ? (
                <div className="overflow-hidden rounded-md border border-line dark:border-neutral-700">
                  <table className="w-full text-[0.86rem]">
                    <thead className="bg-[#F7F9FB] text-[0.74rem] uppercase tracking-[0.06em] text-ink-400 dark:bg-neutral-800 dark:text-neutral-400">
                      <tr>
                        <th className="px-4 py-2 text-left font-semibold">{lang === "en" ? "Amount" : "Montant"}</th>
                        <th className="px-4 py-2 text-right font-semibold">FC</th>
                        <th className="px-4 py-2 text-right font-semibold">USD</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line dark:divide-neutral-800">
                      {[
                        { label: t.accounting.usdCash, value: overview?.cash ?? 0 },
                        { label: t.accounting.usdRevenue, value: overview?.revenue ?? 0 },
                        { label: t.accounting.usdResult, value: overview?.result ?? 0 },
                        { label: t.accounting.usdReceivables, value: overview?.receivables ?? 0 },
                        { label: t.accounting.vatDueLabel, value: overview?.vatDue ?? 0 },
                      ].map((item) => (
                        <tr key={item.label}>
                          <td className="px-4 py-2 text-ink-700 dark:text-neutral-200">{item.label}</td>
                          <td className="px-4 py-2 text-right tnum text-ink-900 dark:text-neutral-100">{money(item.value, lang)}</td>
                          <td className="px-4 py-2 text-right tnum font-semibold text-ink-900 dark:text-neutral-100">
                            ${" "}{number(item.value / usdRate, lang, 2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="border-t border-line bg-[#F7F9FB] px-4 py-2 text-[0.74rem] text-ink-400 dark:bg-neutral-800 dark:border-neutral-700">
                    1 USD = {number(usdRate, lang, 2)} FC
                  </p>
                </div>
              ) : (
                <p className="text-[0.84rem] text-ink-400 dark:text-neutral-400">
                  {lang === "en"
                    ? "Enter a valid exchange rate to see the converted amounts."
                    : "Saisissez un taux de change valide pour voir les montants convertis."}
                </p>
              )}
            </div>
            <div className="flex justify-end border-t border-line px-5 py-3">
              <Button variant="secondary" size="sm" onClick={() => setUsdOpen(false)}>
                {t.common.close}
              </Button>
            </div>
          </Modal>
          {overview && !hasActivity && (
            <Alert tone="water">{t.accounting.emptyPeriodNotice}</Alert>
          )}

          <Card title={t.accounting.attentionTitle} subtitle={t.accounting.attentionHint} bodyClassName="py-2">
            {attentionItems.length === 0 ? (
              <p className="flex items-center gap-2 py-1.5 text-[0.85rem] text-emerald-800 dark:text-emerald-300">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-4 w-4 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
                {t.accounting.attentionEmpty}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {attentionItems.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={item.onOpen}
                      className="group flex w-full items-center gap-3 py-2.5 text-left transition-colors hover:bg-[#F7F9FC] dark:hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-water-500"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full ${ATTENTION_DOT[item.tone]}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.86rem] font-medium text-ink-900 dark:text-neutral-100">{item.label}</span>
                        <span className="block text-[0.76rem] leading-snug text-ink-400 dark:text-neutral-400">{item.detail}</span>
                      </span>
                      {item.amount && (
                        <span className="tnum shrink-0 text-[0.86rem] font-semibold text-ink-900 dark:text-neutral-100">
                          {item.amount}
                        </span>
                      )}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="h-3.5 w-3.5 shrink-0 text-ink-400 dark:text-neutral-400 transition-transform group-hover:translate-x-0.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m9 6 6 6-6 6" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <section className="space-y-2">
            <h3 className="eyebrow text-ink-400">
              {t.accounting.activityHeading} · {periodText}
            </h3>
            <StatStrip
              cols={4}
              items={[
                {
                  label: t.accounting.revenue,
                  value: money(overview?.revenue ?? 0, lang),
                  hint: changeHint(overview?.revenue ?? 0, previousOverview?.revenue, true),
                  tone: "navy",
                  onClick: () => setTab("statements"),
                  actionLabel: `${t.accounting.revenue} — ${t.accounting.openModule}`,
                },
                {
                  label: t.accounting.expensesTotal,
                  value: money(overview?.expenses ?? 0, lang),
                  hint: changeHint(overview?.expenses ?? 0, previousOverview?.expenses, false),
                  tone: "danger",
                  onClick: () => setTab("expenses"),
                  actionLabel: `${t.accounting.expensesTotal} — ${t.accounting.openModule}`,
                },
                {
                  label: t.accounting.result,
                  value: money(overview?.result ?? 0, lang),
                  hint: changeHint(overview?.result ?? 0, previousOverview?.result, true),
                  tone: (overview?.result ?? 0) >= 0 ? "success" : "danger",
                  onClick: () => setTab("statements"),
                  actionLabel: `${t.accounting.result} — ${t.accounting.openModule}`,
                },
                {
                  label: t.accounting.collectionRate,
                  value: `${number(overview?.collectionRate ?? 0, lang, 1)} %`,
                  hint: rateHint,
                  tone: (overview?.collectionRate ?? 0) >= 80 ? "success" : "water",
                  onClick: () => setTab("recovery"),
                  actionLabel: `${t.accounting.collectionRate} — ${t.accounting.openModule}`,
                },
              ]}
            />
          </section>

          <section className="space-y-2">
            <h3 className="eyebrow text-ink-400">
              {t.accounting.positionHeading} · {date(periodEnd, lang)}
            </h3>
            <StatStrip
              cols={4}
              items={[
                {
                  label: t.accounting.receivables,
                  value: money(overview?.receivables ?? 0, lang),
                  hint:
                    overdue && overdue.count > 0
                      ? `${overdue.count} ${t.accounting.attentionLateCustomers} · ${money(overdue.amount, lang)}`
                      : undefined,
                  tone: "warning",
                  onClick: () => setTab("recovery"),
                  actionLabel: `${t.accounting.receivables} — ${t.accounting.openModule}`,
                },
                {
                  label: t.accounting.cash,
                  value: money(overview?.cash ?? 0, lang),
                  hint: t.accounting.cashHint,
                  onClick: () => setTab("closing"),
                  actionLabel: `${t.accounting.cash} — ${t.accounting.openModule}`,
                },
                {
                  label: t.accounting.vatDueLabel,
                  value: money(overview?.vatDue ?? 0, lang),
                  hint: t.accounting.vatHint,
                  tone: "water",
                  onClick: () => setTab("vat"),
                  actionLabel: `${t.accounting.vatDueLabel} — ${t.accounting.openModule}`,
                },
                {
                  label: t.accounting.activeSubscribers,
                  value: number(overview?.activeSubscribers ?? 0, lang, 0),
                },
              ]}
            />
          </section>

          <section className="space-y-2">
            <h3 className="eyebrow text-ink-400">
              {t.accounting.cashSplitHeading} · {date(periodEnd, lang)}
            </h3>
            <StatStrip
              cols={4}
              items={[
                {
                  label: t.accounting.cashCash,
                  value: money(cashOnHand, lang),
                  hint:
                    cashDeposits > 0
                      ? `${t.accounting.cashReceived} · ${money(cashOnHand + cashDeposits, lang)}`
                      : undefined,
                  tone: cashOnHand < 0 ? "danger" : "neutral",
                },
                {
                  label: t.accounting.cashBank,
                  value: money(cashBank, lang),
                  hint: cashShare(cashBank),
                },
                {
                  label: t.accounting.cashMobile,
                  value: money(cashMobile, lang),
                  hint: cashShare(cashMobile),
                  tone: "water",
                },
                {
                  label: t.accounting.cashDeposits,
                  value: money(cashDeposits, lang),
                  hint:
                    cashDeposits > 0
                      ? t.accounting.cashDepositsHint
                      : t.accounting.cashNoDepositHint,
                },
              ]}
            />
          </section>

          <section className="space-y-2">
            <h3 className="eyebrow text-ink-400">{t.accounting.operationsHeading}</h3>
            <StatStrip
              cols={2}
              items={[
                {
                  label: t.accounting.volumeSold,
                  value: `${number(overview?.volume ?? 0, lang, 0)} m³`,
                  hint: changeHint(overview?.volume ?? 0, previousOverview?.volume, true),
                  tone: "water",
                },
                {
                  label: t.accounting.costPerM3,
                  value: money(overview?.costPerM3 ?? 0, lang),
                  hint: changeHint(overview?.costPerM3 ?? 0, previousOverview?.costPerM3, false),
                },
              ]}
            />
          </section>

          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Card title={t.accounting.trendTitle} subtitle={t.accounting.trendHint} bodyClassName="pt-2">
              {trendQuiet && (
                <p className="mb-2 rounded-md border border-line bg-sand-50 px-3 py-2 text-[0.78rem] text-ink-600">
                  {t.accounting.trendEmpty} {periodText}.
                </p>
              )}
              <Table
                minWidth="min-w-0"
                rows={overview?.trend ?? []}
                keyOf={(row) => row.period}
                loading={loading}
                empty={t.common.empty}
                columns={[
                  {
                    header: t.common.period,
                    cell: (row) => <span className="code-id font-medium text-ink-900">{row.period}</span>,
                  },
                  {
                    header: t.accounting.invoiced,
                    align: "right",
                    cell: (row) => (
                      <div className="space-y-1">
                        <span>{money(row.billed, lang)}</span>
                        <div className="ml-auto h-1 w-24 overflow-hidden rounded-sm bg-sand-100">
                          <div
                            className="h-full bg-navy-900/70"
                            style={{ width: `${Math.min(100, Math.round((row.billed / trendMax) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ),
                  },
                  {
                    header: t.accounting.collected,
                    align: "right",
                    cell: (row) => (
                      <div className="space-y-1">
                        <span className="font-medium text-ink-900">{money(row.collected, lang)}</span>
                        <div className="ml-auto h-1 w-24 overflow-hidden rounded-sm bg-sand-100">
                          <div
                            className="h-full bg-water-600"
                            style={{ width: `${Math.min(100, Math.round((row.collected / trendMax) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ),
                  },
                ]}
              />
            </Card>

            <Card title={t.accounting.expensesBreakdown} bodyClassName="pt-2">
              <Table
                rows={overview?.expensesByCategory ?? []}
                keyOf={(row) => row.category}
                loading={loading}
                empty={t.common.empty}
                columns={[
                  {
                    header: t.accounting.expenseCategory,
                    cell: (row) => t.accounting.expenseCategories[row.category as "PRODUITS"] ?? row.category,
                  },
                  {
                    header: t.accounting.share,
                    align: "right",
                    cell: (row) => {
                      const pct = Math.round((row.amount / expenseTotal) * 100);
                      return (
                        <div className="flex items-center justify-end gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-sm bg-sand-100">
                            <div className="h-full bg-navy-700" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-9 text-right text-[0.76rem] text-ink-400">{pct}%</span>
                        </div>
                      );
                    },
                  },
                  { header: t.common.amount, align: "right", cell: (row) => <strong>{money(row.amount, lang)}</strong> },
                ]}
              />
            </Card>
          </div>

          <section className="space-y-2">
            <h3 className="eyebrow text-ink-400">
              {t.accounting.budgetHeading} · {year}
            </h3>
            <StatStrip
              cols={3}
              items={[
                {
                  label: t.accounting.budgetConsumed,
                  value: budgetRatio === null ? "—" : `${number(budgetRatio, lang, 1)} %`,
                  hint:
                    (overview?.budgetExpenses ?? 0) <= 0
                      ? t.accounting.budgetMissing
                      : `${money(overview?.budgetActual ?? 0, lang)} / ${money(overview?.budgetExpenses ?? 0, lang)}`,
                  tone: budgetRatioTone,
                  onClick: () => setTab("budget"),
                  actionLabel: `${t.accounting.budgetConsumed} — ${t.accounting.openModule}`,
                },
                {
                  label: t.accounting.budgetMonth,
                  value: money(overview?.budgetExpenses ?? 0, lang),
                  hint: t.accounting.budgetYtdHint,
                  onClick: () => setTab("budget"),
                  actionLabel: `${t.accounting.budgetMonth} — ${t.accounting.openModule}`,
                },
                {
                  label: t.accounting.budgetActual,
                  value: money(overview?.budgetActual ?? 0, lang),
                  hint: t.accounting.budgetActualHint,
                  onClick: () => setTab("expenses"),
                  actionLabel: `${t.accounting.budgetActual} — ${t.accounting.openModule}`,
                },
              ]}
            />
          </section>
        </div>
      )}

      {tab === "recovery" && (
        <div className="space-y-5">
          <StatStrip
            cols={3}
            items={[
              { label: t.accounting.totalOutstanding, value: money(aging?.total ?? 0, lang), tone: "danger" },
              { label: t.accounting.subscribersCount, value: number(aging?.subscribers ?? 0, lang, 0) },
              { label: t.accounting.agingAsOf, value: date(aging?.asOf ?? asOf, lang) },
            ]}
          />

          <Card title={t.accounting.agingTitle} subtitle={t.accounting.agingHint} bodyClassName="pt-2" actions={
            aging ? (
              <Button variant="secondary" size="sm" onClick={() => downloadReportAsWord({
                title: dict.accounting.agingTitle,
                subtitle: `${dict.accounting.agingHint} · ${aging.asOf}`,
                site: selectedSite?.name ?? t.common.allSites,
                issuedBy: user?.fullName ?? "—",
                dateTime: `${new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "long", year: "numeric" })} · ${new Date().toLocaleTimeString(lang === "en" ? "en-US" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
                summary: [{ label: "TOTAL", value: money(aging.total, lang) }],
                columns: [
                  { header: dict.common.reference, weight: 12 },
                  { header: dict.common.name, weight: 22 },
                  { header: dict.accounting.unpaid, weight: 8, align: "right" },
                  { header: dict.accounting.current, weight: 10, align: "right" },
                  { header: dict.accounting.d30, weight: 10, align: "right" },
                  { header: dict.accounting.d60, weight: 10, align: "right" },
                  { header: dict.accounting.d90, weight: 10, align: "right" },
                  { header: dict.accounting.d180, weight: 10, align: "right" },
                  { header: dict.invoices.balance, weight: 12, align: "right" },
                ],
                rows: (aging.rows ?? []).map((row) => [
                  row.reference,
                  `${row.fullName} (${row.siteCode})`,
                  String(row.unpaidInvoices),
                  money(row.d0, lang),
                  money(row.d30, lang),
                  money(row.d60, lang),
                  money(row.d90, lang),
                  money(row.d180, lang),
                  money(row.balance, lang),
                ]),
                filename: "balance-agee.docx",
              })}>
                {t.common.download}
              </Button>
            ) : undefined
          }>
            <Table
              rows={matching(aging?.rows ?? [], (row) => [row.reference, row.fullName, row.siteCode])}
              keyOf={(row) => row.subscriberId}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.common.reference, cell: (row) => <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.reference}</span> },
                { header: t.common.name, cell: (row) => <span>{row.fullName}<br /><span className="text-[0.74rem] text-ink-400">{row.siteCode} · {row.quartier ?? "—"}</span></span> },
                { header: t.accounting.unpaid, align: "right", cell: (row) => row.unpaidInvoices },
                { header: t.accounting.current, align: "right", cell: (row) => money(row.d0, lang) },
                { header: t.accounting.d30, align: "right", cell: (row) => money(row.d30, lang) },
                { header: t.accounting.d60, align: "right", cell: (row) => money(row.d60, lang) },
                { header: t.accounting.d90, align: "right", cell: (row) => money(row.d90, lang) },
                { header: t.accounting.d180, align: "right", cell: (row) => money(row.d180, lang) },
                { header: t.invoices.balance, align: "right", cell: (row) => <strong>{money(row.balance, lang)}</strong> },
              ]}
            />
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card title={t.accounting.byQuartier} bodyClassName="pt-2">
              <Table
                rows={aging?.byQuartier ?? []}
                keyOf={(row) => row.quartier}
                empty={t.common.empty}
                columns={[
                  { header: t.accounting.quartier, cell: (row) => row.quartier },
                  { header: t.accounting.subscribersCount, align: "right", cell: (row) => row.subscribers },
                  { header: t.invoices.balance, align: "right", cell: (row) => money(row.balance, lang) },
                ]}
              />
            </Card>

            <Card title={t.accounting.penaltiesTitle} subtitle={t.accounting.penaltyHint}>
              <form onSubmit={savePenalty} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t.accounting.penaltyRate}>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={penalty.rate}
                      onChange={(event) => setPenalty({ ...penalty, rate: Number(event.target.value) })}
                    />
                  </Field>
                  <Field label={t.accounting.graceDays}>
                    <Input
                      type="number"
                      min={0}
                      step="1"
                      value={penalty.graceDays}
                      onChange={(event) => setPenalty({ ...penalty, graceDays: Number(event.target.value) })}
                    />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="secondary" loading={busy}>{t.accounting.savePenalty}</Button>
                  <Button type="button" loading={busy} onClick={() => void runPenalties()}>
                    {t.accounting.runPenalties}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        </div>
      )}

      {tab === "journal" && (
        <div className="space-y-5">
          <StatStrip
            cols={4}
            items={[
              { label: t.accounting.invoiced, value: money(summary?.invoiced ?? 0, lang), tone: "navy" },
              { label: t.accounting.taxable, value: money(summary?.taxable ?? 0, lang) },
              { label: t.accounting.vat, value: money(summary?.vat ?? 0, lang), tone: "water" },
              { label: t.accounting.invoicesCount, value: number(summary?.invoices ?? 0, lang, 0) },
            ]}
          />

          <Card
            title={t.accounting.journalTitle}
            subtitle={`${t.accounting.journalHint} · ${date(journal?.from ?? from, lang)} → ${date(journal?.to ?? to, lang)}`}
            bodyClassName="pt-2 pb-0"
            actions={
              <>
                <Button variant="secondary" size="sm" onClick={exportJournal} disabled={!journal}>
                  {t.accounting.exportCsv}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => downloadReportAsWord({
                  title: dict.accounting.journalTitle,
                  subtitle: `${date(journal!.from, lang)} → ${date(journal!.to, lang)}`,
                  site: selectedSite?.name ?? t.common.allSites,
                  issuedBy: user?.fullName ?? "—",
                  dateTime: `${new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "long", year: "numeric" })} · ${new Date().toLocaleTimeString(lang === "en" ? "en-US" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
                  summary: [
                    { label: t.accounting.totalDebit, value: money(journal!.totalDebit, lang) },
                    { label: t.accounting.totalCredit, value: money(journal!.totalCredit, lang) },
                  ],
                  columns: [
                    { header: dict.common.date, weight: 10 },
                    { header: dict.invoices.number, weight: 8 },
                    { header: dict.accounting.account, weight: 10 },
                    { header: dict.accounting.accountLabel, weight: 26 },
                    { header: dict.accounting.label, weight: 26 },
                    { header: dict.accounting.debit, weight: 10, align: "right" },
                    { header: dict.accounting.credit, weight: 10, align: "right" },
                  ],
                  rows: journal!.entries.map((e) => [
                    date(e.date, lang),
                    `${e.journal} · ${e.document}`,
                    e.account,
                    accountLabel(e.account, e.accountLabel, lang),
                    entryLabel(e.label, lang),
                    e.debit ? money(e.debit, lang) : "—",
                    e.credit ? money(e.credit, lang) : "—",
                  ]),
                  totals: ["TOTAL", "", "", "", "", money(journal!.totalDebit, lang), money(journal!.totalCredit, lang)],
                  filename: "journal.docx",
                })} disabled={!journal}>
                  {t.common.download}
                </Button>
              </>
            }
          >
            <Table
              rows={journalPaging.rows}
              keyOf={(row) => `${row.journal}-${row.document}-${row.account}-${row.label}-${row.debit}-${row.credit}`}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.common.date, cell: (row) => <span className="tnum">{date(row.date, lang)}</span> },
                { header: t.invoices.number, cell: (row) => <span className="code-id text-[0.78rem] text-ink-600">{row.journal} · {row.document}</span> },
                {
                  header: t.accounting.account,
                  cell: (row) => (
                    <span>
                      <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.account}</span>
                      <span className="text-ink-600"> — {accountLabel(row.account, row.accountLabel, lang)}</span>
                    </span>
                  ),
                },
                {
                  header: t.accounting.label,
                  cell: (row) => <span className="text-[0.82rem]">{entryLabel(row.label, lang)}</span>,
                },
                { header: t.accounting.debit, align: "right", cell: (row) => (row.debit ? money(row.debit, lang) : "—") },
                { header: t.accounting.credit, align: "right", cell: (row) => (row.credit ? money(row.credit, lang) : "—") },
              ]}
              footer={
                <>
                  <tr>
                    <td colSpan={4} className="px-5 py-2.5 text-right text-[0.76rem] font-semibold tracking-[0.06em] uppercase text-ink-600">
                      {t.common.total}
                    </td>
                    <td className="px-5 py-2.5 text-right font-semibold tnum">{money(journal?.totalDebit ?? 0, lang)}</td>
                    <td className="px-5 py-2.5 text-right font-semibold tnum">{money(journal?.totalCredit ?? 0, lang)}</td>
                  </tr>
                  <PageFooterRow colSpan={6} paging={journalPaging} onChange={setJournalPage} />
                </>
              }
            />
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card title={t.accounting.byCategory} bodyClassName="pt-2">
              <Table
                rows={summary?.byCategory ?? []}
                keyOf={(row) => row.category}
                empty={t.common.empty}
                columns={[
                  { header: t.accounting.category, cell: (row) => t.subscriber.categories[row.category as "MENAGE"] ?? row.category },
                  { header: t.accounting.invoicesCount, align: "right", cell: (row) => row.invoices },
                  { header: t.accounting.vat, align: "right", cell: (row) => money(row.vat, lang) },
                  { header: t.accounting.invoiced, align: "right", cell: (row) => money(row.total, lang) },
                ]}
              />
            </Card>
            <Card title={t.accounting.bySite} bodyClassName="pt-2">
              <Table
                rows={summary?.bySite ?? []}
                keyOf={(row) => row.siteId}
                empty={t.dashboard.noSite}
                columns={[
                  { header: t.common.site, cell: (row) => `${row.name} (${row.code})` },
                  { header: t.accounting.collected, align: "right", cell: (row) => money(row.collected, lang) },
                  { header: t.accounting.invoiced, align: "right", cell: (row) => money(row.invoiced, lang) },
                ]}
              />
            </Card>
          </div>

          <Card
            title={t.accounting.entriesTitle}
            subtitle={t.accounting.entriesHint}
            bodyClassName="pt-2"
            actions={canEdit ? <Button size="sm" onClick={() => setEntryOpen(true)}>{t.accounting.newEntry}</Button> : undefined}
          >
            <Table
              rows={entries}
              keyOf={(row) => row.id}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.common.date, cell: (row) => date(row.businessDate, lang) },
                { header: t.accounting.document, cell: (row) => `${row.journal} · ${row.document}` },
                { header: t.accounting.label, cell: (row) => row.label },
                { header: t.accounting.entryLines, align: "right", cell: (row) => row.lines.length },
                { header: t.common.amount, align: "right", cell: (row) => money(row.total, lang) },
                { header: t.accounting.closedBy, cell: (row) => row.createdBy ?? "—" },
                {
                  header: t.common.actions,
                  align: "right",
                  cell: (row) =>
                    canEdit ? (
                      <Button variant="ghost" size="sm" onClick={() => void deleteEntry(row)}>
                        {t.accounting.delete}
                      </Button>
                    ) : null,
                },
              ]}
            />
          </Card>
        </div>
      )}

      {tab === "ledger" && (
        <div className="space-y-5">
          <Card
            title={t.accounting.balanceTitle}
            subtitle={`${t.accounting.balanceHint} · ${date(trial?.from ?? from, lang)} → ${date(trial?.to ?? to, lang)}`}
            bodyClassName="pt-2 pb-0"
            actions={
              <>
                <Button variant="secondary" size="sm" onClick={exportTrial} disabled={!trial}>
                  {t.accounting.exportCsv}
                </Button>
                <Button variant="secondary" size="sm" onClick={printReport} disabled={!trial}>
                  {t.common.print ?? "Imprimer (PDF)"}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => downloadReportAsWord({
                  title: dict.accounting.balanceTitle,
                  subtitle: `${date(trial!.from, lang)} → ${date(trial!.to, lang)}`,
                  site: selectedSite?.name ?? t.common.allSites,
                  issuedBy: user?.fullName ?? "—",
                  dateTime: `${new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "long", year: "numeric" })} · ${new Date().toLocaleTimeString(lang === "en" ? "en-US" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
                  summary: [
                    { label: t.accounting.totalDebit, value: money(trial!.totalDebit, lang) },
                    { label: t.accounting.totalCredit, value: money(trial!.totalCredit, lang) },
                  ],
                  columns: [
                    { header: t.accounting.account, weight: 12 },
                    { header: t.accounting.accountLabel, weight: 43 },
                    { header: t.accounting.accountClass, weight: 11, align: "center" },
                    { header: t.accounting.debit, weight: 17, align: "right" },
                    { header: t.accounting.credit, weight: 17, align: "right" },
                  ],
                  rows: trial!.rows.map((row) => [
                    row.account,
                    accountLabel(row.account, row.label, lang),
                    String(row.accountClass),
                    row.debit ? money(row.debit, lang) : "—",
                    row.credit ? money(row.credit, lang) : "—",
                  ]),
                  totals: ["TOTAL", "", "", money(trial!.totalDebit, lang), money(trial!.totalCredit, lang)],
                  filename: "balance-generale.docx",
                })} disabled={!trial}>
                  {t.common.download}
                </Button>
              </>
            }
          >
            <Table
              rows={trialPaging.rows}
              keyOf={(row) => row.account}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.accounting.account, cell: (row) => <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.account}</span> },
                { header: t.accounting.accountLabel, cell: (row) => accountLabel(row.account, row.label, lang) },
                { header: t.accounting.accountClass, align: "center", cell: (row) => <span className="code-id text-ink-400">{row.accountClass}</span> },
                { header: t.accounting.debit, align: "right", cell: (row) => (row.debit ? money(row.debit, lang) : "—") },
                { header: t.accounting.credit, align: "right", cell: (row) => (row.credit ? money(row.credit, lang) : "—") },
                {
                  header: t.accounting.balance,
                  align: "right",
                  cell: (row) => (
                    <strong className={row.balance >= 0 ? "text-navy-900 dark:text-neutral-100" : "text-danger-600 dark:text-red-400"}>
                      {money(row.balance, lang)}
                    </strong>
                  ),
                },
              ]}
              footer={
                <>
                  <tr>
                    <td colSpan={3} className="px-5 py-2.5 text-right text-[0.76rem] font-semibold tracking-[0.06em] uppercase text-ink-600">
                      {t.common.total}
                    </td>
                    <td className="px-5 py-2.5 text-right font-semibold tnum">{money(trial?.totalDebit ?? 0, lang)}</td>
                    <td className="px-5 py-2.5 text-right font-semibold tnum">{money(trial?.totalCredit ?? 0, lang)}</td>
                    <td className="px-5 py-2.5" />
                  </tr>
                  <PageFooterRow colSpan={6} paging={trialPaging} onChange={setTrialPage} />
                </>
              }
            />
            {trial && Math.abs(trial.totalDebit - trial.totalCredit) > 0.01 && (
              <div className="my-3"><Alert tone="warning">{t.accounting.unbalancedWarning}</Alert></div>
            )}
          </Card>
          {trial && (
            <Report
              title={dict.accounting.balanceTitle}
              subtitle={`${date(trial.from, lang)} → ${date(trial.to, lang)}`}
              meta={[
                { label: dict.common.site, value: selectedSite?.name ?? t.common.allSites },
                { label: dict.accounting.totalDebit, value: money(trial.totalDebit, lang) },
                { label: dict.accounting.totalCredit, value: money(trial.totalCredit, lang) },
              ]}
            >
              <table>
                <thead>
                  <tr>
                    <th>{dict.accounting.account}</th>
                    <th>{dict.accounting.accountLabel}</th>
                    <th>{dict.accounting.accountClass}</th>
                    <th style={{ textAlign: "right" }}>{dict.accounting.debit}</th>
                    <th style={{ textAlign: "right" }}>{dict.accounting.credit}</th>
                  </tr>
                </thead>
                <tbody>
                  {trial.rows.map((row) => (
                    <tr key={row.account}>
                      <td>{row.account}</td>
                      <td>{accountLabel(row.account, row.label, lang)}</td>
                      <td>{row.accountClass}</td>
                      <td style={{ textAlign: "right" }}>{row.debit ? money(row.debit, lang) : "—"}</td>
                      <td style={{ textAlign: "right" }}>{row.credit ? money(row.credit, lang) : "—"}</td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={3} style={{ textAlign: "right", fontWeight: 700 }}>{dict.common.total}</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{money(trial.totalDebit, lang)}</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{money(trial.totalCredit, lang)}</td>
                  </tr>
                </tbody>
              </table>
            </Report>
          )}
        </div>
      )}

      {tab === "statements" && (
        <div className="space-y-5">
          <StatStrip
            cols={3}
            items={[
              { label: t.accounting.revenue, value: money(statements?.revenue ?? 0, lang), tone: "navy" },
              { label: t.accounting.expensesTotal, value: money(statements?.expenses ?? 0, lang), tone: "danger" },
              {
                label: t.accounting.result,
                value: money(statements?.result ?? 0, lang),
                tone: (statements?.result ?? 0) >= 0 ? "success" : "danger",
              },
            ]}
          />

          <div className="grid gap-5 xl:grid-cols-2">
            <Card
              title={t.accounting.incomeStatement}
              subtitle={`${t.accounting.statementsHint} · ${periodLabel(year, month, t.months)}`}
              bodyClassName="pt-3"
            >
              <p className="mb-2 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
                {t.accounting.revenueLines}
              </p>
              <Table
                rows={statements?.revenueLines ?? []}
                keyOf={(row) => `p-${row.account}`}
                loading={loading}
                empty={t.common.empty}
                columns={[
                  { header: t.accounting.account, cell: (row) => <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.account}</span> },
                  { header: t.accounting.label, cell: (row) => accountLabel(row.account, row.label, lang) },
                  { header: t.common.amount, align: "right", cell: (row) => money(row.amount, lang) },
                ]}
              />
              <p className="mt-5 mb-2 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
                {t.accounting.expenseLines}
              </p>
              <Table
                rows={statements?.expenseLines ?? []}
                keyOf={(row) => `c-${row.account}`}
                empty={t.common.empty}
                columns={[
                  { header: t.accounting.account, cell: (row) => <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.account}</span> },
                  { header: t.accounting.label, cell: (row) => accountLabel(row.account, row.label, lang) },
                  { header: t.common.amount, align: "right", cell: (row) => money(row.amount, lang) },
                ]}
              />
              <div className="mt-4 -mx-5 -mb-4 flex justify-between border-t border-line bg-[#FAFBFD] dark:bg-neutral-800 px-5 py-3 text-[0.9rem]">
                <span className="font-semibold text-ink-900">{t.accounting.result}</span>
                <strong className="tnum text-ink-900">{money(statements?.result ?? 0, lang)}</strong>
              </div>
            </Card>

            <Card
              title={t.accounting.balanceSheet}
              subtitle={t.accounting.balanceSheetHint}
              bodyClassName="pt-3"
            >
              <p className="mb-2 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
                {t.accounting.assetsLabel}
              </p>
              <Table
                rows={statements?.assetLines ?? []}
                keyOf={(row) => `a-${row.account}`}
                loading={loading}
                empty={t.common.empty}
                columns={[
                  { header: t.accounting.account, cell: (row) => <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.account}</span> },
                  { header: t.accounting.label, cell: (row) => accountLabel(row.account, row.label, lang) },
                  { header: t.common.amount, align: "right", cell: (row) => money(row.amount, lang) },
                ]}
              />
              <div className="mt-2 -mx-5 flex justify-between border-t border-line bg-[#FAFBFD] dark:bg-neutral-800 px-5 py-2.5 text-[0.86rem]">
                <span className="font-semibold text-ink-900">{t.accounting.totalAssets}</span>
                <strong className="tnum text-ink-900">{money(statements?.totalAssets ?? 0, lang)}</strong>
              </div>
              <p className="mt-5 mb-2 text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
                {t.accounting.liabilitiesLabel}
              </p>
              <Table
                rows={statements?.liabilityLines ?? []}
                keyOf={(row) => `l-${row.account}-${row.label}`}
                empty={t.common.empty}
                columns={[
                  { header: t.accounting.account, cell: (row) => <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.account}</span> },
                  { header: t.accounting.label, cell: (row) => accountLabel(row.account, row.label, lang) },
                  { header: t.common.amount, align: "right", cell: (row) => money(row.amount, lang) },
                ]}
              />
              <div className="mt-2 -mx-5 -mb-4 flex justify-between border-t border-line bg-[#FAFBFD] dark:bg-neutral-800 px-5 py-3 text-[0.88rem]">
                <span className="font-semibold text-ink-900">{t.accounting.totalLiabilities}</span>
                <strong className="tnum text-ink-900">{money(statements?.totalLiabilities ?? 0, lang)}</strong>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === "vat" && (
        <div className="space-y-5">
          <StatStrip
            cols={4}
            items={[
              { label: t.accounting.vatBase, value: money(vat?.base ?? 0, lang) },
              { label: t.accounting.vatCollected, value: money(vat?.collected ?? 0, lang), tone: "navy" },
              { label: t.accounting.vatDeductible, value: money(vat?.deductible ?? 0, lang) },
              {
                label: t.accounting.vatDueLabel,
                value: money(vat?.due ?? 0, lang),
                tone: (vat?.due ?? 0) > 0 ? "danger" : "success",
              },
            ]}
          />
          <Card title={t.accounting.vatReportTitle} subtitle={`${t.accounting.vatReportHint} · ${periodLabel(year, month, t.months)}`} actions={
            vat ? (
              <Button variant="secondary" size="sm" onClick={() => downloadReportAsWord({
                title: dict.accounting.vatReportTitle,
                subtitle: `${dict.accounting.vatReportHint} · ${periodLabel(year, month, dict.months)}`,
                site: selectedSite?.name ?? t.common.allSites,
                issuedBy: user?.fullName ?? "—",
                dateTime: `${new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "long", year: "numeric" })} · ${new Date().toLocaleTimeString(lang === "en" ? "en-US" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
                columns: [
                  { header: dict.common.period, weight: 16 },
                  { header: dict.accounting.invoicesCount, weight: 12, align: "right" },
                  { header: dict.accounting.vatBase, weight: 18, align: "right" },
                  { header: dict.accounting.vatCollected, weight: 18, align: "right" },
                  { header: dict.accounting.vatDeductible, weight: 18, align: "right" },
                  { header: dict.accounting.vatDueLabel, weight: 18, align: "right" },
                ],
                rows: [[
                  periodLabel(vat.year, vat.month, dict.months),
                  String(vat.invoices),
                  money(vat.base, lang),
                  money(vat.collected, lang),
                  money(vat.deductible, lang),
                  money(vat.due, lang),
                ]],
                filename: "tva.docx",
              })}>
                {t.common.download}
              </Button>
            ) : undefined
          }>
            <Table
              rows={vat ? [vat] : []}
              keyOf={(row) => `${row.year}-${row.month}`}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.common.period, cell: (row) => periodLabel(row.year, row.month, t.months) },
                { header: t.accounting.invoicesCount, align: "right", cell: (row) => row.invoices },
                { header: t.accounting.vatBase, align: "right", cell: (row) => money(row.base, lang) },
                { header: t.accounting.vatCollected, align: "right", cell: (row) => money(row.collected, lang) },
                { header: t.accounting.vatDeductible, align: "right", cell: (row) => money(row.deductible, lang) },
                { header: t.accounting.vatDueLabel, align: "right", cell: (row) => <strong>{money(row.due, lang)}</strong> },
              ]}
            />
            <p className="mt-3 text-[0.8rem] text-ink-400">{t.accounting.vatNote}</p>
          </Card>
        </div>
      )}

      {tab === "expenses" && (
        <div className="space-y-5">
          <Card
            title={t.accounting.expensesTitle}
            subtitle={t.accounting.expensesHint}
            bodyClassName="pt-2"
            actions={
              <>
                {canEdit && <Button size="sm" onClick={openNewExpense}>{t.accounting.newExpense}</Button>}
                <Button variant="secondary" size="sm" onClick={() => downloadReportAsWord({
                  title: dict.accounting.expensesTitle,
                  subtitle: `${date(from, lang)} → ${date(to, lang)}`,
                  site: selectedSite?.name ?? t.common.allSites,
                  issuedBy: user?.fullName ?? "—",
                  dateTime: `${new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "long", year: "numeric" })} · ${new Date().toLocaleTimeString(lang === "en" ? "en-US" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
                  columns: [
                    { header: dict.common.date, weight: 12 },
                    { header: dict.accounting.account, weight: 12 },
                    { header: dict.accounting.expenseCategory, weight: 14 },
                    { header: dict.accounting.supplier, weight: 16 },
                    { header: dict.accounting.label, weight: 24 },
                    { header: dict.accounting.amountHt, weight: 11, align: "right" },
                    { header: dict.accounting.vatAmount, weight: 11, align: "right" },
                  ],
                  rows: expenses.map((e) => [
                    date(e.businessDate, lang),
                    e.accountCode,
                    dict.accounting.expenseCategories[e.category as "PRODUITS"] ?? e.category,
                    e.supplier ?? "—",
                    e.label,
                    money(e.amountHt, lang),
                    money(e.vatAmount, lang),
                  ]),
                  filename: "depenses.docx",
                })} disabled={!expenses.length}>
                  {t.common.download}
                </Button>
              </>
            }
          >
            <Table
              rows={expensePaging.rows}
              keyOf={(row) => row.id}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.common.date, cell: (row) => date(row.businessDate, lang) },
                {
                  header: t.accounting.account,
                  cell: (row) => (
                    <span className="inline-flex flex-col gap-0.5">
                      <span className="code-id whitespace-nowrap font-medium text-navy-900 dark:text-neutral-100">{row.accountCode}</span>
                      <span className="text-[0.72rem] text-ink-500 dark:text-neutral-400">{accountLabel(row.accountCode, row.accountLabel, lang)}</span>
                    </span>
                  ),
                },
                { header: t.accounting.expenseCategory, cell: (row) => t.accounting.expenseCategories[row.category as "PRODUITS"] ?? row.category },
                { header: t.accounting.supplier, cell: (row) => row.supplier ?? "—" },
                { header: t.accounting.label, cell: (row) => row.label },
                { header: t.accounting.amountHt, align: "right", cell: (row) => money(row.amountHt, lang) },
                { header: t.accounting.vat, align: "right", cell: (row) => money(row.vatAmount, lang) },
                { header: t.common.total, align: "right", cell: (row) => <strong>{money(row.total, lang)}</strong> },
                {
                  header: t.common.status,
                  cell: (row) => (
                    <Badge tone={row.paid ? "success" : "warning"}>
                      {row.paid ? t.accounting.paid : t.accounting.unpaidExpense}
                    </Badge>
                  ),
                },
                {
                  header: t.common.actions,
                  align: "right",
                  cell: (row) =>
                    canEdit ? (
                      <div className="flex justify-end gap-0.5">
                        <Button variant="ghost" size="sm" className="px-1.5 py-0.5 text-[0.72rem]" onClick={() => openEditExpense(row)}>
                          {t.accounting.edit}
                        </Button>
                        <Button variant="ghost" size="sm" className="px-1.5 py-0.5 text-[0.72rem]" onClick={() => void deleteExpense(row)}>
                          {t.accounting.delete}
                        </Button>
                      </div>
                    ) : null,
                },
              ]}
              footer={
                expensePaging.pageCount > 1 ? (
                  <PageFooterRow colSpan={10} paging={expensePaging} onChange={setExpensePage} />
                ) : undefined
              }
            />
          </Card>
        </div>
      )}

      {tab === "suppliers" && (
        <div className="space-y-5">
          <StatStrip
            cols={4}
            items={[
              { label: t.accounting.payables, value: money(supplierAging?.total ?? 0, lang), tone: "navy" },
              { label: t.accounting.payablesOverdue, value: money(supplierAging?.overdue ?? 0, lang), tone: "water" },
              { label: t.accounting.suppliersCount, value: number(suppliers.filter((row) => row.active).length, lang, 0) },
              { label: t.accounting.openInvoices, value: number(supplierInvoices.filter((row) => row.balance > 0).length, lang, 0) },
            ]}
          />

          <Card
            title={t.accounting.supplierInvoicesTitle}
            subtitle={t.accounting.supplierInvoicesHint}
            bodyClassName="pt-2"
            actions={
              canEdit ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={openNewSupplier}>
                    {t.accounting.newSupplier}
                  </Button>
                  <Button size="sm" onClick={openNewInvoice}>
                    {t.accounting.newSupplierInvoice}
                  </Button>
                </div>
              ) : undefined
            }
          >
            <Table
              rows={matching(supplierInvoices, (row) => [row.supplierName, row.supplierCode, row.number, row.label, row.reference])}
              keyOf={(row) => row.id}
              loading={loading}
              empty={t.common.empty}
              columns={[
                {
                  header: t.accounting.supplier,
                  cell: (row) => (
                    <span>
                      <span className="font-medium text-navy-900 dark:text-neutral-100">{row.supplierName}</span>
                      <br />
                      <span className="text-[0.74rem] text-ink-400">{row.supplierCode} · {row.number}</span>
                    </span>
                  ),
                },
                { header: t.accounting.label, cell: (row) => row.label },
                { header: t.accounting.supplierInvoiceDate, cell: (row) => date(row.invoiceDate, lang) },
                { header: t.accounting.supplierDueDate, cell: (row) => date(row.dueDate, lang) },
                { header: t.common.total, align: "right", cell: (row) => money(row.total, lang) },
                { header: t.accounting.supplierPaid, align: "right", cell: (row) => money(row.paidAmount, lang) },
                { header: t.accounting.supplierBalance, align: "right", cell: (row) => <strong>{money(row.balance, lang)}</strong> },
                {
                  header: t.common.status,
                  cell: (row) => (
                    <Badge tone={row.balance <= 0 ? "success" : row.overdueDays > 0 ? "warning" : "neutral"}>
                      {t.accounting.supplierStatus[row.status as "A_ECHOIR"] ?? row.status}
                    </Badge>
                  ),
                },
                {
                  header: t.common.actions,
                  align: "right",
                  cell: (row) =>
                    canEdit ? (
                      <ActionsMenu
                        items={[
                          ...(row.balance > 0
                            ? [{ label: t.accounting.paySupplierInvoice, onClick: () => openPayment(row) }]
                            : []),
                          ...(row.paidAmount === 0
                            ? [
                                { label: t.accounting.edit, onClick: () => openEditInvoice(row) },
                                { label: t.accounting.delete, onClick: () => void deleteInvoice(row), danger: true },
                              ]
                            : []),
                        ]}
                      />
                    ) : null,
                },
              ]}
            />
          </Card>

          <Card
            title={t.accounting.supplierAgingTitle}
            subtitle={t.accounting.supplierAgingHint}
            bodyClassName="pt-2"
            actions={
              <>
                <Button variant="secondary" size="sm" onClick={exportSupplierAging} disabled={!supplierAging}>
                  {t.accounting.exportCsv}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => downloadReportAsWord({
                  title: dict.accounting.supplierAgingTitle,
                  subtitle: `${dict.accounting.supplierAgingHint} · ${supplierAging!.asOf}`,
                  site: selectedSite?.name ?? t.common.allSites,
                  issuedBy: user?.fullName ?? "—",
                  dateTime: `${new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "long", year: "numeric" })} · ${new Date().toLocaleTimeString(lang === "en" ? "en-US" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
                  summary: [{ label: "TOTAL", value: money(supplierAging!.total, lang) }],
                  columns: [
                    { header: dict.accounting.supplier, weight: 20 },
                    { header: dict.accounting.code, weight: 10 },
                    { header: dict.accounting.unpaid, weight: 8, align: "right" },
                    { header: dict.accounting.oldest, weight: 8, align: "right" },
                    { header: dict.accounting.current, weight: 10, align: "right" },
                    { header: dict.accounting.d30, weight: 10, align: "right" },
                    { header: dict.accounting.d60, weight: 10, align: "right" },
                    { header: dict.accounting.d90, weight: 10, align: "right" },
                    { header: dict.accounting.d180, weight: 10, align: "right" },
                    { header: dict.invoices.balance, weight: 12, align: "right" },
                  ],
                  rows: (supplierAging!.rows ?? []).map((row) => [
                    row.name,
                    row.code,
                    String(row.openInvoices),
                    row.oldestDays > 0 ? `${row.oldestDays}` : "—",
                    money(row.d0, lang),
                    money(row.d30, lang),
                    money(row.d60, lang),
                    money(row.d90, lang),
                    money(row.d180, lang),
                    money(row.balance, lang),
                  ]),
                  filename: "dettes-fournisseurs.docx",
                })} disabled={!supplierAging}>
                  {t.common.download}
                </Button>
              </>
            }
          >
            <Table
              rows={matching(supplierAging?.rows ?? [], (row) => [row.name, row.code])}
              keyOf={(row) => row.supplierId}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.accounting.supplier, cell: (row) => <span>{row.name}<br /><span className="code-id text-[0.72rem] text-ink-400">{row.code}</span></span> },
                { header: t.accounting.unpaid, align: "right", cell: (row) => row.openInvoices },
                { header: t.accounting.oldest, align: "right", cell: (row) => (row.oldestDays > 0 ? `${row.oldestDays} ${t.accounting.dayUnit}` : "—") },
                { header: t.accounting.current, align: "right", cell: (row) => money(row.d0, lang) },
                { header: t.accounting.d30, align: "right", cell: (row) => money(row.d30, lang) },
                { header: t.accounting.d60, align: "right", cell: (row) => money(row.d60, lang) },
                { header: t.accounting.d90, align: "right", cell: (row) => money(row.d90, lang) },
                { header: t.accounting.d180, align: "right", cell: (row) => money(row.d180, lang) },
                { header: t.common.total, align: "right", cell: (row) => <strong>{money(row.balance, lang)}</strong> },
              ]}
            />
          </Card>

          <Card
            title={t.accounting.suppliersTitle}
            subtitle={t.accounting.suppliersHint}
            bodyClassName="pt-2"
            actions={
              canEdit ? (
                <Button size="sm" onClick={openNewSupplier}>{t.accounting.newSupplier}</Button>
              ) : undefined
            }
          >
            <Table
              rows={matching(suppliers, (row) => [row.code, row.name, row.category, row.phone, row.taxId])}
              keyOf={(row) => row.id}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.accounting.code, cell: (row) => <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.code}</span> },
                { header: t.accounting.supplier, cell: (row) => row.name },
                { header: t.accounting.expenseCategory, cell: (row) => t.accounting.expenseCategories[row.category as "PRODUITS"] ?? row.category },
                { header: t.accounting.supplierPhone, cell: (row) => row.phone ?? "—" },
                { header: t.accounting.supplierBalance, align: "right", cell: (row) => <strong>{money(row.payable, lang)}</strong> },
                {
                  header: t.common.status,
                  cell: (row) =>
                    row.active ? <Badge tone="success">{t.common.active}</Badge> : <Badge tone="neutral">{t.accounting.inactive}</Badge>,
                },
                {
                  header: t.common.actions,
                  align: "right",
                  cell: (row) =>
                    canEdit ? (
                      <ActionsMenu
                        items={[
                          { label: t.accounting.edit, onClick: () => openEditSupplier(row) },
                          row.active
                            ? { label: t.accounting.deactivate, onClick: () => void deactivateSupplier(row), danger: true }
                            : { label: t.accounting.reactivate, onClick: () => void activateSupplier(row) },
                        ]}
                      />
                    ) : null,
                },
              ]}
            />
          </Card>
        </div>
      )}

      {tab === "assets" && (
        <div className="space-y-5">
          <StatStrip
            cols={3}
            items={[
              { label: t.accounting.assetsCount, value: number(assets.filter((row) => row.active).length, lang, 0) },
              { label: t.accounting.grossValue, value: money(assets.reduce((sum, row) => sum + row.cost, 0), lang) },
              { label: t.accounting.netValue, value: money(assets.reduce((sum, row) => sum + row.netValue, 0), lang), tone: "navy" },
            ]}
          />
          <Card
            title={t.accounting.assetsTitle}
            subtitle={t.accounting.assetsHint}
            bodyClassName="pt-2"
            actions={
              <>
                {canEdit && <Button size="sm" onClick={openNewAsset}>{t.accounting.newAsset}</Button>}
                <Button variant="secondary" size="sm" onClick={() => downloadReportAsWord({
                  title: dict.accounting.assetsTitle,
                  subtitle: dict.accounting.assetsHint,
                  site: selectedSite?.name ?? t.common.allSites,
                  issuedBy: user?.fullName ?? "—",
                  dateTime: `${new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "long", year: "numeric" })} · ${new Date().toLocaleTimeString(lang === "en" ? "en-US" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
                  columns: [
                    { header: dict.accounting.assetCode, weight: 10 },
                    { header: dict.accounting.assetLabel, weight: 22 },
                    { header: dict.accounting.acquiredOn, weight: 12 },
                    { header: dict.accounting.cost, weight: 12, align: "right" },
                    { header: dict.accounting.annualDepreciation, weight: 14, align: "right" },
                    { header: dict.accounting.accumulated, weight: 14, align: "right" },
                    { header: dict.accounting.netValue, weight: 14, align: "right" },
                    { header: dict.common.status, weight: 12 },
                  ],
                  rows: filteredAssets.map((a) => [
                    a.code,
                    `${a.label} — ${dict.accounting.assetCategories[a.category as "PRODUCTION"] ?? a.category}`,
                    date(a.acquiredOn, lang),
                    money(a.cost, lang),
                    money(a.annualDepreciation, lang),
                    money(a.accumulatedDepreciation, lang),
                    money(a.netValue, lang),
                    a.active ? dict.common.active : dict.accounting.inactive,
                  ]),
                  filename: "immobilisations.docx",
                })} disabled={!filteredAssets.length}>
                  {t.common.download}
                </Button>
              </>
            }
          >
            <Table
              rows={matching(filteredAssets, (row) => [row.code, row.label, row.category, row.siteCode])}
              keyOf={(row) => row.id}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.accounting.assetCode, cell: (row) => <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.code}</span> },
                { header: t.accounting.assetLabel, cell: (row) => <span>{row.label}<br /><span className="text-[0.74rem] text-ink-400">{t.accounting.assetCategories[row.category as "PRODUCTION"] ?? row.category}{row.siteCode ? ` · ${row.siteCode}` : ""}</span></span> },
                { header: t.accounting.acquiredOn, cell: (row) => date(row.acquiredOn, lang) },
                { header: t.accounting.cost, align: "right", cell: (row) => money(row.cost, lang) },
                { header: t.accounting.annualDepreciation, align: "right", cell: (row) => money(row.annualDepreciation, lang) },
                { header: t.accounting.accumulated, align: "right", cell: (row) => money(row.accumulatedDepreciation, lang) },
                { header: t.accounting.netValue, align: "right", cell: (row) => <strong>{money(row.netValue, lang)}</strong> },
                {
                  header: t.common.status,
                  cell: (row) => (
                    <Badge tone={row.active ? "success" : "neutral"}>
                      {row.active ? t.common.active : t.accounting.inactive}
                    </Badge>
                  ),
                },
                {
                  header: t.common.actions,
                  align: "right",
                  cell: (row) =>
                    canEdit ? (
                      <div className="flex flex-wrap justify-end gap-0.5">
                        <Button variant="ghost" size="sm" className="px-1.5 py-0.5 text-[0.72rem]" onClick={() => openEditAsset(row)}>
                          {t.accounting.edit}
                        </Button>
                        {row.active ? (
                          <Button variant="ghost" size="sm" className="px-1.5 py-0.5 text-[0.72rem]" onClick={() => void deactivateAsset(row)}>
                            {t.accounting.writeOff}
                          </Button>
                        ) : (
                          <Button variant="ghost" size="sm" className="px-1.5 py-0.5 text-[0.72rem]" onClick={() => void activateAsset(row)}>
                            {t.accounting.reactivate}
                          </Button>
                        )}
                      </div>
                    ) : null,
                },
              ]}
            />
          </Card>
        </div>
      )}

      {tab === "budget" && (
        <div className="space-y-5">
          <Card
            title={t.accounting.budgetTitle}
            subtitle={`${t.accounting.budgetHint} · ${year}`}
            bodyClassName="pt-2"
            actions={
              <>
                {canEdit && <Button size="sm" loading={busy} onClick={() => void saveBudget()}>{t.accounting.saveBudget}</Button>}
                <Button variant="secondary" size="sm" onClick={() => downloadReportAsWord({
                  title: dict.accounting.budgetTitle,
                  subtitle: `${dict.accounting.budgetHint} · ${year}`,
                  site: selectedSite?.name ?? t.common.allSites,
                  issuedBy: user?.fullName ?? "—",
                  dateTime: `${new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "long", year: "numeric" })} · ${new Date().toLocaleTimeString(lang === "en" ? "en-US" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
                  columns: [
                    { header: dict.accounting.account, weight: 12 },
                    { header: dict.accounting.accountLabel, weight: 38 },
                    { header: dict.accounting.budgetAnnual, weight: 16, align: "right" },
                    { header: dict.accounting.budgetActual, weight: 16, align: "right" },
                    { header: dict.accounting.variance, weight: 18, align: "right" },
                  ],
                  rows: budget.map((row) => [
                    row.accountCode,
                    accountLabel(row.accountCode, row.label, lang),
                    money(row.annualAmount, lang),
                    money(row.actual, lang),
                    money(row.actual - row.annualAmount, lang),
                  ]),
                  filename: "budget.docx",
                })} disabled={!budget.length}>
                  {t.common.download}
                </Button>
              </>
            }
          >
            <Table
              rows={budget}
              keyOf={(row) => row.accountCode}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.accounting.account, cell: (row) => <span className="code-id font-medium text-navy-900 dark:text-neutral-100">{row.accountCode}</span> },
                { header: t.accounting.accountLabel, cell: (row) => accountLabel(row.accountCode, row.label, lang) },
                {
                  header: t.accounting.budgetAnnual,
                  align: "right",
                  cell: (row) => (
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      className="tnum w-[150px] text-right"
                      value={budgetDraft[row.accountCode] ?? String(row.annualAmount)}
                      disabled={!canEdit}
                      onChange={(event) =>
                        setBudgetDraft({ ...budgetDraft, [row.accountCode]: event.target.value })
                      }
                    />
                  ),
                },
                { header: t.accounting.budgetActual, align: "right", cell: (row) => money(row.actual, lang) },
                {
                  header: t.accounting.variance,
                  align: "right",
                  cell: (row) => {
                    const value = Number(budgetDraft[row.accountCode] ?? row.annualAmount) || 0;
                    const variance = value - row.actual;
                    return (
                      <strong className={variance >= 0 ? "text-emerald-700" : "text-danger-600"}>
                        {money(variance, lang)}
                      </strong>
                    );
                  },
                },
              ]}
            />
          </Card>
        </div>
      )}

      {tab === "closing" && (
        <div className="space-y-5">
          {closing && (
            <Card
              title={t.accounting.closingCheckTitle}
              subtitle={t.accounting.closingCheckHint}
              bodyClassName="pt-2"
              actions={
                <Badge tone={closing.ready ? "success" : "warning"}>
                  {closing.ready ? t.accounting.closingReady : t.accounting.closingNotReady}
                </Badge>
              }
            >
              <Table
                rows={closing.checks}
                keyOf={(row) => row.key}
                empty={t.common.empty}
                columns={[
                  {
                    header: t.accounting.check,
                    cell: (row) => t.accounting.closingChecks[row.key as "supplierDue"] ?? row.key,
                  },
                  {
                    header: t.common.status,
                    cell: (row) => (
                      <Badge tone={row.ok ? "success" : row.blocking ? "warning" : "neutral"}>
                        {row.ok ? t.accounting.checkOk : row.blocking ? t.accounting.checkBlocking : t.accounting.checkWatch}
                      </Badge>
                    ),
                  },
                  { header: t.accounting.count, align: "right", cell: (row) => (row.count ? number(row.count, lang, 0) : "—") },
                  { header: t.common.amount, align: "right", cell: (row) => (row.amount ? money(row.amount, lang) : "—") },
                ]}
              />
            </Card>
          )}
          <Card
            title={t.accounting.closingTitle}
            subtitle={t.accounting.closingHint}
            bodyClassName="pt-2"
            actions={
              <>
                {canEdit && <Button loading={busy} onClick={() => void closePeriod()}>{t.accounting.closePeriod}</Button>}
                <Button variant="secondary" size="sm" onClick={() => downloadReportAsWord({
                  title: dict.accounting.closingTitle,
                  subtitle: dict.accounting.closingHint,
                  site: selectedSite?.name ?? t.common.allSites,
                  issuedBy: user?.fullName ?? "—",
                  dateTime: `${new Date().toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "long", year: "numeric" })} · ${new Date().toLocaleTimeString(lang === "en" ? "en-US" : "fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
                  columns: [
                    { header: dict.common.period, weight: 18 },
                    { header: dict.common.status, weight: 14 },
                    { header: dict.accounting.closedPeriod, weight: 26 },
                    { header: dict.accounting.closedBy, weight: 20 },
                    { header: dict.accounting.note, weight: 22 },
                  ],
                  rows: (periods ?? []).map((p) => [
                    periodLabel(p.year, p.month, dict.months),
                    p.closed ? dict.accounting.alreadyClosed : dict.accounting.open,
                    p.closedAt ? dateTime(p.closedAt, lang) : "—",
                    p.closedBy ?? "—",
                    p.note ?? "—",
                  ]),
                  filename: "cloture.docx",
                })} disabled={!periods?.length}>
                  {t.common.download}
                </Button>
              </>
            }
          >
            <Table
              rows={periods}
              keyOf={(row) => `${row.year}-${row.month}`}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.common.period, cell: (row) => periodLabel(row.year, row.month, t.months) },
                { header: t.common.status, cell: (row) => <Badge tone={row.closed ? "success" : "warning"}>{row.closed ? t.accounting.alreadyClosed : t.accounting.open}</Badge> },
                { header: t.accounting.closedPeriod, cell: (row) => (row.closedAt ? dateTime(row.closedAt, lang) : "—") },
                { header: t.accounting.closedBy, cell: (row) => row.closedBy ?? "—" },
                { header: t.accounting.note, cell: (row) => row.note ?? "—" },
              ]}
            />
          </Card>

          <Card
            title={t.accounting.depositsTitle}
            bodyClassName="pt-2"
            actions={<Button size="sm" onClick={() => setDepositOpen(true)}>{t.accounting.deposit}</Button>}
          >
            <Table
              rows={matching(deposits, (row) => [row.bank, row.reference, row.siteCode, row.depositedBy])}
              keyOf={(row) => row.id}
              loading={loading}
              empty={t.common.empty}
              columns={[
                { header: t.common.date, cell: (row) => date(row.businessDate, lang) },
                { header: t.common.site, cell: (row) => row.siteCode },
                { header: t.accounting.depositBank, cell: (row) => row.bank ?? "—" },
                { header: t.accounting.depositReference, cell: (row) => row.reference ?? "—" },
                { header: t.common.amount, align: "right", cell: (row) => money(row.amount, lang) },
                { header: t.accounting.depositedBy, cell: (row) => row.depositedBy },
              ]}
            />
          </Card>
        </div>
      )}

      {tab === "charges" && (
        <div className="space-y-5">
          <Card
            title={t.accounting.chargesTitle}
            subtitle={t.accounting.chargesHint}
            bodyClassName="pt-2"
            actions={
              <div className="flex items-center gap-2">
                {chargesFiltered && (
                  <span className="text-[0.76rem] font-medium tabular-nums text-ink-400">
                    {filteredCharges.length} / {charges.length}
                  </span>
                )}
                {canManageCharges && (
                  <Button size="sm" onClick={newCharge}>{t.accounting.newCharge}</Button>
                )}
              </div>
            }
          >
            <Table
              rows={filteredCharges}
              keyOf={(row) => row.id}
              loading={loading}
              empty={chargesFiltered ? t.accounting.noChargeMatch : t.common.empty}
              minWidth="min-w-[820px]"
              columns={[
                {
                  header: t.accounting.code,
                  cell: (row) => (
                    <span className="code-id inline-flex rounded border border-line bg-sand-50 px-1.5 py-0.5 text-[0.72rem] font-semibold text-navy-900 dark:text-neutral-100 dark:bg-neutral-800 dark:border-neutral-700">
                      {row.code}
                    </span>
                  ),
                },
                {
                  header: t.accounting.label,
                  cell: (row) => (
                    <span className="font-medium text-ink-900">{chargeLabel(row.label, lang)}</span>
                  ),
                },
                {
                  header: t.accounting.kind,
                  cell: (row) => (
                    <Badge tone="neutral">
                      {t.accounting.chargeKinds[row.kind as "AUTRE"] ?? row.kind}
                    </Badge>
                  ),
                },
                {
                  header: t.accounting.amount,
                  align: "right",
                  cell: (row) => (
                    <span className="font-semibold text-ink-900">{money(row.defaultAmount, lang)}</span>
                  ),
                },
                {
                  header: t.accounting.vatRate,
                  align: "right",
                  cell: (row) => `${number(row.vatRate, lang, 0)} %`,
                },
                {
                  header: t.common.status,
                  cell: (row) =>
                    row.active ? <Badge tone="success">{t.common.active}</Badge> : <Badge tone="neutral">{t.accounting.inactive}</Badge>,
                },
                {
                  header: t.common.actions,
                  align: "right",
                  cell: (row) =>
                    canEdit ? (
                      <div className="flex items-center justify-end gap-0.5">
                        <IconButton label={t.accounting.editCharge} onClick={() => editCharge(row)}>
                          <path d="M4 20h4L18 10a2.83 2.83 0 0 0-4-4L4 16v4Z" />
                          <path d="m13.5 6.5 4 4" />
                        </IconButton>
                        <IconButton
                          label={row.active ? t.accounting.deactivate : t.accounting.reactivate}
                          onClick={() => {
                            setChargeTargetError("");
                            setChargeTarget({ row, action: row.active ? "deactivate" : "activate" });
                          }}
                        >
                          {row.active ? (
                            <>
                              <path d="M12 3v8" />
                              <path d="M6.3 6.3a8 8 0 1 0 11.4 0" />
                            </>
                          ) : (
                            <>
                              <path d="M12 21v-8" />
                              <path d="M6.3 17.7a8 8 0 1 1 11.4 0" />
                            </>
                          )}
                        </IconButton>
                        {user?.role === "ADMIN" && (
                          <IconButton
                            danger
                            label={t.accounting.deleteCharge}
                            onClick={() => {
                              setChargeTargetError("");
                              setChargeTarget({ row, action: "delete" });
                            }}
                          >
                          <path d="M4 7h16" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="m6 7 1 13h10l1-13" />
                          <path d="M9 7V4h6v3" />
                        </IconButton>
                        )}
                      </div>
                    ) : null,
                },
              ]}
            />
          </Card>

          <Card title={t.accounting.rentalsTitle} bodyClassName="pt-2">
            <Table
              rows={rentals}
              keyOf={(row) => row.caliber}
              empty={t.common.empty}
              columns={[
                { header: t.accounting.caliber, cell: (row) => `${row.caliber} mm` },
                {
                  header: t.accounting.monthlyAmount,
                  cell: (row) => <RentalEditor row={row} disabled={!canEdit} onSave={saveRental} lang={lang} />,
                },
                { header: t.accounting.vatRate, align: "right", cell: (row) => number(row.vatRate, lang, 0) },
                {
                  header: t.common.status,
                  cell: (row) =>
                    row.active ? <Badge tone="success">{t.common.active}</Badge> : <Badge tone="neutral">{t.accounting.inactive}</Badge>,
                },
              ]}
            />
          </Card>
        </div>
      )}

      {tab === "users" && <Users sites={sites} siteId={siteId} onSitesChange={setSites} />}
      {tab === "audit" && <Audit />}
      {tab === "billing" && <Billing sites={sites} siteId={siteId} />}
      {tab === "bornes" && <Bornes sites={sites} siteId={siteId} />}
      {tab === "approvals" && <Approvals />}
      {tab === "messages" && <Messages />}
          </div>
        </div>
      </div>

      <Modal open={depositOpen} title={t.accounting.deposit} onClose={() => setDepositOpen(false)}>
        <form onSubmit={saveDeposit} className="space-y-4">
          <Field label={t.common.date}>
            <Input type="date" value={depositForm.date} onChange={(event) => setDepositForm({ ...depositForm, date: event.target.value })} required />
          </Field>
          <Field label={t.accounting.depositAmount}>
            <Input type="number" min={0} step="0.01" value={depositForm.amount} onChange={(event) => setDepositForm({ ...depositForm, amount: event.target.value })} className="tnum" required autoFocus />
          </Field>
          <Field label={t.accounting.depositBank}>
            <Input value={depositForm.bank} onChange={(event) => setDepositForm({ ...depositForm, bank: event.target.value })} />
          </Field>
          <Field label={t.accounting.depositReference}>
            <Input value={depositForm.reference} onChange={(event) => setDepositForm({ ...depositForm, reference: event.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setDepositOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" loading={busy}>{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={chargeOpen}
        title={chargeForm.id ? t.accounting.editCharge : t.accounting.newCharge}
        onClose={() => setChargeOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setChargeOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" form="charge-form" loading={busy}>
              {t.common.save}
            </Button>
          </>
        }
      >
        <p className="text-[0.83rem] leading-snug text-ink-600">
          {chargeForm.id ? t.accounting.chargeEditHint : t.accounting.chargeDialogHint}
        </p>

        <form id="charge-form" onSubmit={saveCharge} className="mt-4 space-y-4">
          <div role="group" aria-labelledby="charge-identity" className="space-y-3">
            <p id="charge-identity" className="text-[0.68rem] font-semibold tracking-[0.08em] uppercase text-ink-400">
              {t.accounting.chargeIdentity}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`${t.accounting.code} *`} hint={t.accounting.chargeCodeHint}>
                <Input
                  value={chargeForm.code}
                  onChange={(event) =>
                    setChargeForm({
                      ...chargeForm,
                      code: event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                    })
                  }
                  placeholder="BRANCHEMENT"
                  maxLength={40}
                  className="code-id uppercase"
                  required
                  autoFocus
                />
              </Field>
              <Field label={t.accounting.kind}>
                <Select value={chargeForm.kind} onChange={(event) => setChargeForm({ ...chargeForm, kind: event.target.value })}>
                  {["BRANCHEMENT", "REOUVERTURE", "CAUTION", "COMPTEUR", "PENALITE", "COUPURE", "AUTRE"].map((value) => (
                    <option key={value} value={value}>
                      {t.accounting.chargeKinds[value as "AUTRE"]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label={`${t.accounting.label} *`} hint={t.accounting.chargeLabelHint}>
              <Input
                value={chargeForm.label}
                onChange={(event) => setChargeForm({ ...chargeForm, label: event.target.value })}
                maxLength={160}
                required
              />
            </Field>
          </div>

          <div
            role="group"
            aria-labelledby="charge-pricing"
            className="space-y-3 rounded-lg border border-line bg-[#FAFBFD] dark:bg-neutral-800 px-3.5 py-3"
          >
            <p id="charge-pricing" className="text-[0.68rem] font-semibold tracking-[0.08em] uppercase text-ink-400">
              {t.accounting.chargePricing}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`${t.accounting.amount} *`} hint={t.accounting.chargeAmountHint}>
                <div className="relative">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={chargeForm.defaultAmount}
                    onChange={(event) => setChargeForm({ ...chargeForm, defaultAmount: event.target.value })}
                    className="tnum pr-12 text-right"
                    required
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[0.72rem] font-semibold text-ink-400">
                    FC
                  </span>
                </div>
              </Field>
              <Field label={t.accounting.vatRate} hint={t.accounting.chargeVatHint}>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={chargeForm.vatRate}
                  onChange={(event) => setChargeForm({ ...chargeForm, vatRate: event.target.value })}
                  className="tnum text-right"
                />
              </Field>
            </div>
            <div className="flex items-baseline justify-between border-t border-line/70 pt-2.5">
              <span className="text-[0.78rem] font-medium text-ink-600">{t.accounting.chargeTotalTtc}</span>
              <span className="tnum text-[0.95rem] font-semibold text-navy-900 dark:text-neutral-100">
                {chargeTotalPreview > 0 ? money(chargeTotalPreview, lang) : "—"}
              </span>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={chargeTarget !== null}
        title={
          chargeTarget?.action === "delete"
            ? t.accounting.deleteCharge
            : chargeTarget?.action === "activate"
              ? t.accounting.reactivate
              : t.accounting.deactivate
        }
        onClose={() => setChargeTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setChargeTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button
              type="submit"
              form="charge-target-form"
              loading={chargeTargetBusy}
              variant={chargeTarget?.action === "delete" ? "danger" : "primary"}
            >
              {chargeTarget?.action === "delete" ? t.accounting.deleteCharge : t.common.confirm}
            </Button>
          </>
        }
      >
        <form id="charge-target-form" onSubmit={runChargeTarget} className="space-y-3">
          {chargeTarget && (
            <>
              <div className="rounded-md border border-line bg-[#FAFBFD] dark:bg-neutral-800 px-3.5 py-2.5">
                <p className="text-[0.86rem] font-medium text-ink-900">
                  {chargeLabel(chargeTarget.row.label, lang)}
                </p>
                <p className="mt-0.5 text-[0.74rem] text-ink-400">
                  <span className="code-id">{chargeTarget.row.code}</span> ·{" "}
                  {money(chargeTarget.row.defaultAmount, lang)}
                </p>
              </div>
              <p className="text-[0.84rem] leading-snug text-ink-600">
                {chargeTarget.action === "delete"
                  ? t.accounting.deleteChargeHint.replace(
                      "{label}",
                      chargeLabel(chargeTarget.row.label, lang),
                    )
                  : chargeTarget.action === "activate"
                    ? t.accounting.activateChargeHint
                    : t.accounting.deactivateChargeHint}
              </p>
              {chargeTargetError && <Alert tone="danger">{chargeTargetError}</Alert>}
            </>
          )}
        </form>
      </Modal>

      <Modal open={supplierOpen} title={supplierEditingId ? t.accounting.editSupplier : t.accounting.newSupplier} onClose={() => setSupplierOpen(false)} wide>
        <form onSubmit={saveSupplier} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.code}>
              <Input value={supplierForm.code} onChange={(event) => setSupplierForm({ ...supplierForm, code: event.target.value })} placeholder="KIVU-CHEM" required disabled={Boolean(supplierEditingId)} autoFocus={!supplierEditingId} />
            </Field>
            <Field label={t.accounting.expenseCategory}>
              <Select value={supplierForm.category} onChange={(event) => setSupplierForm({ ...supplierForm, category: event.target.value })}>
                {EXPENSE_CATEGORIES.map((value) => (
                  <option key={value} value={value}>{t.accounting.expenseCategories[value as "PRODUITS"]}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label={t.accounting.supplier}>
            <Input value={supplierForm.name} onChange={(event) => setSupplierForm({ ...supplierForm, name: event.target.value })} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.supplierTaxId}>
              <Input value={supplierForm.taxId} onChange={(event) => setSupplierForm({ ...supplierForm, taxId: event.target.value })} />
            </Field>
            <Field label={t.accounting.supplierPhone}>
              <Input value={supplierForm.phone} onChange={(event) => setSupplierForm({ ...supplierForm, phone: event.target.value })} />
            </Field>
          </div>
          <Field label={t.accounting.supplierAddress}>
            <Input value={supplierForm.address} onChange={(event) => setSupplierForm({ ...supplierForm, address: event.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setSupplierOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" loading={busy}>{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={invoiceOpen} title={invoiceEditingId ? t.accounting.editSupplierInvoice : t.accounting.newSupplierInvoice} onClose={() => setInvoiceOpen(false)} wide>
        <form onSubmit={saveInvoice} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.supplier}>
              <Select value={invoiceForm.supplierId} onChange={(event) => setInvoiceForm({ ...invoiceForm, supplierId: event.target.value })} required disabled={Boolean(invoiceEditingId)}>
                <option value="">{t.accounting.chooseSupplier}</option>
                {(invoiceEditingId ? suppliers : suppliers.filter((row) => row.active)).map((row) => (
                  <option key={row.id} value={row.id}>{row.name}</option>
                ))}
              </Select>
            </Field>
            <Field label={t.accounting.supplierInvoiceNumber}>
              <Input value={invoiceForm.number} onChange={(event) => setInvoiceForm({ ...invoiceForm, number: event.target.value })} required disabled={Boolean(invoiceEditingId)} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.supplierInvoiceDate}>
              <Input type="date" value={invoiceForm.invoiceDate} onChange={(event) => setInvoiceForm({ ...invoiceForm, invoiceDate: event.target.value })} required />
            </Field>
            <Field label={t.accounting.supplierDueDate}>
              <Input type="date" value={invoiceForm.dueDate} onChange={(event) => setInvoiceForm({ ...invoiceForm, dueDate: event.target.value })} required />
            </Field>
          </div>
          <Field label={t.accounting.account}>
            <Select value={invoiceForm.accountCode} onChange={(event) => setInvoiceForm({ ...invoiceForm, accountCode: event.target.value })}>
              {accounts.filter((item) => item.accountClass === 6 || item.accountClass === 2).map((item) => (
                <option key={item.code} value={item.code}>{item.code} — {accountLabel(item.code, item.label, lang)}</option>
              ))}
            </Select>
          </Field>
          <Field label={t.accounting.label}>
            <Input value={invoiceForm.label} onChange={(event) => setInvoiceForm({ ...invoiceForm, label: event.target.value })} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t.accounting.amountHt}>
              <Input type="number" min={0} step="0.01" value={invoiceForm.amountHt} onChange={(event) => setInvoiceForm({ ...invoiceForm, amountHt: event.target.value })} className="tnum" required />
            </Field>
            <Field label={t.accounting.vatAmount}>
              <Input type="number" min={0} step="0.01" value={invoiceForm.vatAmount} onChange={(event) => setInvoiceForm({ ...invoiceForm, vatAmount: event.target.value })} className="tnum" />
            </Field>
            <Field label={t.accounting.reference}>
              <Input value={invoiceForm.reference} onChange={(event) => setInvoiceForm({ ...invoiceForm, reference: event.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setInvoiceOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" loading={busy}>{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={payFor !== null}
        title={`${t.accounting.paySupplierInvoice}${payFor ? ` · ${payFor.supplierName} ${payFor.number}` : ""}`}
        onClose={() => setPayFor(null)}
      >
        <form onSubmit={payInvoice} className="space-y-4">
          <p className="text-[0.84rem] text-ink-600">
            {t.accounting.supplierBalance}: <strong className="tnum">{money(payFor?.balance ?? 0, lang)}</strong>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.common.date}>
              <Input type="date" value={payForm.date} onChange={(event) => setPayForm({ ...payForm, date: event.target.value })} required />
            </Field>
            <Field label={t.accounting.amount}>
              <Input type="number" min={0} step="0.01" value={payForm.amount} onChange={(event) => setPayForm({ ...payForm, amount: event.target.value })} className="tnum" required autoFocus />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.paymentMethod}>
              <Select value={payForm.method} onChange={(event) => setPayForm({ ...payForm, method: event.target.value })}>
                {["VIREMENT", "ESPECES", "CHEQUE", "MOBILE_MONEY"].map((value) => (
                  <option key={value} value={value}>{t.accounting.paymentMethods[value as "VIREMENT"] ?? value}</option>
                ))}
              </Select>
            </Field>
            <Field label={t.accounting.reference}>
              <Input value={payForm.reference} onChange={(event) => setPayForm({ ...payForm, reference: event.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setPayFor(null)}>{t.common.cancel}</Button>
            <Button type="submit" loading={busy}>{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={expenseOpen}
        title={expenseEditingId ? t.accounting.editExpense : t.accounting.newExpense}
        onClose={() => {
          setExpenseOpen(false);
          resetExpenseForm();
        }}
        wide
      >
        <form onSubmit={saveExpense} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.common.date}>
              <Input type="date" value={expenseForm.date} onChange={(event) => setExpenseForm({ ...expenseForm, date: event.target.value })} required />
            </Field>
            <Field label={t.accounting.expenseCategory}>
              <Select value={expenseForm.category} onChange={(event) => setExpenseForm({ ...expenseForm, category: event.target.value })}>
                {EXPENSE_CATEGORIES.map((value) => (
                  <option key={value} value={value}>{t.accounting.expenseCategories[value as "PRODUITS"]}</option>
                ))}
                {canManageExpenseCategories && (
                  <option value="__new__">{t.accounting.newExpenseCategory}</option>
                )}
              </Select>
              {expenseForm.category === "__new__" && (
                <Input
                  value={newExpenseCategory}
                  onChange={(event) => setNewExpenseCategory(event.target.value)}
                  placeholder={t.accounting.newExpenseCategory}
                  className="mt-2"
                  required
                />
              )}
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.account}>
              <Select value={expenseForm.accountCode} onChange={(event) => setExpenseForm({ ...expenseForm, accountCode: event.target.value })}>
                {accounts.filter((item) => item.accountClass === 6).map((item) => (
                  <option key={item.code} value={item.code}>{item.code} — {accountLabel(item.code, item.label, lang)}</option>
                ))}
              </Select>
            </Field>
            <Field label={t.accounting.supplier}>
              <Input value={expenseForm.supplier} onChange={(event) => setExpenseForm({ ...expenseForm, supplier: event.target.value })} />
            </Field>
          </div>
          <Field label={t.accounting.label}>
            <Input value={expenseForm.label} onChange={(event) => setExpenseForm({ ...expenseForm, label: event.target.value })} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t.accounting.amountHt}>
              <Input type="number" min={0} step="0.01" value={expenseForm.amountHt} onChange={(event) => setExpenseForm({ ...expenseForm, amountHt: event.target.value })} className="tnum" required />
            </Field>
            <Field label={t.accounting.vatAmount}>
              <Input type="number" min={0} step="0.01" value={expenseForm.vatAmount} onChange={(event) => setExpenseForm({ ...expenseForm, vatAmount: event.target.value })} className="tnum" />
            </Field>
            <Field label={t.accounting.reference}>
              <Input value={expenseForm.reference} onChange={(event) => setExpenseForm({ ...expenseForm, reference: event.target.value })} />
            </Field>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex items-center gap-2 text-[0.86rem] text-ink-600">
              <input
                type="checkbox"
                checked={expenseForm.paid}
                onChange={(event) => setExpenseForm({ ...expenseForm, paid: event.target.checked })}
              />
              {t.accounting.paid}
            </label>
            {expenseForm.paid && (
              <Field label={t.accounting.paidFrom} className="w-[200px]">
                <Select
                  value={expenseForm.paidFrom}
                  onChange={(event) => setExpenseForm({ ...expenseForm, paidFrom: event.target.value })}
                >
                  <option value="BANQUE">{t.accounting.paidFromBank}</option>
                  <option value="CAISSE">{t.accounting.paidFromCash}</option>
                </Select>
              </Field>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setExpenseOpen(false);
                resetExpenseForm();
              }}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" loading={busy}>{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={assetOpen} title={assetEditingId ? t.accounting.editAsset : t.accounting.newAsset} onClose={() => setAssetOpen(false)} wide>
        <form onSubmit={saveAsset} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.accounting.assetCode}>
              <Input value={assetForm.code} onChange={(event) => setAssetForm({ ...assetForm, code: event.target.value })} placeholder="IMM-2026-001" disabled={Boolean(assetEditingId)} />
            </Field>
            <Field label={t.accounting.assetCategory}>
              <Select value={assetForm.category} onChange={(event) => setAssetForm({ ...assetForm, category: event.target.value })}>
                {ASSET_CATEGORIES.map((value) => (
                  <option key={value} value={value}>{t.accounting.assetCategories[value as "PRODUCTION"]}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label={t.accounting.assetLabel}>
            <Input value={assetForm.label} onChange={(event) => setAssetForm({ ...assetForm, label: event.target.value })} required />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.common.site}>
              <Select value={assetForm.siteId} onChange={(event) => setAssetForm({ ...assetForm, siteId: event.target.value })}>
                <option value="">{t.accounting.allSitesShort}</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>{siteLabel(site.code, site.name, lang)}</option>
                ))}
              </Select>
            </Field>
            <Field label={t.accounting.acquiredOn}>
              <Input type="date" value={assetForm.acquiredOn} onChange={(event) => setAssetForm({ ...assetForm, acquiredOn: event.target.value })} required />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t.accounting.cost}>
              <Input type="number" min={0} step="0.01" value={assetForm.cost} onChange={(event) => setAssetForm({ ...assetForm, cost: event.target.value })} className="tnum" required />
            </Field>
            <Field label={t.accounting.residualValue}>
              <Input type="number" min={0} step="0.01" value={assetForm.residualValue} onChange={(event) => setAssetForm({ ...assetForm, residualValue: event.target.value })} className="tnum" />
            </Field>
            <Field label={t.accounting.usefulLife}>
              <Input type="number" min={1} max={50} step="1" value={assetForm.usefulLifeYears} onChange={(event) => setAssetForm({ ...assetForm, usefulLifeYears: event.target.value })} className="tnum" />
            </Field>
          </div>
          <Field label={t.accounting.account}>
            <Select value={assetForm.accountCode} onChange={(event) => setAssetForm({ ...assetForm, accountCode: event.target.value })}>
              {accounts
                .filter((item) => item.accountClass === 2 && item.normalSide === "DEBIT")
                .map((item) => (
                  <option key={item.code} value={item.code}>{item.code} — {accountLabel(item.code, item.label, lang)}</option>
                ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAssetOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" loading={busy}>{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={entryOpen} title={t.accounting.newEntry} onClose={() => setEntryOpen(false)} wide>
        <form onSubmit={saveEntry} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t.common.date}>
              <Input type="date" value={entryForm.date} onChange={(event) => setEntryForm({ ...entryForm, date: event.target.value })} required />
            </Field>
            <Field label={t.accounting.kind}>
              <Select value={entryForm.journal} onChange={(event) => setEntryForm({ ...entryForm, journal: event.target.value })}>
                {([
                  { code: "OD", fr: "Opérations diverses", en: "Miscellaneous operations" },
                  { code: "VE", fr: "Ventes", en: "Sales" },
                  { code: "BQ", fr: "Banque", en: "Bank" },
                  { code: "CA", fr: "Caisse", en: "Cash" },
                  { code: "AC", fr: "Achats", en: "Purchases" },
                ]).map((item) => (
                  <option key={item.code} value={item.code}>{item.code} — {lang === "en" ? item.en : item.fr}</option>
                ))}
              </Select>
            </Field>
            <Field label={t.accounting.document}>
              <Input value={entryForm.document} onChange={(event) => setEntryForm({ ...entryForm, document: event.target.value })} placeholder="OD-202611-0001" />
            </Field>
          </div>
          <Field label={t.accounting.label}>
            <Input value={entryForm.label} onChange={(event) => setEntryForm({ ...entryForm, label: event.target.value })} required />
          </Field>

          <div className="space-y-2">
            {entryLines.map((line, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-[1.4fr_1fr_0.7fr_0.7fr]">
                <Select value={line.accountCode} onChange={(event) => setLine(index, { accountCode: event.target.value })}>
                  <option value="">{t.accounting.account}</option>
                  {accounts.map((item) => (
                    <option key={item.code} value={item.code}>{item.code} — {accountLabel(item.code, item.label, lang)}</option>
                  ))}
                </Select>
                <Input value={line.label} placeholder={t.accounting.lineLabel} onChange={(event) => setLine(index, { label: event.target.value })} />
                <Input type="number" min={0} step="0.01" placeholder={t.accounting.debit} value={line.debit} onChange={(event) => setLine(index, { debit: event.target.value, credit: "" })} className="tnum" />
                <Input type="number" min={0} step="0.01" placeholder={t.accounting.credit} value={line.credit} onChange={(event) => setLine(index, { credit: event.target.value, debit: "" })} className="tnum" />
              </div>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setEntryLines([...entryLines, { accountCode: "", label: "", debit: "", credit: "" }])}
            >
              {t.accounting.addLine}
            </Button>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setEntryOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" loading={busy}>{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function RentalEditor({
  row,
  lang,
  disabled,
  onSave,
}: {
  row: MeterRental;
  lang: "fr" | "en";
  disabled: boolean;
  onSave: (row: MeterRental, amount: number, rate: number, active: boolean) => Promise<void>;
}) {
  const { t } = useAppI18n();
  const [value, setValue] = useState(String(row.monthlyAmount));

  return (
    <div className="flex items-center justify-end gap-2">
      <Input
        type="number"
        min={0}
        step="0.01"
        value={value}
        disabled={disabled}
        onChange={(event) => setValue(event.target.value)}
        className="tnum w-[130px]"
        aria-label={money(row.monthlyAmount, lang)}
      />
      {!disabled && (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void onSave(row, Number(value), row.vatRate, row.active)}
        >
          {t.common.save}
        </Button>
      )}
    </div>
  );
}
