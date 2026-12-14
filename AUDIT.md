# Audit Log — REGIDESO Comptabilité

Generated: 2026-12-13
Repository: kwetucore/Comptabilite_Regideso (branch: main)
Commit: f06ac6b

This document tracks every change performed during the rework session.

## 1. Infrastructure & Tooling
- Vite config: host set to `0.0.0.0` for LAN access.
- `scripts/accounting.sh`: readiness loop added.
- `comptabilite/index.html`: `theme-color` meta follows app dark mode; `color-scheme` meta added.
- Browser `theme-color` meta updated dynamically in `AccountingApp.tsx`.

## 2. Backend (Spring Boot)
- `Role.java`: directeur role added.
- `Actor.java`, `AuthController.java`: auth changes.
- `AccountingService.java`: expense categories, notifications, entry save.
- `CollaborationRepo.java`, `SearchService.java`, `SeedService.java`, `MailService.java`: supporting changes.
- DB migrations: `V13__sites_supplementaires.sql`, `V14__directeur_role.sql`, `V15__expense_categories_libres.sql` (drops CHECK constraint on expense categories).
- Expense categories: creatable by coordo/admin/director only (role-gated backend).

## 3. Frontend — Shared UI (`src/app/ui.tsx`)
- Table: strengthened header (border-b-2, bold uppercase), zebra striping on odd rows, sticky header, rounded-xl container with shadow, taller cell padding, footer styled like header.
- Badge: `whitespace-nowrap` to prevent label wrapping.
- Card, PageTitle, StatStrip, Stat, Field, IconButton, TONES, STAT_ACCENT: dark theme variants.
- Input/Select: dark bg `neutral-800`.
- Modal: dark variants.
- Confirm dialogs: styled Modal replacing native confirm (`src/app/confirm.tsx`).

## 4. Reports (`src/app/report.tsx`)
- Generalized `downloadReportAsWord` to accept arbitrary columns/rows/totals/summary.
- Report component + print + generic `.docx` export.
- Logo top-right 1.97×1.3 cm; plain black styling.
- Reports always French (labels, dates, money formatting via `appFr` and `"fr"`).
- Word export buttons added to: Ledger, Journal, VAT, Aging, Supplier aging, Expenses, Assets, Budget, Closing.
- Button label changed from "Word (.docx)" to "Download"/"Télécharger" (i18n).

## 5. Notifications (`src/accounting/pages/Collaboration.tsx`)
- Prune notifications older than 7 days.
- Click-through navigation.

## 6. Sidebar (`src/accounting/pages/Accounting.tsx`)
- Curved active tab via pseudo-elements with box-shadow scoops (24px).
- Scroll padding to avoid clipping scoop/extension.
- Blue in both light and dark themes.
- Removed "SYSCOHADA · FC" badge.
- Bottom section: full company name + logout button only (removed "Site"/"All sites").
- Bottom section compacted.
- Logout button: white ghost text + icon.
- Journal type dropdown shows full names (OD — Opérations diverses, etc.).
- Reference/account codes and other `text-navy-900` usages: `dark:text-neutral-100`.
- Filter bar contrast improved.
- Code pill (`bg-sand-50`) dark variant.
- Negative balance danger text dark variant (`dark:text-red-400`).
- Expense table: status badge no-wrap; account column two-line layout (code + muted label).

## 7. Dark Theme (`src/index.css`, `AccountingApp.tsx`, `ui.tsx`)
- Pure black/neutral grays with CSS variables.
- `dark:` variants on shared components.
- Header: white in light, dark in dark (conditional).
- Logo keeps white plate (white as negative space).
- Footer white strip fixed (`dark:bg-neutral-900`).
- Browser theme-color meta follows dark mode.
- `color-scheme` meta added.

## 8. Header (`src/accounting/AccountingApp.tsx`)
- Darkened in dark theme only.
- Logo enlarged then reverted to `sm` on light.
- Search bar, language toggle, action icons, user profile dark variants.
- Account dropdown dark variants.

## 9. Toast (`src/app/toast.tsx`)
- Dark theme tone styles improved (brighter text, more solid backgrounds, stronger borders).
- Backdrop blur + stronger shadow.

## 10. Login Page (`src/accounting/AccountingLogin.tsx`)
- Dark variants for card, header, footer, Google button, language toggle.
- Card shadow + rounded-xl.
- Eyebrow changed to full company name "RÉGIE DE DISTRIBUTION D'EAU" (capital).
- Full company name made the large centered headline; "Espace agents" reduced to smaller subtitle.
- Fixed viewport (h-screen overflow-hidden) — no scroll.
- Mobile responsiveness improvements (padding, brand mark).

## 11. Journal Entry Save (`src/accounting/pages/Accounting.tsx`)
- Client-side balance validation (debits = credits) before save.
- `entryUnbalanced` i18n keys added (fr/en).
- Reload entries list from API after success.

## 12. i18n (`src/i18n/appFr.ts`, `src/i18n/appEn.ts`)
- Added `entryUnbalanced` key.
- Added `download` key (Télécharger / Download).

## 13. Git
- Committed all changes (36 files, 1692 insertions, 327 deletions).
- Pushed to origin/main (kwetucore/Comptabilite_Regideso).

## Files Changed (committed)
- comptabilite/index.html
- comptabilite/package.json, package-lock.json
- comptabilite/vite.config.ts
- comptabilite/src/** (AccountingApp, AccountingLogin, PasswordHelp, i18nData, pages/*, app/*, components/BrandMark, i18n/*, index.css)
- scripts/accounting.sh
- server/src/main/java/... (Role, Actor, AuthController, AccountingService, etc.)
- server/src/main/resources/db/migration/V13, V14, V15

## Not committed (leftover junk)
- .i18n-audit/, .vite-dev.log, Regideso logo.jpg, accounting-api.log, comptabilite/.cash.png, comptabilite/jar.txt, server logs.
