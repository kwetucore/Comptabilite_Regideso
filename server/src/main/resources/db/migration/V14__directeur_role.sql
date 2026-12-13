-- Nouveau rôle « Directeur » : responsable de l'ensemble de la REGIDESO.
alter table app_user drop constraint if exists app_user_role;

alter table app_user add constraint app_user_role check (role in (
  'ADMIN', 'DIRECTEUR', 'CAISSIER', 'CHEF_SITE', 'CHEF_RECETTES', 'FINANCE', 'COORDINATEUR_FINANCE'));
