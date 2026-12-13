-- Permet l'ajout de nouvelles catégories de dépenses (saisie libre),
-- sous réserve de la validation côté application par les rôles habilités.
alter table accounting_expense drop constraint if exists accounting_expense_category;