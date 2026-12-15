/** Client HTTP de l'API de gestion. Toutes les requêtes sont en même origine. */

const BASE = "/api";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function query(params: Record<string, string | number | boolean | null | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== "");
  if (entries.length === 0) return "";
  return "?" + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&");
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(BASE + path, { ...init, headers, credentials: "same-origin" });
  } catch {
    // Serveur arrêté ou injoignable (le proxy de développement renvoie parfois 500).
    throw new ApiError(0, "server.unreachable", "");
  }

  if (response.status === 401 && !path.startsWith("/auth/login")) {
    window.dispatchEvent(new Event("regideso:expired"));
  }

  if (!response.ok) {
    let code = "server.error";
    let message = "";
    try {
      const body = (await response.json()) as { code?: string; message?: string };
      code = body.code ?? code;
      message = body.message ?? "";
    } catch {
      // Réponse sans corps JSON : le service est injoignable (proxy/serveur arrêté),
      // et non une vraie erreur métier du serveur.
      if (response.status >= 500) code = "server.unreachable";
    }
    throw new ApiError(response.status, code, message);
  }

  const contentType = response.headers.get("content-type") || "";
  const contentLength = response.headers.get("content-length");
  if (response.status === 204 || contentLength === "0" || !contentType.includes("application/json")) {
    return undefined as T;
  }
  const text = await response.text();
  if (!text.trim()) return undefined as T;
  return JSON.parse(text) as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
const put = <T>(path: string, body: unknown) =>
  request<T>(path, { method: "PUT", body: JSON.stringify(body) });
const del = <T>(path: string) => request<T>(path, { method: "DELETE" });

// --- Types ---------------------------------------------------------------

export type SessionUser = {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  role:
    | "ADMIN"
    | "DIRECTEUR"
    | "CAISSIER"
    | "CHEF_AGENCE"
    | "CHEF_RECETTES"
    | "FINANCE"
    | "COORDINATEUR_FINANCE";
  siteId: string | null;
  siteCode: string | null;
  siteName: string | null;
  canBill: boolean;
  canCollect: boolean;
  canManage: boolean;
  mustChangePassword: boolean;
  totpEnabled: boolean;
  idleMinutes: number;
};

export type Site = {
  id: string;
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  active: boolean;
  subscribers: number;
};

export type Subscriber = {
  id: string;
  reference: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  quartier: string | null;
  commune: string | null;
  category: "MENAGE" | "COMMERCE" | "INSTITUTION" | "BORNE_FONTAINE";
  payerType: "PRIVE" | "PUBLIC" | "ONG";
  status: "ACTIF" | "SUSPENDU" | "RESILIE";
  siteId: string;
  siteCode: string;
  siteName: string;
  meterSerial: string | null;
  meterCaliber: string | null;
  initialIndex: number;
  lastIndex: number | null;
  lastPeriod: string | null;
  balance: number;
  credit: number;
  recoverySince: string | null;
  suspendedOn: string | null;
  suspensionReason: string | null;
  createdAt: string;
};

export type BorneWeeklyCollecte = {
  id: string;
  subscriberId: string;
  subscriberReference: string;
  subscriberName: string;
  periodYear: number;
  periodMonth: number;
  week: number;
  currentIndex: number;
  collectedOn: string;
  collectedBy: string | null;
};

export type BorneDailyCollecte = {
  id: string;
  subscriberId: string;
  subscriberReference: string;
  subscriberName: string;
  collectDate: string;
  previousIndex: number;
  currentIndex: number;
  volume: number;
  notes: string | null;
  collectedBy: string | null;
};

export type Reading = {
  id: string;
  subscriberId: string;
  subscriberReference: string;
  subscriberName: string;
  siteId: string;
  siteCode: string;
  periodYear: number;
  periodMonth: number;
  previousIndex: number;
  currentIndex: number;
  volume: number;
  readOn: string;
  readBy: string | null;
  source: "RELEVE" | "ESTIMATION" | "INITIAL";
  billed: boolean;
};

export type PendingReading = {
  subscriberId: string;
  reference: string;
  fullName: string;
  siteCode: string;
  category: string;
  lastIndex: number | null;
  lastPeriod: string | null;
};

export type InvoiceLine = {
  label: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

export type Invoice = {
  id: string;
  number: string;
  kind: "EAU" | "DIVERSE" | "PENALITE";
  subscriberId: string;
  subscriberReference: string;
  subscriberName: string;
  subscriberPhone: string | null;
  siteId: string;
  siteCode: string;
  siteName: string;
  periodYear: number;
  periodMonth: number;
  volume: number;
  amountWater: number;
  amountFixed: number;
  amountVat: number;
  total: number;
  paidAmount: number;
  balance: number;
  status: "IMPAYEE" | "PARTIELLE" | "PAYEE" | "ANNULEE";
  issuedOn: string;
  dueOn: string;
  lines: InvoiceLine[];
};

export type BillingResult = {
  issued: number;
  skipped: number;
  withoutReading: number;
  total: number;
  period: string;
  messages: string[];
};

export type Receipt = {
  paymentId: string;
  receiptNumber: string;
  invoiceNumber: string;
  subscriberName: string;
  subscriberReference: string;
  siteName: string;
  method: string;
  payerName: string | null;
  cashierName: string;
  paidAt: string;
  businessDate: string;
  amount: number;
  invoiceTotal: number;
  paidAmount: number;
  balance: number;
};

export type PaymentRow = {
  id: string;
  receiptNumber: string;
  invoiceNumber: string;
  subscriberName: string;
  subscriberReference: string;
  method: string;
  amount: number;
  paidAt: string;
  cashierName: string;
  cancelled: boolean;
};

export type CashSession = {
  id: string;
  siteId: string;
  siteCode: string;
  siteName: string;
  businessDate: string;
  expected: number;
  counted: number | null;
  variance: number | null;
  closed: boolean;
  closedBy: string | null;
  closedAt: string | null;
  note: string | null;
};

export type DailyReport = {
  businessDate: string;
  siteId: string | null;
  siteName: string | null;
  total: number;
  count: number;
  byMethod: { method: string; amount: number; count: number }[];
  payments: PaymentRow[];
  session: CashSession | null;
};

export type SiteStat = {
  siteId: string;
  code: string;
  name: string;
  subscribers: number;
  outstanding: number;
  collectedMonth: number;
};

export type Dashboard = {
  period: string;
  today: string;
  subscribers: number;
  activeSubscribers: number;
  unpaidInvoices: number;
  outstanding: number;
  collectedToday: number;
  collectedMonth: number;
  readingsMonth: number;
  pendingReadings: number;
  sites: SiteStat[];
  trend: { period: string; billed: number; collected: number }[];
};

export type PeriodReport = {
  year: number;
  month: number;
  billed: number;
  collected: number;
  outstanding: number;
  invoices: number;
  paidInvoices: number;
  sites: SiteStat[];
};

export type ArrearsRow = {
  subscriberId: string;
  reference: string;
  fullName: string;
  siteCode: string;
  phone: string | null;
  balance: number;
  unpaidInvoices: number;
  oldestDays: number;
};

export type Band = { fromM3: number; toM3: number | null; pricePerM3: number };

export type Tariff = {
  id: string;
  code: string;
  label: string;
  category: string;
  effectiveFrom: string;
  fixedFee: number;
  vatRate: number;
  currency: string;
  active: boolean;
  bands: Band[];
};

export type UserAccount = {
  id: string;
  username: string;
  fullName: string;
  email: string | null;
  role: string;
  siteId: string | null;
  siteCode: string | null;
  siteName: string | null;
  active: boolean;
  mustChangePassword: boolean;
  totpEnabled: boolean;
  locked: boolean;
  lockedUntil: string | null;
  lastLoginAt: string | null;
};

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export type ApprovalItem = {
  id: string;
  title: string;
  detail: string | null;
  createdBy: string;
  createdByName: string;
  createdByRole: string;
  status: ApprovalStatus;
  createdAt: string;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  canDecide: boolean;
};

export type CollabContact = {
  id: string;
  username: string;
  fullName: string;
  role: string;
  siteName: string | null;
};

export type CollabMessage = {
  id: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  body: string;
  sentAt: string;
  read: boolean;
  mine: boolean;
};

export type CollabNotification = {
  id: number;
  kind: string;
  text: string;
  createdAt: string;
  read: boolean;
};

export type CollabSummary = {
  pendingApprovals: number;
  unreadMessages: number;
  unreadNotifications: number;
};

/** Résultat de la recherche globale ; `tab` indique l'onglet à ouvrir. */
export type SearchHit = {
  kind: string;
  id: string;
  title: string;
  subtitle: string | null;
  status: string | null;
  amount: number | null;
  date: string | null;
  tab: string;
};

export type AuditRow = {
  id: number;
  at: string;
  actorName: string | null;
  action: string;
  entity: string | null;
  entityId: string | null;
  detail: string | null;
  ip: string | null;
};

export type AuditPage = {
  rows: AuditRow[];
  total: number;
};

export type LoginAttempt = {
  id: number;
  at: string;
  username: string;
  ip: string | null;
  success: boolean;
  reason: string | null;
};

export type MailEntry = {
  id: number;
  at: string;
  recipient: string;
  subject: string;
  status: string;
  error: string | null;
};

export type MailStatus = {
  configured: boolean;
  host: string;
  port: number;
  ssl: boolean;
  username: string | null;
  from: string;
  fromName: string;
  hasPassword: boolean;
  storedInApp: boolean;
  recent: MailEntry[];
};

export type MailSettingsInput = {
  host?: string;
  port?: number;
  ssl?: boolean;
  username?: string;
  password?: string;
  from?: string;
  fromName?: string;
};

export type Page<T> = { items: T[]; total: number };

export type SubscriberInput = {
  reference?: string | null;
  fullName: string;
  phone?: string | null;
  address?: string | null;
  quartier?: string | null;
  commune?: string | null;
  category?: string;
  payerType?: string;
  siteId?: string | null;
  meterSerial?: string | null;
  meterCaliber?: string | null;
  initialIndex?: number | null;
  status?: string;
  notes?: string | null;
};

export type ChargeItem = {
  id: string;
  code: string;
  label: string;
  kind: string;
  defaultAmount: number;
  vatRate: number;
  active: boolean;
};

export type MeterRental = {
  caliber: string;
  monthlyAmount: number;
  vatRate: number;
  active: boolean;
};

export type PenaltySettings = { rate: number; graceDays: number };

export type PenaltyResult = { applied: number; total: number; period: string };

export type AgingRow = {
  subscriberId: string;
  reference: string;
  fullName: string;
  siteCode: string;
  quartier: string | null;
  balance: number;
  unpaidInvoices: number;
  oldestDays: number;
  d0: number;
  d30: number;
  d60: number;
  d90: number;
  d180: number;
};

export type QuartierStat = { quartier: string; balance: number; subscribers: number };

export type AgingReport = {
  asOf: string;
  total: number;
  subscribers: number;
  rows: AgingRow[];
  byQuartier: QuartierStat[];
};

export type JournalEntry = {
  date: string;
  journal: string;
  document: string;
  account: string;
  accountLabel: string;
  label: string;
  debit: number;
  credit: number;
};

export type JournalReport = {
  from: string;
  to: string;
  totalDebit: number;
  totalCredit: number;
  entries: JournalEntry[];
};

export type CategoryStat = {
  category: string;
  volume: number;
  water: number;
  fixed: number;
  vat: number;
  total: number;
  invoices: number;
};

export type SiteAccountingStat = {
  siteId: string;
  code: string;
  name: string;
  invoiced: number;
  vat: number;
  collected: number;
};

export type AccountingSummary = {
  year: number;
  month: number;
  invoiced: number;
  taxable: number;
  vat: number;
  invoices: number;
  byCategory: CategoryStat[];
  bySite: SiteAccountingStat[];
};

export type AccountingPeriod = {
  year: number;
  month: number;
  closed: boolean;
  closedAt: string | null;
  closedBy: string | null;
  note: string | null;
};

export type Deposit = {
  id: string;
  siteId: string;
  siteCode: string;
  businessDate: string;
  amount: number;
  reference: string | null;
  bank: string | null;
  depositedBy: string;
  depositedAt: string;
};

export type AccountPaymentResult = {
  receipts: Receipt[];
  allocated: number;
  credit: number;
};

export type ExpenseCategoryStat = { category: string; amount: number };

/** Poste de trésorerie : ESPECES (nettes des versements), BANQUE, MOBILE_MONEY, DEPOSITS. */
export type CashBucket = {
  key: "ESPECES" | "BANQUE" | "MOBILE_MONEY" | "DEPOSITS";
  amount: number;
};

export type AccountingOverview = {
  year: number;
  month: number;
  revenue: number;
  expenses: number;
  result: number;
  receivables: number;
  cash: number;
  vatDue: number;
  volume: number;
  costPerM3: number;
  collectionRate: number;
  budgetExpenses: number;
  budgetActual: number;
  activeSubscribers: number;
  expensesByCategory: ExpenseCategoryStat[];
  trend: Dashboard["trend"];
  cashBuckets: CashBucket[];
};

export type TrialBalanceRow = {
  account: string;
  label: string;
  accountClass: number;
  debit: number;
  credit: number;
  balance: number;
};

export type TrialBalanceReport = {
  from: string;
  to: string;
  totalDebit: number;
  totalCredit: number;
  rows: TrialBalanceRow[];
};

export type StatementLine = { account: string; label: string; amount: number };

export type FinancialStatements = {
  year: number;
  month: number;
  revenue: number;
  expenses: number;
  result: number;
  revenueLines: StatementLine[];
  expenseLines: StatementLine[];
  totalAssets: number;
  totalLiabilities: number;
  assetLines: StatementLine[];
  liabilityLines: StatementLine[];
};

export type VatReport = {
  year: number;
  month: number;
  base: number;
  collected: number;
  deductible: number;
  due: number;
  invoices: number;
};

export type ExpenseView = {
  id: string;
  businessDate: string;
  accountCode: string;
  accountLabel: string;
  supplier: string | null;
  label: string;
  category: string;
  amountHt: number;
  vatAmount: number;
  total: number;
  reference: string | null;
  paid: boolean;
  paidFrom: string;
};

export type ExpenseInput = {
  businessDate?: string;
  accountCode: string;
  supplier?: string | null;
  label: string;
  category: string;
  amountHt: number;
  vatAmount: number;
  reference?: string | null;
  paid?: boolean;
  paidFrom?: string;
};

export type SupplierView = {
  id: string;
  code: string;
  name: string;
  taxId: string | null;
  phone: string | null;
  address: string | null;
  category: string;
  active: boolean;
  payable: number;
  openInvoices: number;
};

export type SupplierInput = {
  code: string;
  name: string;
  taxId?: string | null;
  phone?: string | null;
  address?: string | null;
  category: string;
  active?: boolean;
};

export type SupplierInvoiceView = {
  id: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  number: string;
  invoiceDate: string;
  dueDate: string;
  accountCode: string;
  accountLabel: string;
  label: string;
  amountHt: number;
  vatAmount: number;
  total: number;
  paidAmount: number;
  balance: number;
  status: string;
  overdueDays: number;
  reference: string | null;
};

export type SupplierInvoiceInput = {
  supplierId: string;
  number: string;
  invoiceDate: string;
  dueDate: string;
  accountCode: string;
  label: string;
  amountHt: number;
  vatAmount: number;
  reference?: string | null;
};

export type SupplierAgingRow = {
  supplierId: string;
  code: string;
  name: string;
  balance: number;
  openInvoices: number;
  oldestDays: number;
  d0: number;
  d30: number;
  d60: number;
  d90: number;
  d180: number;
};

export type SupplierAgingReport = {
  asOf: string;
  total: number;
  overdue: number;
  rows: SupplierAgingRow[];
};

export type CompanyIdentity = {
  legalName: string;
  shortName: string;
  rccm: string | null;
  idNat: string | null;
  taxCenter: string;
  address: string;
  phone: string;
  email: string;
  province: string;
};

export type ClosingCheck = {
  key: string;
  ok: boolean;
  blocking: boolean;
  count: number;
  amount: number;
};

export type ClosingReport = {
  year: number;
  month: number;
  closed: boolean;
  ready: boolean;
  checks: ClosingCheck[];
};

export type AssetView = {
  id: string;
  code: string;
  label: string;
  category: string;
  siteId: string | null;
  siteCode: string | null;
  acquiredOn: string;
  cost: number;
  residualValue: number;
  usefulLifeYears: number;
  accountCode: string;
  annualDepreciation: number;
  accumulatedDepreciation: number;
  netValue: number;
  active: boolean;
};

export type AssetInput = {
  code?: string | null;
  label: string;
  category: string;
  siteId?: string | null;
  acquiredOn: string;
  cost: number;
  residualValue: number;
  usefulLifeYears: number;
  accountCode: string;
};

export type BudgetRow = {
  year: number;
  accountCode: string;
  label: string;
  annualAmount: number;
  actual: number;
  variance: number;
};

export type ManualEntryLine = {
  accountCode: string;
  label: string | null;
  debit: number;
  credit: number;
};

export type ManualEntryView = {
  id: string;
  businessDate: string;
  journal: string;
  document: string;
  label: string;
  createdBy: string | null;
  createdAt: string;
  total: number;
  lines: ManualEntryLine[];
};

export type ManualEntryInput = {
  businessDate: string;
  journal: string;
  document?: string | null;
  label: string;
  lines: ManualEntryLine[];
};

export type AccountView = {
  code: string;
  label: string;
  accountClass: number;
  nature: string;
  normalSide: string;
};

// --- API -----------------------------------------------------------------

export const api = {
  auth: {
    login: (username: string, password: string, totp?: string) =>
      post<SessionUser>("/auth/login", { username, password, totp: totp ?? null }),
    me: () => request<SessionUser>("/auth/me"),
    logout: () => post<void>("/auth/logout"),
    changePassword: (currentPassword: string, newPassword: string) =>
      post<SessionUser>("/auth/change-password", { currentPassword, newPassword }),
    forgot: (login: string, app?: string) =>
      post<void>("/auth/password/forgot", { login, app: app ?? null }),
    reset: (token: string, newPassword: string) =>
      post<void>("/auth/password/reset", { token, newPassword }),
    resetWithCode: (login: string, code: string, newPassword: string) =>
      post<void>("/auth/password/reset", { login, code, newPassword }),
    googleAvailable: () =>
      request<{ enabled: boolean; publicUrl?: string }>("/auth/google/available"),
    googleFinish: (code: string) => post<void>("/auth/google/finish", { code }),
    totpSetup: () => post<{ secret: string; otpauthUri: string }>("/auth/2fa/setup"),
    totpEnable: (code: string) => post<SessionUser>("/auth/2fa/enable", { code }),
    totpDisable: (password: string) => post<SessionUser>("/auth/2fa/disable", { password }),
  },

  sites: () => request<Site[]>("/sites"),

  dashboard: () => request<Dashboard>("/dashboard"),

  subscribers: {
    search: (params: { q?: string; siteId?: string; status?: string; page?: number; size?: number }) =>
      request<Page<Subscriber>>("/subscribers" + query(params)),
    lookup: (reference: string) => request<Subscriber>("/subscribers/lookup" + query({ reference })),
    detail: (id: string) =>
      request<{ subscriber: Subscriber; readings: Reading[]; invoices: Invoice[] }>(`/subscribers/${id}`),
    create: (body: SubscriberInput) => post<Subscriber>("/subscribers", body),
    update: (id: string, body: SubscriberInput) => put<Subscriber>(`/subscribers/${id}`, body),
    suspend: (id: string, body: { reason?: string | null; fee?: number | null }) =>
      post<Subscriber>(`/subscribers/${id}/suspend`, body),
    restore: (id: string, body: { reason?: string | null; fee?: number | null }) =>
      post<Subscriber>(`/subscribers/${id}/restore`, body),
  },

  readings: {
    list: (params: { siteId?: string; year?: number; month?: number; q?: string }) =>
      request<Reading[]>("/readings" + query(params)),
    pending: (params: { siteId?: string; year?: number; month?: number }) =>
      request<PendingReading[]>("/readings/pending" + query(params)),
    create: (body: {
      subscriberId: string;
      currentIndex: number;
      readOn?: string | null;
      periodYear?: number;
      periodMonth?: number;
      source?: string;
    }) => post<Reading>("/readings", body),
  },

  bornes: {
    collecte: {
      list: (params: { siteId?: string; year?: number; month?: number; subscriberId?: string }) =>
        request<BorneWeeklyCollecte[]>("/bornes/collecte" + query(params)),
      daily: (params: { siteId?: string; date?: string; subscriberId?: string }) =>
        request<BorneDailyCollecte[]>("/bornes/collecte/daily" + query(params)),
      saveDaily: (body: { subscriberId: string; collectDate?: string | null; currentIndex: number; previousIndex?: number | null }) =>
        post<BorneDailyCollecte>("/bornes/collecte/daily", body),
      save: (body: {
        subscriberId: string;
        periodYear: number;
        periodMonth: number;
        week: number;
        currentIndex: number;
        collectedOn?: string | null;
      }) => post<BorneWeeklyCollecte>("/bornes/collecte", body),
    },
  },

  invoices: {
    list: (params: {
      q?: string;
      siteId?: string;
      status?: string;
      year?: number;
      month?: number;
      page?: number;
      size?: number;
    }) => request<Page<Invoice>>("/invoices" + query(params)),
    get: (id: string) => request<Invoice>(`/invoices/${id}`),
    generate: (year: number, month: number, siteId?: string | null) =>
      post<BillingResult>("/invoices/generate", { year, month, siteId: siteId ?? null }),
    cancel: (id: string) => post<Invoice>(`/invoices/${id}/cancel`),
    misc: (body: {
      subscriberId: string;
      lines: { itemId: string; quantity: number }[];
      note?: string | null;
    }) => post<Invoice>("/invoices/misc", body),
  },

  payments: {
    pay: (body: {
      invoiceId: string;
      amount: number;
      method: string;
      payerName?: string | null;
      idempotencyKey: string;
    }) => post<Receipt>("/payments", body),
    receipt: (id: string) => request<Receipt>(`/payments/${id}`),
    byInvoice: (invoiceId: string) => request<PaymentRow[]>("/payments" + query({ invoiceId })),
    payAccount: (body: {
      subscriberId: string;
      amount: number;
      method: string;
      payerName?: string | null;
      idempotencyKey: string;
    }) => post<AccountPaymentResult>("/payments/account", body),
  },

  accounting: {
    aging: (params: { siteId?: string; asOf?: string }) =>
      request<AgingReport>("/accounting/aging" + query(params)),
    journal: (params: { from?: string; to?: string; siteId?: string }) =>
      request<JournalReport>("/accounting/journal" + query(params)),
    summary: (params: { year?: number; month?: number; siteId?: string }) =>
      request<AccountingSummary>("/accounting/summary" + query(params)),
    periods: () => request<AccountingPeriod[]>("/accounting/periods"),
    closePeriod: (body: { year: number; month: number; note?: string | null }) =>
      post<AccountingPeriod[]>("/accounting/periods/close", body),
    deposits: (params: { siteId?: string; limit?: number }) =>
      request<Deposit[]>("/accounting/deposits" + query(params)),
    deposit: (body: {
      siteId: string;
      businessDate?: string;
      amount: number;
      reference?: string | null;
      bank?: string | null;
    }) => post<Deposit[]>("/accounting/deposits", body),
    charges: () => request<ChargeItem[]>("/accounting/charges"),
    createCharge: (body: {
      code: string;
      label: string;
      kind: string;
      defaultAmount: number;
      vatRate: number;
    }) => post<ChargeItem[]>("/accounting/charges", body),
    updateCharge: (
      id: string,
      body: {
        code: string;
        label: string;
        kind: string;
        defaultAmount: number;
        vatRate: number;
      },
    ) => put<ChargeItem[]>(`/accounting/charges/${id}`, body),
    setChargeActive: (id: string, active: boolean) =>
      post<ChargeItem[]>(`/accounting/charges/${id}/${active ? "activate" : "deactivate"}`, {}),
    deleteCharge: (id: string) => del<ChargeItem[]>(`/accounting/charges/${id}`),
    rentals: () => request<MeterRental[]>("/accounting/rentals"),
    saveRental: (caliber: string, body: { monthlyAmount: number; vatRate: number; active: boolean }) =>
      put<MeterRental[]>(`/accounting/rentals/${encodeURIComponent(caliber)}`, body),
    penaltySettings: () => request<PenaltySettings>("/accounting/penalties/settings"),
    savePenaltySettings: (body: PenaltySettings) =>
      put<PenaltySettings>("/accounting/penalties/settings", body),
    runPenalties: (params: { year?: number; month?: number; siteId?: string }) =>
      post<PenaltyResult>("/accounting/penalties/run" + query(params)),
    overview: (params: { year?: number; month?: number; siteId?: string }) =>
      request<AccountingOverview>("/accounting/overview" + query(params)),
    trialBalance: (params: { from?: string; to?: string; siteId?: string }) =>
      request<TrialBalanceReport>("/accounting/trial-balance" + query(params)),
    statements: (params: { year?: number; month?: number; siteId?: string }) =>
      request<FinancialStatements>("/accounting/statements" + query(params)),
    vat: (params: { year?: number; month?: number; siteId?: string }) =>
      request<VatReport>("/accounting/vat" + query(params)),
    accounts: () => request<AccountView[]>("/accounting/accounts"),
    expenses: (params: { from?: string; to?: string; category?: string }) =>
      request<ExpenseView[]>("/accounting/expenses" + query(params)),
    createExpense: (body: ExpenseInput) => post<ExpenseView[]>("/accounting/expenses", body),
    updateExpense: (id: string, body: ExpenseInput) =>
      put<ExpenseView[]>(`/accounting/expenses/${id}`, body),
    deleteExpense: (id: string) => del<ExpenseView[]>(`/accounting/expenses/${id}`),
    company: () => request<CompanyIdentity>("/accounting/company"),
    closingCheck: (params: { year?: number; month?: number }) =>
      request<ClosingReport>("/accounting/closing-check" + query(params)),
    suppliers: () => request<SupplierView[]>("/accounting/suppliers"),
    saveSupplier: (body: SupplierInput) => post<SupplierView[]>("/accounting/suppliers", body),
    updateSupplier: (id: string, body: SupplierInput) =>
      put<SupplierView[]>(`/accounting/suppliers/${id}`, body),
    activateSupplier: (id: string) =>
      post<SupplierView[]>(`/accounting/suppliers/${id}/activate`, {}),
    deactivateSupplier: (id: string) => del<SupplierView[]>(`/accounting/suppliers/${id}`),
    supplierInvoices: (params: { from?: string; to?: string; supplierId?: string }) =>
      request<SupplierInvoiceView[]>("/accounting/supplier-invoices" + query(params)),
    createSupplierInvoice: (body: SupplierInvoiceInput) =>
      post<SupplierInvoiceView[]>("/accounting/supplier-invoices", body),
    updateSupplierInvoice: (id: string, body: SupplierInvoiceInput) =>
      put<SupplierInvoiceView[]>(`/accounting/supplier-invoices/${id}`, body),
    deleteSupplierInvoice: (id: string) =>
      del<SupplierInvoiceView[]>(`/accounting/supplier-invoices/${id}`),
    paySupplierInvoice: (
      id: string,
      body: { businessDate?: string; amount: number; method: string; reference?: string | null },
    ) => post<SupplierInvoiceView[]>(`/accounting/supplier-invoices/${id}/payments`, body),
    supplierAging: (params: { asOf?: string }) =>
      request<SupplierAgingReport>("/accounting/supplier-aging" + query(params)),
    assets: () => request<AssetView[]>("/accounting/assets"),
    createAsset: (body: AssetInput) => post<AssetView[]>("/accounting/assets", body),
    updateAsset: (id: string, body: AssetInput) => put<AssetView[]>(`/accounting/assets/${id}`, body),
    activateAsset: (id: string) => post<AssetView[]>(`/accounting/assets/${id}/activate`, {}),
    deactivateAsset: (id: string) => del<AssetView[]>(`/accounting/assets/${id}`),
    budget: (year: number) => request<BudgetRow[]>("/accounting/budget" + query({ year })),
    saveBudget: (body: { year: number; lines: { accountCode: string; annualAmount: number }[] }) =>
      put<BudgetRow[]>("/accounting/budget", body),
    entries: (params: { from?: string; to?: string }) =>
      request<ManualEntryView[]>("/accounting/entries" + query(params)),
    createEntry: (body: ManualEntryInput) => post<ManualEntryView[]>("/accounting/entries", body),
    deleteEntry: (id: string) => del<ManualEntryView[]>(`/accounting/entries/${id}`),
  },

  reports: {
    period: (year: number, month: number) =>
      request<PeriodReport>("/reports/period" + query({ year, month })),
    arrears: (limit = 25) => request<ArrearsRow[]>("/reports/arrears" + query({ limit })),
    daily: (date: string, siteId?: string) =>
      request<DailyReport>("/reports/daily" + query({ date, siteId })),
    sessions: () => request<CashSession[]>("/cash/sessions"),
    closeCash: (date: string, siteId: string | null, countedAmount: number, note?: string) =>
      post<CashSession>("/cash/close" + query({ date, siteId }), { countedAmount, note }),
  },

  collab: {
    summary: () => request<CollabSummary>("/collab/summary"),
    approvals: () => request<ApprovalItem[]>("/collab/approvals"),
    requestApproval: (body: { title: string; detail?: string | null }) =>
      post<ApprovalItem>("/collab/approvals", body),
    decideApproval: (id: string, body: { approved: boolean; note?: string | null }) =>
      post<ApprovalItem>(`/collab/approvals/${id}/decide`, body),
    contacts: () => request<CollabContact[]>("/collab/contacts"),
    conversations: () => request<CollabMessage[]>("/collab/conversations"),
    thread: (withId: string) => request<CollabMessage[]>("/collab/messages" + query({ with: withId })),
    sendMessage: (body: { toUserId: string; body: string }) =>
      post<CollabMessage>("/collab/messages", body),
    notifications: () => request<CollabNotification[]>("/collab/notifications"),
    markNotificationsRead: () => post<void>("/collab/notifications/read", {}),
  },

  search: {
    query: (q: string, limit = 5) => request<SearchHit[]>("/search" + query({ q, limit })),
  },

  admin: {
    users: () => request<UserAccount[]>("/admin/users"),
    createUser: (body: {
      username: string;
      fullName: string;
      email?: string | null;
      role: string;
      siteId?: string | null;
      password?: string | null;
      active?: boolean;
    }) => post<UserAccount>("/admin/users", body),
    updateUser: (id: string, body: Record<string, unknown>) =>
      put<UserAccount>(`/admin/users/${id}`, body),
    deactivateUser: (id: string) => del<void>(`/admin/users/${id}`),
    unlockUser: (id: string) => post<UserAccount>(`/admin/users/${id}/unlock`),
    resetUserPassword: (id: string) => post<UserAccount>(`/admin/users/${id}/password-reset`),
    resetUserTotp: (id: string) => post<UserAccount>(`/admin/users/${id}/2fa-reset`),

    sites: () => request<Site[]>("/sites"),
    createSite: (body: { code: string; name: string; address?: string; phone?: string }) =>
      post<Site>("/admin/sites", body),
    updateSite: (id: string, body: Record<string, unknown>) => put<Site>(`/admin/sites/${id}`, body),

    tariffs: () => request<Tariff[]>("/admin/tariffs"),
    createTariff: (body: {
      code: string;
      label: string;
      category: string;
      effectiveFrom: string;
      fixedFee: number;
      vatRate: number;
      bands: Band[];
    }) => post<Tariff>("/admin/tariffs", body),
    deactivateTariff: (id: string) => del<void>(`/admin/tariffs/${id}`),

    audit: (params: {
      page?: number;
      size?: number;
      action?: string;
      actor?: string;
      q?: string;
      from?: string;
      to?: string;
    }) => request<AuditPage>("/admin/audit" + query(params)),
    auditActions: () => request<string[]>("/admin/audit/actions"),
    logins: (page = 0, size = 50) =>
      request<LoginAttempt[]>("/admin/security/logins" + query({ page, size })),
    mail: () => request<MailStatus>("/admin/mail"),
    saveMailSettings: (body: MailSettingsInput) => put<MailStatus>("/admin/mail/settings", body),
    testMail: (login: string) => post<void>("/admin/mail/test", { login }),
  },
};
