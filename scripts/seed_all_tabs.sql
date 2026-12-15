-- Seed data for all accounting tabs (run once against regideso DB).
-- Idempotent guards: skip inserts when the target table already has enough rows.

-- 1. Expenses (accounting_expense)
INSERT INTO accounting_expense (business_date, account_code, supplier, label, category, amount_ht, vat_amount, total, reference, paid, paid_from, created_by)
SELECT d, ac, sup, lbl, cat, ht, vat, ht+vat, ref, paid, pf, (SELECT id FROM app_user WHERE username='admin')
FROM (VALUES
 ('2026-10-05'::date,'6050','Virunga Énergies','Facture électricité pompage octobre','ENERGIE', 4200000::numeric, 672000::numeric,'FAC-VIR-1026', true,'BANQUE'),
 ('2026-10-12'::date,'6010','Kivu Chimie — traitement d''eau','Chlore et coagulants','PRODUITS', 1850000::numeric, 296000::numeric,'BC-2026-041', true,'CAISSE'),
 ('2026-10-20'::date,'6110','Hydro-Mécanique du Kivu','Réparation pompe Karisimbi','ENTRETIEN', 950000::numeric, 152000::numeric,'OT-2026-018', false,'BANQUE'),
 ('2026-11-03'::date,'6210',NULL,'Salaires novembre — personnel de pompage','PERSONNEL', 6500000::numeric, 0::numeric,'PAY-NOV-2026', true,'BANQUE'),
 ('2026-11-08'::date,'6135','Sotrakin — transport','Transport produits chimiques','TRANSPORT', 320000::numeric, 51200::numeric,'BL-2026-099', true,'CAISSE'),
 ('2026-11-15'::date,'6130',NULL,'Loyer bureau Keshero','LOCATION', 600000::numeric, 96000::numeric,'QUITT-112026', true,'BANQUE'),
 ('2026-11-22'::date,'6310',NULL,'Taxe provinciale sur l''eau','IMPOTS', 480000::numeric, 0::numeric,'TP-2026-11', false,'BANQUE'),
 ('2026-12-02'::date,'6410',NULL,'Fournitures de bureau et impressions','ADMINISTRATIF', 175000::numeric, 28000::numeric,'FA-2026-12', true,'CAISSE'),
 ('2026-12-09'::date,'6050','Virunga Énergies','Facture électricité pompage décembre','ENERGIE', 4650000::numeric, 744000::numeric,'FAC-VIR-1226', false,'BANQUE'),
 ('2026-12-12'::date,'6610',NULL,'Intérêts emprunt bancaire','FINANCIER', 210000::numeric, 0::numeric,'INT-2026-12', true,'BANQUE'),
 ('2026-09-18'::date,'6010','Kivu Chimie — traitement d''eau','Stock de sécurité chlore','PRODUITS', 2300000::numeric, 368000::numeric,'BC-2026-033', true,'BANQUE'),
 ('2026-09-25'::date,'6110',NULL,'Entretien réseau Katindo','ENTRETIEN', 720000::numeric, 115200::numeric,'OT-2026-012', true,'CAISSE')
) AS v(d, ac, sup, lbl, cat, ht, vat, ref, paid, pf)
WHERE (SELECT count(*) FROM accounting_expense) < 5;

-- 2. Assets (accounting_asset)
INSERT INTO accounting_asset (code, label, category, site_id, acquired_on, cost, residual_value, useful_life_years, account_code, active)
SELECT code, label, cat, (SELECT id FROM service_site WHERE code = sc), acq, cost, res, life, acc, true
FROM (VALUES
 ('PMP-GOM-01','Pompe centrifuge principale Goma','PRODUCTION','GOM','2022-03-15'::date, 45000000::numeric, 5000000::numeric, 15, '2410'),
 ('RES-KAR-01','Réservoir Karisimbi 500 m³','RESERVOIR','KAR','2021-07-01'::date, 32000000::numeric, 4000000::numeric, 25, '2410'),
 ('RESEAU-KAT','Tronçon réseau Katindo 2 km','RESEAU','KAT','2023-01-10'::date, 18000000::numeric, 2000000::numeric, 20, '2410'),
 ('VEH-001','Camionnette de service','VEHICULE',NULL,'2024-05-20'::date, 28000000::numeric, 3000000::numeric, 8, '2450'),
 ('INFO-001','Serveur et postes comptables','INFORMATIQUE',NULL,'2024-09-01'::date, 6500000::numeric, 500000::numeric, 5, '2450'),
 ('CPT-KES-01','Compteurs volumétriques Keshero (lot)','COMPTEUR','KES','2023-11-15'::date, 4200000::numeric, 300000::numeric, 10, '2410'),
 ('BAT-GOM','Bâtiment siège Goma','BATIMENT','GOM','2019-01-01'::date, 120000000::numeric, 20000000::numeric, 40, '2410'),
 ('PMP-AER-01','Pompe Aéroport','PRODUCTION','AER','2024-02-10'::date, 38000000::numeric, 4000000::numeric, 15, '2410')
) AS v(code, label, cat, sc, acq, cost, res, life, acc)
WHERE (SELECT count(*) FROM accounting_asset) < 3;

-- 3. Supplier invoices (accounting_supplier_invoice)
INSERT INTO accounting_supplier_invoice (supplier_id, number, invoice_date, due_date, account_code, label, amount_ht, vat_amount, total, paid_amount, reference, created_by)
SELECT (SELECT id FROM accounting_supplier WHERE code = sc), num, idate, ddate, acc, lbl, ht, vat, ht+vat, paid, ref, (SELECT id FROM app_user WHERE username='admin')
FROM (VALUES
 ('VIRUNGA-EN','VIR-2026-089','2026-09-30'::date,'2026-10-30'::date,'6050','Électricité pompage septembre', 3900000::numeric, 624000::numeric, 3900000::numeric, 'PO-VIR-09'),
 ('VIRUNGA-EN','VIR-2026-101','2026-10-31'::date,'2026-11-30'::date,'6050','Électricité pompage octobre', 4200000::numeric, 672000::numeric, 4200000::numeric, 'PO-VIR-10'),
 ('VIRUNGA-EN','VIR-2026-118','2026-11-30'::date,'2026-12-30'::date,'6050','Électricité pompage novembre', 4450000::numeric, 712000::numeric, 0::numeric, 'PO-VIR-11'),
 ('KIVU-CHEM','KCH-2026-055','2026-09-15'::date,'2026-10-15'::date,'6010','Chlore et coagulants T3', 2300000::numeric, 368000::numeric, 2300000::numeric, 'BC-2026-033'),
 ('KIVU-CHEM','KCH-2026-071','2026-11-10'::date,'2026-12-10'::date,'6010','Chlore et coagulants novembre', 1850000::numeric, 296000::numeric, 900000::numeric, 'BC-2026-041'),
 ('HYDRO-MEC','HM-2026-014','2026-10-05'::date,'2026-11-05'::date,'6110','Réparation pompe Karisimbi', 950000::numeric, 152000::numeric, 0::numeric, 'OT-2026-018'),
 ('HYDRO-MEC','HM-2026-022','2026-11-20'::date,'2026-12-20'::date,'6110','Maintenance réseau Katindo', 720000::numeric, 115200::numeric, 0::numeric, 'OT-2026-022'),
 ('SOTRAKIN','STR-2026-031','2026-10-12'::date,'2026-11-12'::date,'6135','Transport produits octobre', 320000::numeric, 51200::numeric, 320000::numeric, 'BL-2026-099')
) AS v(sc, num, idate, ddate, acc, lbl, ht, vat, paid, ref)
WHERE num IS NOT NULL
  AND (SELECT count(*) FROM accounting_supplier_invoice) < 3;

-- 4. Supplier payments
INSERT INTO accounting_supplier_payment (invoice_id, business_date, amount, method, reference, created_by)
SELECT si.id, pdate, amt, meth, ref, (SELECT id FROM app_user WHERE username='admin')
FROM accounting_supplier_invoice si
JOIN (VALUES
 ('VIR-2026-089','2026-10-28'::date, 3900000::numeric+624000::numeric, 'VIREMENT','VIR-PMT-089'),
 ('KCH-2026-055','2026-10-14'::date, 2300000::numeric+368000::numeric, 'VIREMENT','KCH-PMT-055'),
 ('STR-2026-031','2026-11-10'::date, 320000::numeric+51200::numeric, 'ESPECES','STR-PMT-031')
) AS p(num, pdate, amt, meth, ref) ON si.number = p.num
WHERE (SELECT count(*) FROM accounting_supplier_payment) < 3;

-- 5. Budget (accounting_budget) for 2026
INSERT INTO accounting_budget (budget_year, account_code, annual_amount)
SELECT 2026, code, amt FROM (VALUES
 ('6010', 24000000::numeric), ('6050', 52000000::numeric), ('6110', 9000000::numeric),
 ('6130', 7200000::numeric), ('6135', 3600000::numeric), ('6210', 78000000::numeric),
 ('6310', 5400000::numeric), ('6410', 2400000::numeric), ('6610', 2400000::numeric),
 ('7010', 0::numeric)
) AS v(code, amt)
ON CONFLICT (budget_year, account_code) DO NOTHING;

-- 6. Deposits (accounting_deposit)
INSERT INTO accounting_deposit (site_id, business_date, amount, bank, reference, deposited_by)
SELECT (SELECT id FROM service_site WHERE code = sc), d, amt, bank, ref, (SELECT id FROM app_user WHERE username='finance')
FROM (VALUES
 ('GOM','2026-10-31'::date, 12500000::numeric, 'Rawbank Goma', 'DEP-2026-10-GOM'),
 ('KES','2026-10-31'::date, 4200000::numeric, 'Equity Bank Keshero', 'DEP-2026-10-KES'),
 ('GOM','2026-11-30'::date, 14800000::numeric, 'Rawbank Goma', 'DEP-2026-11-GOM'),
 ('KAT','2026-11-30'::date, 3100000::numeric, 'BCDC Katindo', 'DEP-2026-11-KAT')
) AS v(sc, d, amt, bank, ref)
WHERE (SELECT count(*) FROM accounting_deposit) = 0;

-- 7. Manual OD entries (accounting_entry + lines)
WITH e1 AS (
  INSERT INTO accounting_entry (business_date, journal, document, label, created_by)
  SELECT '2026-10-15'::date, 'OD', 'OD-2026-001', 'Régularisation amortissement octobre', (SELECT id FROM app_user WHERE username='admin')
  WHERE (SELECT count(*) FROM accounting_entry) = 0
  RETURNING id
)
INSERT INTO accounting_entry_line (entry_id, position, account_code, label, debit, credit)
SELECT id, pos, code, lbl, db, cr FROM e1 CROSS JOIN (VALUES
 (1,'6810','Dotation octobre', 850000::numeric, 0::numeric),
 (2,'2810','Amortissements cumulés', 0::numeric, 850000::numeric)
) AS v(pos, code, lbl, db, cr);

WITH e2 AS (
  INSERT INTO accounting_entry (business_date, journal, document, label, created_by)
  SELECT '2026-11-15'::date, 'OD', 'OD-2026-002', 'A-nouveau cautions abonnés', (SELECT id FROM app_user WHERE username='admin')
  WHERE (SELECT count(*) FROM accounting_entry WHERE document='OD-2026-002') = 0
    AND (SELECT count(*) FROM accounting_entry) > 0
  RETURNING id
)
INSERT INTO accounting_entry_line (entry_id, position, account_code, label, debit, credit)
SELECT id, pos, code, lbl, db, cr FROM e2 CROSS JOIN (VALUES
 (1,'5710','Caisse', 1200000::numeric, 0::numeric),
 (2,'4810','Cautions reçues', 0::numeric, 1200000::numeric)
) AS v(pos, code, lbl, db, cr);

WITH e3 AS (
  INSERT INTO accounting_entry (business_date, journal, document, label, created_by)
  SELECT '2026-12-01'::date, 'OD', 'OD-2026-003', 'Correction écriture fournisseur', (SELECT id FROM app_user WHERE username='admin')
  WHERE (SELECT count(*) FROM accounting_entry WHERE document='OD-2026-003') = 0
  RETURNING id
)
INSERT INTO accounting_entry_line (entry_id, position, account_code, label, debit, credit)
SELECT id, pos, code, lbl, db, cr FROM e3 CROSS JOIN (VALUES
 (1,'4010','Fournisseurs', 450000::numeric, 0::numeric),
 (2,'5210','Banque', 0::numeric, 450000::numeric)
) AS v(pos, code, lbl, db, cr);

-- 8. Close a past period (accounting_period)
INSERT INTO accounting_period (period_year, period_month, closed_by, note)
SELECT 2026, 10, (SELECT id FROM app_user WHERE username='admin'), 'Clôture mensuelle octobre 2026'
WHERE (SELECT count(*) FROM accounting_period) = 0
ON CONFLICT (period_year, period_month) DO NOTHING;

-- 9. Penalties for unpaid invoices
INSERT INTO accounting_penalty (invoice_id, subscriber_id, site_id, period_year, period_month, rate, amount, applied_by)
SELECT i.id, i.subscriber_id, i.site_id, 2026, 12, 2::numeric,
       round((i.total - i.paid_amount) * 0.02, 2), (SELECT id FROM app_user WHERE username='admin')
FROM invoice i
WHERE i.status IN ('IMPAYEE','PARTIELLE') AND i.total > i.paid_amount
  AND NOT EXISTS (SELECT 1 FROM accounting_penalty p WHERE p.invoice_id = i.id)
LIMIT 4;

-- 10. Bornes weekly collecte (borne_weekly_collecte)
INSERT INTO borne_weekly_collecte (subscriber_id, period_year, period_month, week, current_index, collected_on, collected_by)
SELECT s.id, 2026, 12, w, idx, ('2026-12-' || (w*7-2))::date, (SELECT id FROM app_user WHERE username='caisse.csp')
FROM subscriber s
CROSS JOIN (VALUES (2, 1250::numeric), (3, 1320::numeric)) AS v(w, idx)
WHERE s.category = 'BORNE_FONTAINE'
  AND NOT EXISTS (SELECT 1 FROM borne_weekly_collecte b WHERE b.subscriber_id = s.id AND b.period_year=2026 AND b.period_month=12 AND b.week = v.w)
LIMIT 26;

-- 11. Collaboration approvals
INSERT INTO approval_request (title, detail, created_by, status)
SELECT t, d, (SELECT id FROM app_user WHERE username='finance'), st
FROM (VALUES
 ('Achat pompe de secours','Demande d''achat d''une pompe de secours pour le site de Katindo.', 'PENDING'),
 ('Hausse tarifaire 2027','Proposition de révision des tarifs pour l''exercice 2027.', 'APPROVED'),
 ('Recrutement agent de caisse','Création d''un poste de caissier pour le site de Ndosho.', 'REJECTED')
) AS v(t, d, st)
WHERE (SELECT count(*) FROM approval_request) = 0;

-- 12. Collaboration messages
INSERT INTO app_message (sender_id, recipient_id, body)
SELECT (SELECT id FROM app_user WHERE username='finance'),
       (SELECT id FROM app_user WHERE username='chef.goma'),
       'Merci de valider les encaissements de novembre avant la clôture.'
WHERE (SELECT count(*) FROM app_message) = 0;

INSERT INTO app_message (sender_id, recipient_id, body)
SELECT (SELECT id FROM app_user WHERE username='chef.goma'),
       (SELECT id FROM app_user WHERE username='finance'),
       'Validation effectuée, les versements sont à jour.'
WHERE (SELECT count(*) FROM app_message) = 0;
