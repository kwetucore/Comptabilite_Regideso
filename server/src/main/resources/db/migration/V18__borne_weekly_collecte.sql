-- Collecte hebdomadaire des bornes fontaines : un index par semaine et par borne.
create table borne_weekly_collecte (
  id            uuid primary key default gen_random_uuid(),
  subscriber_id uuid not null references subscriber (id) on delete cascade,
  period_year   int  not null,
  period_month  int  not null,
  week          int  not null check (week between 1 and 5),
  current_index numeric(12,2) not null,
  collected_on  date not null default current_date,
  collected_by  uuid references app_user (id),
  created_at    timestamptz not null default now(),
  unique (subscriber_id, period_year, period_month, week)
);

create index idx_bwc_period on borne_weekly_collecte (period_year, period_month);
create index idx_bwc_subscriber on borne_weekly_collecte (subscriber_id);