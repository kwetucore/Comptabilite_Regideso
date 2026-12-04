-- REGIDESO Nord-Kivu — identité provinciale et dettes fournisseurs.
--
-- Jusqu'ici les dépenses payées étaient créditées au compte fournisseur : la
-- trésorerie ne diminuait donc jamais et le passif fournisseur grossissait à
-- tort. Cette version introduit le compte fournisseur nominatif, les factures
-- fournisseurs avec échéance et la sortie de trésorerie correspondante.

-- Le service provincial couvre plusieurs villes, pas seulement les quartiers
-- de Goma : les factures, versements et rapports doivent pouvoir être suivis
-- par entité géographique.
insert into service_site (code, name, address) values
  ('BEN', 'Beni',       'Beni, Nord-Kivu'),
  ('BUT', 'Butembo',    'Butembo, Nord-Kivu'),
  ('RUT', 'Rutshuru',   'Rutshuru, Nord-Kivu'),
  ('MAS', 'Masisi',     'Masisi, Nord-Kivu'),
  ('WAL', 'Walikale',   'Walikale, Nord-Kivu'),
  ('NYI', 'Nyiragongo', 'Nyiragongo, Nord-Kivu'),
  ('LUB', 'Lubero',     'Lubero, Nord-Kivu')
on conflict (code) do nothing;

-- Identité légale imprimée sur les états et exports comptables. Les mentions
-- RCCM et Identifiant national restent vides tant que la direction ne les a
-- pas communiquées : mieux vaut une mention absente qu'un numéro inventé.
insert into accounting_setting (key, value) values
  ('company.legal_name', 'Régie de Distribution d''Eau — Nord-Kivu'),
  ('company.short_name', 'REGIDESO NK'),
  ('company.tax_center', 'DGI/Goma — Direction provinciale du Nord-Kivu'),
  ('company.address',    'Avenue du Lac, quartier Les Volcans, Goma'),
  ('company.phone',      '+243 99 000 0000'),
  ('company.email',      'comptabilite@regideso-nk.cd'),
  ('company.province',   'Nord-Kivu')
on conflict (key) do nothing;

-- Origine du paiement d'une dépense réglée immédiatement.
alter table accounting_expense
  add column paid_from varchar(8) not null default 'BANQUE';

alter table accounting_expense
  add constraint accounting_expense_paid_from check (paid_from in ('BANQUE', 'CAISSE'));

-- Fournisseurs nominatifs : le texte libre « supplier » de la dépense ne
-- permet ni échéance, ni balance âgée, ni relance.
create table accounting_supplier (
  id         uuid primary key default gen_random_uuid(),
  code       varchar(20)  not null unique,
  name       varchar(140) not null,
  tax_id     varchar(40),
  phone      varchar(32),
  address    varchar(160),
  category   varchar(24)  not null default 'AUTRE',
  active     boolean      not null default true,
  created_at timestamptz  not null default now(),
  constraint accounting_supplier_category check (category in
    ('PRODUITS', 'ENERGIE', 'ENTRETIEN', 'PERSONNEL', 'LOCATION', 'TRANSPORT',
     'IMPOTS', 'FINANCIER', 'ADMINISTRATIF', 'AUTRE'))
);

insert into accounting_supplier (code, name, category) values
  ('VIRUNGA-EN', 'Virunga Énergies',              'ENERGIE'),
  ('KIVU-CHEM',  'Kivu Chimie — traitement d''eau', 'PRODUITS'),
  ('HYDRO-MEC',  'Hydro-Mécanique du Kivu',        'ENTRETIEN'),
  ('SOTRAKIN',   'Sotrakin — transport',           'TRANSPORT')
on conflict (code) do nothing;

-- Facture fournisseur reçue, avec échéance contractuelle. Le statut n'est pas
-- stocké : il se déduit du montant payé, comme pour les factures abonnés.
create table accounting_supplier_invoice (
  id           uuid primary key default gen_random_uuid(),
  supplier_id  uuid           not null references accounting_supplier (id),
  number       varchar(40)    not null,
  invoice_date date           not null,
  due_date     date           not null,
  account_code varchar(12)    not null references accounting_account (code),
  label        varchar(160)   not null,
  amount_ht    numeric(14, 2) not null default 0 check (amount_ht >= 0),
  vat_amount   numeric(14, 2) not null default 0 check (vat_amount >= 0),
  total        numeric(14, 2) not null check (total = amount_ht + vat_amount),
  paid_amount  numeric(14, 2) not null default 0 check (paid_amount >= 0),
  reference    varchar(60),
  created_by   uuid references app_user (id),
  created_at   timestamptz    not null default now(),
  unique (supplier_id, number),
  constraint accounting_supplier_invoice_due check (due_date >= invoice_date),
  constraint accounting_supplier_invoice_paid check (paid_amount <= total)
);
create index accounting_supplier_invoice_date_idx on accounting_supplier_invoice (invoice_date);
create index accounting_supplier_invoice_due_idx on accounting_supplier_invoice (due_date);

create table accounting_supplier_payment (
  id            uuid primary key default gen_random_uuid(),
  invoice_id    uuid           not null references accounting_supplier_invoice (id) on delete cascade,
  business_date date           not null,
  amount        numeric(14, 2) not null check (amount > 0),
  method        varchar(20)    not null default 'VIREMENT',
  reference     varchar(60),
  created_by    uuid references app_user (id),
  created_at    timestamptz    not null default now(),
  constraint accounting_supplier_payment_method check (method in
    ('ESPECES', 'VIREMENT', 'CHEQUE', 'MOBILE_MONEY'))
);
create index accounting_supplier_payment_date_idx on accounting_supplier_payment (business_date);
create index accounting_supplier_payment_invoice_idx on accounting_supplier_payment (invoice_id);
