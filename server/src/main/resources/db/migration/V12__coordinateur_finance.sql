-- Nouveau rôle « Coordinateur de finance » : il partage le rang
-- d'approbation de Finance et accède à la comptabilité comme les autres
-- rôles financiers.

alter table app_user drop constraint app_user_role;

alter table app_user add constraint app_user_role check (role in (
  'ADMIN', 'CAISSIER', 'CHEF_SITE', 'CHEF_RECETTES', 'FINANCE', 'COORDINATEUR_FINANCE'));
