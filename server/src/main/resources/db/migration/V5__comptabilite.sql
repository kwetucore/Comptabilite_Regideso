-- REGIDESO Goma — comptabilité générale d'une société de distribution d'eau.
--
-- Principes : plan comptable SYSCOHADA, partie double, écritures dérivées des
-- factures et encaissements, écritures diverses saisies, immobilisations
-- amortissables, budget par compte, clôture mensuelle.
-- Les écritures de facturation ne sont jamais stockées en double : elles sont
-- relues des tables d'exploitation (invoice, payment), ce qui garantit que la
-- comptabilité et la facturation ne peuvent pas diverger.

create table accounting_account (
  code        varchar(12)  primary key,
  label       varchar(160) not null,
  class       smallint     not null check (class between 1 and 8),
  nature      varchar(12)  not null check (nature in ('ACTIF', 'PASSIF', 'CHARGE', 'PRODUIT')),
  normal_side varchar(6)   not null check (normal_side in ('DEBIT', 'CREDIT')),
  active      boolean      not null default true
);

-- Un mois clôturé n'accepte plus de facture, d'annulation ni d'écriture.
create table accounting_period (
  period_year  int         not null check (period_year between 2000 and 2100),
  period_month int         not null check (period_month between 1 and 12),
  closed_at    timestamptz not null default now(),
  closed_by    uuid references app_user (id),
  note         varchar(300),
  primary key (period_year, period_month)
);

create table accounting_deposit (
  id            uuid primary key default gen_random_uuid(),
  site_id       uuid           not null references service_site (id),
  business_date date           not null,
  amount        numeric(14, 2) not null check (amount > 0),
  bank          varchar(80),
  reference     varchar(80),
  deposited_by  uuid           not null references app_user (id),
  deposited_at  timestamptz    not null default now()
);
create index accounting_deposit_date_idx on accounting_deposit (business_date);

-- Prestations facturables au guichet (branchement, réouverture, compteur…).
create table accounting_charge (
  id             uuid primary key default gen_random_uuid(),
  code           varchar(24) unique not null,
  label          varchar(120)       not null,
  kind           varchar(20)        not null,
  default_amount numeric(14, 2)     not null default 0,
  vat_rate       numeric(5, 2)      not null default 16,
  active         boolean            not null default true,
  created_at     timestamptz        not null default now(),
  constraint accounting_charge_kind check (kind in
    ('BRANCHEMENT', 'REOUVERTURE', 'CAUTION', 'COMPTEUR', 'PENALITE', 'COUPURE', 'AUTRE'))
);

-- Location mensuelle du compteur, par calibre.
create table accounting_meter_rental (
  caliber        varchar(16) primary key,
  monthly_amount numeric(14, 2) not null default 0,
  vat_rate       numeric(5, 2)  not null default 16,
  active         boolean        not null default true,
  updated_at     timestamptz    not null default now()
);

create table accounting_setting (
  key   varchar(40) primary key,
  value varchar(80) not null
);

-- Dépenses d'exploitation : électricité de pompage, produits de traitement,
-- entretien du réseau, salaires, impôts, charges financières…
create table accounting_expense (
  id            uuid primary key default gen_random_uuid(),
  business_date date           not null,
  account_code  varchar(12)    not null references accounting_account (code),
  supplier      varchar(120),
  label         varchar(160)   not null,
  category      varchar(24)    not null,
  amount_ht     numeric(14, 2) not null default 0 check (amount_ht >= 0),
  vat_amount    numeric(14, 2) not null default 0 check (vat_amount >= 0),
  total         numeric(14, 2) not null check (total = amount_ht + vat_amount),
  reference     varchar(60),
  paid          boolean        not null default false,
  created_by    uuid references app_user (id),
  created_at    timestamptz    not null default now(),
  constraint accounting_expense_category check (category in
    ('PRODUITS', 'ENERGIE', 'ENTRETIEN', 'PERSONNEL', 'LOCATION', 'TRANSPORT',
     'IMPOTS', 'FINANCIER', 'ADMINISTRATIF', 'AUTRE'))
);
create index accounting_expense_date_idx on accounting_expense (business_date);
create index accounting_expense_account_idx on accounting_expense (account_code);

-- Immobilisations du service d'eau : pompes, réseau, réservoirs, compteurs.
create table accounting_asset (
  id               uuid primary key default gen_random_uuid(),
  code             varchar(24) unique not null,
  label            varchar(160)      not null,
  category         varchar(24)       not null,
  site_id          uuid references service_site (id),
  acquired_on      date              not null,
  cost             numeric(14, 2)    not null check (cost > 0),
  residual_value   numeric(14, 2)    not null default 0,
  useful_life_years int              not null check (useful_life_years between 1 and 50),
  account_code     varchar(12)       not null default '2410' references accounting_account (code),
  active           boolean           not null default true,
  created_at       timestamptz       not null default now(),
  constraint accounting_asset_category check (category in
    ('PRODUCTION', 'RESEAU', 'RESERVOIR', 'COMPTEUR', 'BATIMENT', 'VEHICULE', 'INFORMATIQUE', 'AUTRE'))
);

create table accounting_budget (
  budget_year  int            not null,
  account_code varchar(12)    not null references accounting_account (code),
  annual_amount numeric(14, 2) not null default 0,
  primary key (budget_year, account_code)
);

-- Écritures diverses (OD) : régularisations, à-nouveaux, corrections.
create table accounting_entry (
  id            uuid primary key default gen_random_uuid(),
  business_date date         not null,
  journal       varchar(6)   not null default 'OD',
  document      varchar(32)  not null unique,
  label         varchar(200) not null,
  created_by    uuid references app_user (id),
  created_at    timestamptz  not null default now()
);
create index accounting_entry_date_idx on accounting_entry (business_date);

create table accounting_entry_line (
  id           uuid primary key default gen_random_uuid(),
  entry_id     uuid           not null references accounting_entry (id) on delete cascade,
  position     int            not null,
  account_code varchar(12)    not null references accounting_account (code),
  label        varchar(200),
  debit        numeric(14, 2) not null default 0 check (debit >= 0),
  credit       numeric(14, 2) not null default 0 check (credit >= 0),
  constraint accounting_entry_line_side check (debit = 0 or credit = 0)
);
create index accounting_entry_line_entry_idx on accounting_entry_line (entry_id);

-- Pénalités de retard effectivement appliquées. Une facture n'est pénalisée
-- qu'une fois : la contrainte unique rend le traitement rejouable.
create table accounting_penalty (
  id            uuid primary key default gen_random_uuid(),
  invoice_id    uuid unique not null references invoice (id),
  subscriber_id uuid           not null references subscriber (id),
  site_id       uuid           not null references service_site (id),
  period_year   int            not null,
  period_month  int            not null,
  rate          numeric(5, 2)  not null,
  amount        numeric(14, 2) not null check (amount > 0),
  applied_at    timestamptz    not null default now(),
  applied_by    uuid references app_user (id)
);
create index accounting_penalty_period_idx on accounting_penalty (period_year, period_month);

-- Plan comptable SYSCOHADA adapté à la production et la vente d'eau.
insert into accounting_account (code, label, class, nature, normal_side) values
  ('1010', 'Capital social',                                1, 'PASSIF',  'CREDIT'),
  ('1060', 'Réserves',                                      1, 'PASSIF',  'CREDIT'),
  ('1200', 'Report à nouveau',                              1, 'PASSIF',  'CREDIT'),
  ('1310', 'Subventions d''investissement',                 1, 'PASSIF',  'CREDIT'),
  ('1610', 'Emprunts bancaires',                            1, 'PASSIF',  'CREDIT'),
  ('2410', 'Pompes, réseaux et réservoirs',                 2, 'ACTIF',   'DEBIT'),
  ('2450', 'Matériel, mobilier et informatique',            2, 'ACTIF',   'DEBIT'),
  ('2810', 'Amortissements des immobilisations',            2, 'ACTIF',   'CREDIT'),
  ('4010', 'Fournisseurs',                                  4, 'PASSIF',  'CREDIT'),
  ('4110', 'Abonnés — créances',                            4, 'ACTIF',   'DEBIT'),
  ('4210', 'Personnel — rémunérations dues',                4, 'PASSIF',  'CREDIT'),
  ('4310', 'Organismes sociaux',                            4, 'PASSIF',  'CREDIT'),
  ('4421', 'TVA collectée',                                 4, 'PASSIF',  'CREDIT'),
  ('4422', 'TVA déductible sur achats',                     4, 'ACTIF',   'DEBIT'),
  ('4430', 'TVA à payer',                                   4, 'PASSIF',  'CREDIT'),
  ('4710', 'Débiteurs divers',                              4, 'ACTIF',   'DEBIT'),
  ('4810', 'Cautionnements reçus des abonnés',              4, 'PASSIF',  'CREDIT'),
  ('5210', 'Banques',                                       5, 'ACTIF',   'DEBIT'),
  ('5710', 'Caisse',                                        5, 'ACTIF',   'DEBIT'),
  ('5850', 'Virements internes',                            5, 'ACTIF',   'DEBIT'),
  ('6010', 'Produits de traitement de l''eau',              6, 'CHARGE',  'DEBIT'),
  ('6050', 'Électricité et carburant de pompage',           6, 'CHARGE',  'DEBIT'),
  ('6110', 'Entretien et réparation du réseau',             6, 'CHARGE',  'DEBIT'),
  ('6130', 'Locations et charges locatives',                6, 'CHARGE',  'DEBIT'),
  ('6135', 'Transport et déplacement',                       6, 'CHARGE',  'DEBIT'),
  ('6210', 'Salaires et charges de personnel',              6, 'CHARGE',  'DEBIT'),
  ('6310', 'Impôts, taxes et redevances',                   6, 'CHARGE',  'DEBIT'),
  ('6410', 'Charges administratives diverses',              6, 'CHARGE',  'DEBIT'),
  ('6610', 'Charges financières',                           6, 'CHARGE',  'DEBIT'),
  ('6810', 'Dotations aux amortissements',                  6, 'CHARGE',  'DEBIT'),
  ('7010', 'Ventes d''eau aux abonnés',                     7, 'PRODUIT', 'CREDIT'),
  ('7060', 'Prestations de branchement et de service',      7, 'PRODUIT', 'CREDIT'),
  ('7070', 'Location de compteurs',                          7, 'PRODUIT', 'CREDIT'),
  ('7080', 'Produits accessoires',                           7, 'PRODUIT', 'CREDIT'),
  ('7714', 'Pénalités de retard',                            7, 'PRODUIT', 'CREDIT')
on conflict (code) do nothing;

insert into accounting_charge (code, label, kind, default_amount, vat_rate) values
  ('BRANCHEMENT', 'Frais de branchement au réseau',   'BRANCHEMENT', 25000, 16),
  ('REOUVERTURE', 'Frais de réouverture du service',  'REOUVERTURE', 10000, 16),
  ('CAUTION',     'Caution de garantie de paiement',  'CAUTION',     15000, 0),
  ('COMPTEUR',    'Vente d''un compteur',             'COMPTEUR',    45000, 16),
  ('COUPURE',     'Frais de coupure pour impayé',     'COUPURE',      8000, 16)
on conflict (code) do nothing;

insert into accounting_meter_rental (caliber, monthly_amount, vat_rate) values
  ('15', 1500, 16), ('20', 2000, 16), ('25', 2500, 16), ('32', 3500, 16),
  ('40', 4500, 16), ('50', 6000, 16), ('80', 9000, 16), ('100', 12000, 16)
on conflict (caliber) do nothing;

insert into accounting_setting (key, value) values
  ('penalty.rate', '2'),
  ('penalty.grace_days', '15')
on conflict (key) do nothing;
