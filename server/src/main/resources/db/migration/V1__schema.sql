-- REGIDESO Goma — schéma de facturation de l'eau.
-- Principes : relevés immuables, tarifs versionnés, montants en NUMERIC(14,2),
-- numérotation sans trou, journal d'audit.

create table service_site (
  id         uuid primary key default gen_random_uuid(),
  code       varchar(8)   not null unique,
  name       varchar(80)  not null,
  address    varchar(160),
  phone      varchar(32),
  active     boolean      not null default true,
  created_at timestamptz  not null default now()
);

create table app_user (
  id            uuid primary key default gen_random_uuid(),
  username      varchar(40)  not null unique,
  full_name     varchar(120) not null,
  password_hash varchar(120) not null,
  role          varchar(20)  not null,
  site_id       uuid references service_site (id),
  active        boolean      not null default true,
  last_login_at timestamptz,
  created_at    timestamptz  not null default now(),
  constraint app_user_role check (role in ('ADMIN', 'CAISSIER', 'CHEF_SITE', 'CHEF_RECETTES', 'FINANCE'))
);
create index app_user_site_idx on app_user (site_id);

-- Grille tarifaire versionnée : une nouvelle grille est une nouvelle ligne,
-- les factures déjà émises conservent leurs lignes.
create table tariff (
  id             uuid primary key default gen_random_uuid(),
  code           varchar(24)  not null,
  label          varchar(120) not null,
  category       varchar(20)  not null,
  effective_from date         not null,
  fixed_fee      numeric(14, 2) not null default 0,
  vat_rate       numeric(5, 2)  not null default 0,
  currency       char(3)        not null default 'CDF',
  active         boolean        not null default true,
  created_at     timestamptz    not null default now(),
  constraint tariff_category check (category in ('MENAGE', 'COMMERCE', 'INSTITUTION', 'BORNE_FONTAINE')),
  unique (category, effective_from)
);

create table tariff_band (
  id           uuid primary key default gen_random_uuid(),
  tariff_id    uuid            not null references tariff (id) on delete cascade,
  band_order   int             not null,
  from_m3      numeric(10, 2)  not null,
  to_m3        numeric(10, 2),
  price_per_m3 numeric(14, 2)  not null,
  unique (tariff_id, band_order),
  check (to_m3 is null or to_m3 > from_m3)
);

create table subscriber (
  id            uuid primary key default gen_random_uuid(),
  reference     varchar(20)  not null unique,
  full_name     varchar(140) not null,
  phone         varchar(32),
  address       varchar(200),
  category      varchar(20)  not null default 'MENAGE',
  site_id       uuid         not null references service_site (id),
  meter_serial  varchar(40),
  initial_index numeric(12, 2) not null default 0,
  status        varchar(20)  not null default 'ACTIF',
  notes         varchar(500),
  created_at    timestamptz    not null default now(),
  constraint subscriber_category check (category in ('MENAGE', 'COMMERCE', 'INSTITUTION', 'BORNE_FONTAINE')),
  constraint subscriber_status check (status in ('ACTIF', 'SUSPENDU', 'RESILIE')),
  constraint subscriber_initial_index check (initial_index >= 0)
);
create index subscriber_site_idx on subscriber (site_id);
create index subscriber_name_idx on subscriber (lower(full_name));

-- Un relevé par abonné et par période. Jamais modifié : une correction crée un
-- relevé de remplacement tracé dans le journal d'audit.
create table meter_reading (
  id             uuid primary key default gen_random_uuid(),
  subscriber_id  uuid           not null references subscriber (id),
  period_year    int            not null,
  period_month   int            not null,
  previous_index numeric(12, 2) not null,
  current_index  numeric(12, 2) not null,
  volume         numeric(12, 2) not null,
  read_on        date           not null,
  read_by        uuid references app_user (id),
  source         varchar(20)    not null default 'RELEVE',
  created_at     timestamptz    not null default now(),
  unique (subscriber_id, period_year, period_month),
  constraint reading_bounds check (period_month between 1 and 12 and period_year between 2000 and 2100),
  constraint reading_monotonic check (current_index >= previous_index),
  constraint reading_volume check (volume = current_index - previous_index),
  constraint reading_source check (source in ('RELEVE', 'ESTIMATION', 'INITIAL'))
);
create index reading_period_idx on meter_reading (period_year, period_month);

create table invoice (
  id            uuid primary key default gen_random_uuid(),
  number        varchar(32)    not null unique,
  subscriber_id uuid           not null references subscriber (id),
  reading_id    uuid           unique references meter_reading (id),
  period_year   int            not null,
  period_month  int            not null,
  site_id       uuid           not null references service_site (id),
  volume        numeric(12, 2) not null,
  amount_water  numeric(14, 2) not null,
  amount_fixed  numeric(14, 2) not null default 0,
  amount_vat    numeric(14, 2) not null default 0,
  total         numeric(14, 2) not null,
  paid_amount   numeric(14, 2) not null default 0,
  status        varchar(20)    not null default 'IMPAYEE',
  issued_on     date           not null,
  due_on        date           not null,
  created_at    timestamptz    not null default now(),
  unique (subscriber_id, period_year, period_month),
  constraint invoice_status check (status in ('IMPAYEE', 'PARTIELLE', 'PAYEE', 'ANNULEE')),
  constraint invoice_amounts check (total >= 0 and paid_amount >= 0)
);
create index invoice_status_idx on invoice (status);
create index invoice_site_period_idx on invoice (site_id, period_year, period_month);
create index invoice_subscriber_idx on invoice (subscriber_id);

create table invoice_line (
  id         uuid primary key default gen_random_uuid(),
  invoice_id uuid           not null references invoice (id) on delete cascade,
  line_order int            not null,
  label      varchar(160)   not null,
  quantity   numeric(12, 2) not null,
  unit_price numeric(14, 2) not null,
  amount     numeric(14, 2) not null
);
create index invoice_line_invoice_idx on invoice_line (invoice_id);

create table payment (
  id              uuid primary key default gen_random_uuid(),
  receipt_number  varchar(32)    not null unique,
  invoice_id      uuid           not null references invoice (id),
  site_id         uuid           not null references service_site (id),
  amount          numeric(14, 2) not null,
  method          varchar(20)    not null,
  payer_name      varchar(140),
  cashier_id      uuid           not null references app_user (id),
  paid_at         timestamptz    not null default now(),
  business_date   date           not null,
  idempotency_key varchar(64)    not null unique,
  cancelled_at    timestamptz,
  cancel_reason   varchar(200),
  constraint payment_amount check (amount > 0),
  constraint payment_method check (method in ('ESPECES', 'MOBILE_MONEY', 'VIREMENT', 'CHEQUE'))
);
create index payment_invoice_idx on payment (invoice_id);
create index payment_site_date_idx on payment (site_id, business_date);

create table cash_session (
  id              uuid primary key default gen_random_uuid(),
  site_id         uuid           not null references service_site (id),
  business_date   date           not null,
  opened_by       uuid references app_user (id),
  opened_at       timestamptz    not null default now(),
  closed_by       uuid references app_user (id),
  closed_at       timestamptz,
  expected_amount numeric(14, 2) not null default 0,
  counted_amount  numeric(14, 2),
  variance        numeric(14, 2),
  note            varchar(300),
  unique (site_id, business_date)
);

-- Compteurs de documents : garantit une numérotation continue par site et par
-- période, y compris sous accès concurrent (upsert atomique).
create table document_sequence (
  site_id    uuid        not null references service_site (id),
  kind       varchar(6)  not null,
  period_key varchar(10) not null,
  last_value int         not null default 0,
  primary key (site_id, kind, period_key)
);

create table audit_log (
  id         bigserial primary key,
  at         timestamptz  not null default now(),
  actor_id   uuid,
  actor_name varchar(120),
  action     varchar(60)  not null,
  entity     varchar(40),
  entity_id  varchar(60),
  detail     varchar(600),
  ip         varchar(60)
);
create index audit_at_idx on audit_log (at desc);
