-- Données de référence : sites de service et grille tarifaire.

insert into service_site (code, name, address, phone) values
  ('GOM', 'Goma',          'Avenue du Lac, quartier Les Volcans', null),
  ('AER', 'Aéroport',      'Route de l''aéroport, Goma',          null),
  ('KES', 'Keshero',       'Keshero, Goma',                        null),
  ('KAT', 'Katindo',       'Katindo, Goma',                        null),
  ('KAR', 'Karisimbi',     'Karisimbi, Goma',                      null),
  ('BCE', 'Bureau central','Bureau central, Goma',                 null);

-- Grille publiée par la REGIDESO (CDF/m³), facturation par tranches
-- marginales : 1–10 m³, 11–25 m³, 26–40 m³, au-delà de 40 m³.
-- À faire valider par la direction avant toute exploitation commerciale.
with t as (
  insert into tariff (code, label, category, effective_from, fixed_fee, vat_rate)
  values ('DOM-2026', 'Grille domestique', 'MENAGE', date '2026-01-01', 0, 16.00)
  returning id
)
insert into tariff_band (tariff_id, band_order, from_m3, to_m3, price_per_m3)
select t.id, v.ord, v.from_m3, v.to_m3, v.price
from t,
  (values (1, 1,   10,   897.00),
          (2, 11,  25,  1633.00),
          (3, 26,  40,  2070.00),
          (4, 41,  null, 2392.00)
  ) as v(ord, from_m3, to_m3, price);

with t as (
  insert into tariff (code, label, category, effective_from, fixed_fee, vat_rate)
  values ('COM-2026', 'Grille commerces et institutions', 'COMMERCE', date '2026-01-01', 0, 16.00)
  returning id
)
insert into tariff_band (tariff_id, band_order, from_m3, to_m3, price_per_m3)
select t.id, v.ord, v.from_m3, v.to_m3, v.price
from t,
  (values (1, 1,   10,   897.00),
          (2, 11,  25,  1633.00),
          (3, 26,  40,  2070.00),
          (4, 41,  null, 2392.00)
  ) as v(ord, from_m3, to_m3, price);

with t as (
  insert into tariff (code, label, category, effective_from, fixed_fee, vat_rate)
  values ('BF-2026', 'Borne fontaine', 'BORNE_FONTAINE', date '2026-01-01', 0, 16.00)
  returning id
)
insert into tariff_band (tariff_id, band_order, from_m3, to_m3, price_per_m3)
select t.id, 1, 0, null, 897.00
from t;
