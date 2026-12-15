# Presenting the REGIDESO Accounting System

> 🇫🇷 Version française : [README.fr.md](./README.fr.md)

A walk-through guide for demonstrating the accounting application to stakeholders, auditors,
or new users. Read it top to bottom, in the same order the screen is laid out: **header first,
then the left navigation rail from top to bottom, then the administration and collaboration
areas.** Each section states what the screen shows, why it is needed, and how to explain it.

This document is written for **non-developers**. Where a technical word is unavoidable it is
explained in plain language the first time it appears. If you are a developer, the
implementation details live in `docs/SEPARATION.md` and `docs/RESTAURATION.md`.

---

## 1. System in one sentence

REGIDESO Accounting is the **back office of the water utility**: it turns the bills and cash
collected at the counter into a proper SYSCOHADA general ledger, with VAT, supplier payables,
fixed assets, budgets, period closing, audit trail, and internal messaging. It shares one
database with the billing (water) application but runs as its own process, port, and session.

**Why it is needed:** billing tells you *who owes what*; accounting tells you *what the
business earned, spent, owns and owes*, in a form a bank, a tax authority or an auditor can
read. Without it, collections are recorded but never reconciled to the books.

---

## 2. Before you present

- Start PostgreSQL, then the accounting API (`accounting` profile, port 8081) and the
  accounting UI (port 5174). See `docs/SEPARATION.md` steps 3 and 5.
- Sign in with an account that has the `ADMIN` role so every tab is visible.
  (Non-admin roles see the same tabs except *Administration*.)
- Pick one site (e.g. Goma) and one period (current month) and keep them constant
  throughout the demo — consistency makes the numbers make sense.
- Mention the currency up front: amounts are in **FC (francs congolais)**, per the
  SYSCOHADA standard shown in the header (`SYSCOHADA · FC`).

---

## 3. Top bar (header)

From left to right:

| Element | What it does | Why it matters / how to explain |
| --- | --- | --- |
| **Brand mark + "REGIDESO / Comptabilité"** | Identifies the application and the accounting space. | Reassure the audience that this is the accounting workspace, distinct from the billing water app. |
| **Global search** | Searches across invoices, receipts, suppliers, charges, expenses and opens the matching record or jumps to the right tab. | Saves time in a demo: instead of clicking through tabs, type a supplier name or invoice number. |
| **Language toggle (FR / EN)** | Switches the whole interface. | Shows the system is bilingual for staff and auditors. |
| **Dark / light mode** | Theme switch, remembered per browser. | Cosmetic, but shows attention to usability for long working sessions. |
| **Notifications bell** | Surfaces pending items (approvals, messages). | Points to the collaboration workflow; click to jump to the item. |
| **Messages icon** | Opens the messaging tab. | Internal communication lives inside the app, not in email. |
| **Account menu (avatar)** | Shows signed-in user, role, site; logout. | Demonstrates role-based access and session security (idle timeout warning). |

**Talking point:** every action is scoped to the signed-in user's role and site; the
session expires after inactivity with a "keep working" prompt.

---

## 4. Left navigation rail (top → bottom)

The rail groups tabs into five sections. Walk them in this order.

### 4.1 Pilotage (Steering)

**Situation (Overview)** — the dashboard.
- *What:* KPIs for the selected period/site: billed vs collected, collection rate,
  expenses, net result, plus trend and expense-by-category charts, and attention items
  (overdue receivables, budget overruns, closing blockers).
- *Why:* a manager needs a one-screen answer to "how is this month going?".
- *How to present:* pick the current month, point at collection rate and the attention
  list; explain that red items are actionable (click to open the underlying tab).

**Recouvrement (Collection)** — receivables aging.
- *What:* aged receivables (0 / 30 / 60 / 90 / 180+ days), penalty settings, and
  running late-payment penalties.
- *Why:* cash is the lifeblood of a utility; this is where you chase overdue bills
  and apply contractual penalties.
- *How to present:* show the buckets, then the penalty run button (confirm dialog)
  and how it posts the penalties to the books.

### 4.2 Comptabilité générale (General ledger)

**Journaux (Journals)** — the journal.
- *What:* all accounting entries for a date range (billed, collected, expenses,
  manual entries), with document reference, account, label, debit/credit; export CSV;
  paginated.
- *Why:* the journal is the legal source of truth; every number elsewhere traces
  back to a line here.
- *How to present:* filter a week, open a manual entry, show balanced debit/credit.

**Balance (Trial balance)** — trial balance.
- *What:* debit/credit totals and balance per account for a period.
- *Why:* verifies the books balance (debits = credits) and shows each account's
  position.
- *How to present:* point at the totals row; if they match, the books are arithmetically
  sound.

**États financiers (Financial statements)** — statements.
- *What:* income statement and balance sheet generated from the ledger for a period.
- *Why:* the formal output for management, banks and auditors.
- *How to present:* show revenue, expenses, net result; note it is derived, not
  re-typed.

**TVA (VAT)** — VAT report.
- *What:* collected vs deductible VAT and net VAT payable/recoverable.
- *Why:* tax compliance; the figure feeds the VAT declaration.
- *How to present:* show the two columns and the net amount due.

### 4.3 Charges & tiers (Payables & assets)

**Dépenses (Expenses)** — expense register.
- *What:* recorded expenses with category, supplier, amount HT, VAT, paid/unpaid,
  paid from bank/cash; create/edit/delete (admin-gated categories).
- *Why:* captures operating costs so they hit the right expense account and VAT.
- *How to present:* create one expense, show it flows to the journal and the
  expense-by-category chart.

**Fournisseurs (Suppliers)** — supplier register and payables.
- *What:* supplier master data (create/edit/activate/deactivate), supplier invoices
  with due dates, and payments that post the cash outflow.
- *Why:* tracks what the utility owes its vendors and when; aging by supplier.
- *How to present:* add a supplier, record an invoice, pay it partially, show the
  remaining balance and the supplier aging report (CSV export).

**Immobilisations (Fixed assets)** — fixed assets.
- *What:* asset register with cost, residual value, useful life, depreciation
  account; activate/deactivate (write-off).
- *Why:* capitalised investments and their depreciation are a major part of the
  balance sheet; avoids expensing a pump or meter in one go.
- *How to present:* add an asset, show the depreciation parameters.

### 4.4 Budget & clôture (Budget & closing)

**Budget** — annual budget.
- *What:* annual amounts per account, editable; comparison to actuals.
- *Why:* planning and control; overruns surface on the overview.
- *How to present:* edit one line, save, then show the overview attention item.

**Clôture (Closing)** — period closing.
- *What:* list of accounting periods (open/closed), bank deposits recorded, and a
  closing checklist for the selected month.
- *Why:* formalises month-end: once closed, a period is locked; deposits tie cash
  to the bank.
- *How to present:* show the checklist passing, close a period, show it becomes
  locked.

**Prestations (Services/charges)** — service catalogue.
- *What:* catalogue of chargeable services (code, label, kind, default amount, VAT
  rate) used to bill water-adjacent services; activate/deactivate/delete (admin).
- *Why:* standardises pricing and revenue recognition for non-water services.
- *How to present:* show a charge, its VAT, and how deactivation keeps history.

### 4.5 Collaboration

**Approbations (Approvals)** — approval workflow.
- *What:* pending approvals for items created/deactivated by non-admin users.
- *Why:* keeps master data clean: only coordo/admin approve new suppliers, charges,
  categories, sites.
- *How to present:* submit an item as a non-admin, switch to admin, approve it.

**Messages** — internal messaging.
- *What:* conversations between staff; messages poll every few seconds so both
  sender and recipient see them without refreshing.
- *Why:* keeps operational discussion attached to the system of record.
- *How to present:* send a message from one account, show it appearing on the
  other side.

### 4.6 Administration (admin only)

**Utilisateurs (Users)** — user management.
- *What:* accounts, roles, sites, password reset; suppliers register access.
- *Why:* centralised access control; who can do what is defined here.

**Audit** — audit trail.
- *What:* log of sensitive actions (who, when, what) for compliance.
- *Why:* accountability and traceability for auditors and regulators.

---

## 5. Suggested presentation order (10–15 minutes)

1. Login → role/site shown → idle session note (1 min).
2. Header: search, language, theme, account (1 min).
3. **Situation** dashboard — the "so what" (2 min).
4. **Recouvrement** — chasing cash (2 min).
5. **Journaux → Balance → États financiers → TVA** — the books (3 min).
6. **Dépenses → Fournisseurs** — payables (2 min).
7. **Budget → Clôture** — control and month-end (2 min).
8. **Messages** — collaboration (1 min).
9. **Administration → Audit** — governance (1 min).

Close by summarising: one database, two apps, role-based access, bilingual, SYSCOHADA in FC.

---

## 6. Common questions and answers

- **"Is this separate from the water billing app?"** Yes: own port (8081), own session
  cookie, own UI (5174), but one shared PostgreSQL database so accounting can read
  the invoices and receipts billing produces.
- **"Can a cashier use it?"** No — only accounting roles and the administrator;
  others see a "no access" screen.
- **"Where do the numbers come from?"** From the ledger entries, which are generated
  by billing events and by manual postings; nothing is re-typed into the statements.
- **"What currency?"** FC (francs congolais), SYSCOHADA standard.
- **"Who approves new master data?"** Only the administrator (and coordination for
  some items); non-admins can propose, admin approves.
- **"Is there an audit trail?"** Yes, on the Audit tab, plus confirmation dialogs
  before destructive actions.

---

## 7. Do not forget to mention

- Data is filtered by **site** (Goma, etc.) and **period** via the toolbar filters.
- Lists are **paginated** (journal 100, trial balance 50, expenses 50) for performance.
- Exports are **CSV** (UTF-8 with BOM) for Excel.
- **Depreciation, budgets, VAT rates** are configurable per account/asset.
- Everything is **bilingual (FR/EN)** and supports **dark mode**.

---

## 8. How to use it well (for non-developers)

This section is a plain-language playbook. It assumes you are a clerk, accountant,
site manager, or director — not a programmer. Follow it step by step the first time;
after that it becomes routine.

### 8.1 The golden rules

1. **One source of truth.** Every figure in the system comes from the ledger. If a
   number looks wrong, do not edit the statement — find the ledger entry that produced
   it and correct the entry. Reports are *views*, not spreadsheets.
2. **Never retype a total.** If you copy a figure from the screen into Word or Excel,
   copy it from the export (CSV/Word button), not by hand. Hand-typed numbers drift.
3. **Close the month only when it is right.** Once a period is closed it is locked.
   Re-opening it requires an admin and leaves an audit entry. Treat closing as
   signing your name on the month.
4. **One site, one period at a time.** The toolbar filters (site + month) drive
   every tab. Check them before you read or enter anything; a wrong filter is the
   most common cause of "my numbers don't match".
5. **Confirm before destructive actions.** Delete, deactivate, close period and
   penalty run all show a confirmation dialog. Read it. If you are unsure, cancel
   and ask.

### 8.2 A normal day, step by step

**Morning — check the dashboard (Situation).**
- Open the app, sign in. The dashboard loads for your default site and the current
  month.
- Read the KPIs: billed, collected, collection rate, expenses, net result.
- Read the *attention* list (red items). These are your to-do list for the day:
  overdue receivables, budget overruns, closing blockers.
- Click any red item — it opens the tab where you can act on it.

**During the day — record what happens.**
- A supplier delivers goods → *Fournisseurs*: record the supplier invoice (amount HT,
  VAT, due date). The system creates the payable and the journal entry.
- You pay a supplier → *Fournisseurs*: record the payment (bank or cash). The
  payable decreases; cash/bank decreases.
- An operating expense occurs (fuel, repair, rent) → *Dépenses*: create the expense
  with category, supplier, amount, VAT, paid/unpaid. It posts to the right expense
  account and to VAT.
- A non-water service is charged (connection fee, meter replacement) → *Prestations*:
  use the catalogue entry so pricing and VAT stay standard.
- A fixed asset is bought (pump, meter, vehicle) → *Immobilisations*: register it
  with cost, residual value, useful life. Depreciation is tracked, not expensed
  in one go.
- Someone owes money and is late → *Recouvrement*: review the aging buckets; run
  penalties when the contract allows. The run posts penalties to the books.

**End of day — reconcile.**
- *Journaux*: filter today's date range. Check that every cash movement you made
  appears, balanced (debits = credits).
- *Balance*: confirm the totals row balances. If it does not, find the unbalanced
  entry before you leave.

**End of month — close.**
- *Budget*: compare actuals to budget; explain any overrun to your manager.
- *Clôture*: open the closing checklist for the month. Work through each item:
  bank deposits recorded, all periods' entries posted, VAT computed, statements
  reviewed.
- When the checklist is green, close the period. It becomes locked.
- Export the statements (*États financiers*) and the VAT report (*TVA*) for the
  month, save them to the archive folder, and send them to management.

### 8.3 How to enter a manual journal entry (the one place you type numbers)

Most entries are generated automatically (billing, payments, expenses). When you must
post manually (correction, adjustment, accrual):

1. Open *Journaux* → "new entry".
2. Pick the journal type (OD = opérations diverses, etc.) and the date.
3. Add lines: for each line choose an account, write a clear label, enter either a
   debit or a credit amount (never both on the same line).
4. Watch the balance indicator. The system refuses to save if debits ≠ credits.
5. Add the document reference (invoice number, receipt number) so it can be traced.
6. Save. The entry appears in the list immediately; refresh is automatic.

**Tip:** write labels that a stranger could understand a year later ("Correction
encaissement double — reçu R-2026-0142"). Vague labels ("corr.") are the enemy of
audits.

### 8.4 How to handle a supplier from start to finish

1. *Fournisseurs* → "Nouveau fournisseur": name, contact, tax number, bank details,
   site. (Admin approves if you are not admin.)
2. Record the supplier invoice: supplier, invoice number, date, due date, amount HT,
   VAT rate, account.
3. The system shows the payable and its due date; the *aging* report groups it.
4. When you pay: record a payment against that invoice, choose bank or cash, enter
   amount. Partial payments are allowed; the remaining balance stays open.
5. Export the supplier aging (CSV) for the month-end review.

### 8.5 How to run a message conversation

1. Click the Messages icon (or open the *Messages* tab).
2. Pick a contact from the list (or search).
3. Type and send. The conversation refreshes every few seconds, so the other person
   sees your message without refreshing and you see their reply.
4. Unread counts appear on the contact list and the header icon.

### 8.6 How to search anything

Type a few characters in the global search (header). It searches invoices, receipts,
suppliers, charges, expenses and jumps you to the record or the right tab. Much faster
than clicking through the rail during a demo or a busy day.

### 8.7 What to do when something looks wrong

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| Numbers differ from yesterday | Wrong site or period filter in the toolbar | Re-set site + month, reload |
| "No access" screen | Your role is not an accounting role | Ask an admin to check your role in *Utilisateurs* |
| Cannot create a category/charge/supplier/site | Only admins (and coordo for some) may create | Submit a request to admin; admin creates it |
| Entry won't save | Debits ≠ credits | Re-balance the lines |
| Period won't close | Checklist item red | Open the red item and fix it |
| Message not appearing | Network hiccup | Wait a few seconds; the poll retries automatically |
| Session expired | Idle too long | Sign in again; work is not lost if already saved |

### 8.8 Habits that make audits painless

- Enter data **the same day** it happens, not at month-end from a pile of papers.
- Keep the **document reference** on every entry (invoice/receipt number).
- Use the **note field** for anything unusual.
- Export a **backup of the month** (CSV of the journal) and file it.
- Never share your password; use the password reset flow if you forget it.

---

## 9. Why this matters compared to the old way

Before this system, accounting at REGIDESO was done **by hand and in spreadsheets**:
paper ledgers, Excel files per site, totals re-typed from one sheet to another,
VAT computed on a calculator, supplier balances tracked in notebooks, and
month-end closing that took days and still disagreed between sites.

Here is the honest comparison.

| Task | Old way (paper / Excel) | New system | Why it matters |
| --- | --- | --- | --- |
| Recording a collection | Handwritten in a cash book; re-typed into Excel later | Posted automatically from the billing receipt | No transcription errors; the book matches the till |
| Trial balance | Summed by hand or with fragile formulas; one broken cell breaks everything | Computed live from the ledger; always balances | Debits = credits is guaranteed by the system, not by a person |
| Financial statements | Re-typed from the trial balance into a Word template | Generated from the ledger in one click | No re-typing; the statement is the ledger |
| VAT | Calculated on a calculator; declared from memory | Collected vs deductible, computed automatically | Tax compliance with a traceable figure |
| Supplier payables | Notebook per supplier; balances guessed | Invoice + payment + aging, live | You know exactly what you owe and when |
| Fixed assets | Expensed in the year of purchase; depreciation forgotten | Capitalised with useful life and depreciation | Balance sheet reflects reality; no over/under-expensing |
| Budget control | Budget in Excel, actuals in another file, compared by hand | Budget vs actuals on the dashboard | Overruns surface automatically, in time to act |
| Period closing | "We closed" meant someone said so | Checklist + locked period + audit entry | Closing is a verifiable event, not a claim |
| Multi-site | Each site its own file; consolidation by hand | One database, filtered by site, consolidated on demand | One truth for the whole utility |
| Errors | Found months later, if ever | Found the same day by the balance check | Fix early, cheaply |
| Fraud / tampering | Paper can be rewritten; Excel has no trace | Every sensitive action logged with who/when/what | Accountability; deterrence |
| Time spent | Days per month on re-typing and reconciliation | Hours; the system does the arithmetic | Staff time goes to analysis, not typing |
| Knowledge | Lives in one person's head or notebook | Lives in the system, shared | Survives staff turnover |
| Reporting to banks/auditors | Rebuilt from scratch each time | Export CSV/Word in the standard format | Faster, consistent, credible |

**The single biggest gain is not speed — it is trust.** When debits always equal
credits, when every number traces to a ledger line, and when closing is a locked,
auditable event, management, banks, tax authorities and auditors can rely on the
figures. The old way produced numbers that *looked* right; this system produces
numbers that *are* right and can be proven.

### 9.1 What the old system could not do at all

- Show a dashboard of the month in real time.
- Age receivables automatically.
- Compute VAT per period without manual work.
- Track supplier aging and partial payments.
- Capitalise and depreciate assets.
- Enforce that a period is closed before the next is opened.
- Keep an audit trail of who changed what.
- Let two people work on the same books without overwriting each other.
- Survive a lost laptop (data is in the database, not on a desk).

---

## 10. Why owning your own system matters

This system is **yours**: your code, your database, your server, your backups. That is
deliberate, and it is the difference between a tool and a dependency.

### 10.1 What "owning it" actually means

- **The code is in your hands.** You can read it, change it, and have any developer
  maintain it. No vendor can raise prices, drop features, or shut the service down.
- **The data is in your database.** PostgreSQL on your machine (`.pgdata`), backed up
  with `scripts/backup.sh` to a file *you* control, encrypted with *your* key.
- **No per-user fees, no per-transaction fees, no surprise invoices.** The cost is
  your server and your staff — predictable.
- **No lock-in.** If you ever want to move, you take the code and the database with
  you (see `docs/SEPARATION.md`, step 10). Nothing is held hostage in a cloud
  account you do not control.
- **Customisation on your terms.** Need a report in a specific format for a specific
  ministry? A new role? A new site? You change it; you do not file a support ticket
  and wait.
- **Privacy.** Customer, supplier and financial data never leaves your premises
  unless *you* send it. For a public utility handling citizens' water bills, that
  matters.
- **Continuity.** Staff turnover does not take the system with it. The knowledge is
  in the code and the database, documented in these files.
- **Resilience.** A lost laptop, a stolen phone, a power cut — the data survives
  because it lives on the server and is backed up off-site. (See
  `docs/RESTAURATION.md`.)

### 10.2 The honest trade-off

Owning it also means **you** are responsible for it: keeping the server running,
applying updates, taking backups, and having someone who can fix it. That is a real
cost, and it is the price of control. The mitigation is simple and cheap: one named
administrator, a daily automated backup, a monthly restore test, and a documented
runbook (this folder). If you are not ready for that, a hosted option is a
legitimate choice — but go in knowing you are renting, not owning.

### 10.3 Recommended minimum for ownership

- One person named as **system administrator** (not the accountant).
- Daily backup via `scripts/backup.sh`, scheduled in the OS task scheduler.
- Backup key and `APP_SECRET_KEY` stored **off the machine** (paper in a safe, or a
  separate encrypted drive).
- Monthly test restore into a throwaway database (follow `docs/RESTAURATION.md`).
- A second person who can read the runbook and restart the service.
- Version control (Git) for the code, so every change is reversible.

---

## 11. From demo to production: what is still needed

The system you are looking at is a **working demo with real foundations**. It runs,
it balances, it exports reports, and it has been used for real work. But a demo is
not a production system. Below is the honest list of what must be added or hardened
before you depend on it for the utility's books. Treat this as the roadmap.

### 11.1 Security (do before anything else)

- [ ] Change every default password (`admin`, `ChefGoma@2026`, etc.) and document
      the new ones in a password manager.
- [ ] Enforce strong passwords and rotation; the reset flow exists but the policy is
      soft.
- [ ] Review who holds the `ADMIN` role; keep it to 1–2 people.
- [ ] Put the app behind HTTPS (reverse proxy: nginx/Caddy or Cloudflare Tunnel).
      Never expose port 8081 or 55432 to the internet directly.
- [ ] Restrict PostgreSQL to localhost / the app server; no remote DB access.
- [ ] Add rate limiting and brute-force protection on login.
- [ ] Verify the session idle timeout and "keep working" prompt suit your policy.
- [ ] Audit the CORS/origin settings when moving off localhost.
- [ ] Decide on Google sign-in: keep it (needs Google Cloud Console setup) or
      disable it; do not leave it half-configured.

### 11.2 Reliability and operations

- [ ] Run the backend as a **service** (Windows Service / systemd / NSSM), not in
      a terminal window that someone closes.
- [ ] Auto-restart on crash; health-check endpoint (`/api/health`) wired to the
      service manager.
- [ ] Centralised logs (file rotation; not just console).
- [ ] Monitoring/alerting: at minimum, an email/SMS when the service or the DB is
      down.
- [ ] Capacity planning: disk space for `.pgdata` and backups; PostgreSQL tuning
      for the expected volume.
- [ ] Documented recovery time objective (RTO) and recovery point objective (RPO).

### 11.3 Backups (the most important item on this list)

- [ ] Schedule `scripts/backup.sh` daily (Task Scheduler on Windows, cron on Linux).
- [ ] Store backups **off the machine** (external drive, off-site, or encrypted
      cloud bucket).
- [ ] Store the backup key and `APP_SECRET_KEY` separately from the backups.
- [ ] Test a restore monthly into a throwaway database (`docs/RESTAURATION.md`).
- [ ] Keep at least 30 days of backups (already configured via `BACKUP_RETAIN_DAYS`).
- [ ] Add a backup of the code (Git remote) and of the `.env`.

### 11.4 Data and migration

- [ ] Clean up the demo/seed data (`DEMO_DATA=false`) before going live.
- [ ] Migrate real master data (sites, accounts, suppliers, charges, expense
      categories) from the old system with a controlled import, not by hand.
- [ ] Reconcile opening balances: enter them as an opening journal entry per
      account, signed off by the accountant and the director.
- [ ] Verify the chart of accounts matches SYSCOHADA and your regulator's
      requirements.
- [ ] Decide retention policy for audit logs and old periods.

### 11.5 Features worth adding (in priority order)

1. **Approval workflow completion.** Today non-admins can propose items; the
   approval tab exists. Finish it: email/notification to approvers, rejection with
   reason, history of who approved what and when.
2. **Automated bank reconciliation.** Import a bank statement (CSV) and match it
   against recorded payments/deposits; flag unmatched lines.
3. **Depreciation run.** Compute and post monthly depreciation automatically from
   the fixed-asset register instead of manual entries.
4. **Multi-currency handling.** The system shows FC and USD side by side in some
   places; make the exchange rate a dated, auditable table and revalue balances.
5. **Stronger reporting.** PDF export (not only CSV/Word), custom date ranges,
   comparison of periods, and a printable month-end pack (statements + VAT + aging
   in one document).
6. **Email notifications.** Password reset already emails; extend to approvals,
   closing reminders, and overdue receivables.
7. **Mobile-friendly views.** The UI is desktop-first; a read-only mobile dashboard
   for managers would help.
8. **Offline resilience.** Queue entries created while the network is down and sync
   when it returns (important where connectivity is unreliable).
9. **Role granularity.** Today roles are coarse (admin/accountant/cashier/etc.).
   Add per-tab or per-action permissions for finer control.
10. **Integration with the water billing app.** Already shares a DB; deepen it
    (e.g. auto-post penalties, auto-create receivable entries, sync customer
    changes).
11. **Audit log export and retention.** Export audit to CSV/PDF for regulators;
    archive older entries.
12. **Help inside the app.** Tooltips and a "?" help panel so users do not depend
    on this document.
13. **Internationalisation polish.** Complete the EN translation; add Lingala or
    Swahili if needed for field staff.
14. **Performance.** Index the hot queries; paginate everywhere; test with a full
    year of data, not demo data.
15. **Accessibility.** Keyboard navigation, screen-reader labels, contrast checks.

### 11.6 Things that should NOT be added (scope discipline)

- Do not bolt on a second accounting standard; SYSCOHADA is the standard, keep it.
- Do not let the accounting app write to billing tables; keep the read-only
  boundary.
- Do not store secrets in the database; keep them in `.env` / `secrets/`.
- Do not skip the balance check to "save time"; it is the whole point.

### 11.7 Definition of "ready for production"

You are ready when all of the following are true:

- [ ] Security checklist (11.1) complete.
- [ ] Backups running daily and a restore tested successfully (11.3).
- [ ] Demo data removed and real opening balances entered and signed off (11.4).
- [ ] At least two staff trained and able to do a full month-end close without help.
- [ ] One full month closed on the new system while the old system still runs in
      parallel, and the two agree.
- [ ] Old system retired only after that parallel month agrees.
- [ ] This document updated to reflect your real procedures.

---

## 12. Quick reference card (print this page)

| I want to… | Go to |
| --- | --- |
| See how the month is going | Situation |
| Chase overdue bills / run penalties | Recouvrement |
| Check or post a ledger entry | Journaux |
| Verify books balance | Balance |
| Print income statement / balance sheet | États financiers |
| Compute VAT for the declaration | TVA |
| Record an expense | Dépenses |
| Manage suppliers / payables / aging | Fournisseurs |
| Register a fixed asset | Immobilisations |
| Set or compare budget | Budget |
| Close the month | Clôture |
| Manage service prices | Prestations |
| Approve non-admin creations | Approbations |
| Message a colleague | Messages |
| Manage users / roles | Utilisateurs (admin) |
| See who did what | Audit (admin) |
| Find anything fast | Global search (header) |
| Switch language | FR/EN toggle (header) |

**Currency:** FC (francs congolais). **Standard:** SYSCOHADA. **Backup:** `bash scripts/backup.sh`. **Restore:** `docs/RESTAURATION.md`.

---

*Keep this document next to the system. Update it whenever a procedure changes — a
guide that drifts from reality is worse than no guide at all.*