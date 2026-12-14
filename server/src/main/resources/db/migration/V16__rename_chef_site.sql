-- Renommer le rôle « Chef de site » en « Chef d'agence ».
alter table app_user drop constraint if exists app_user_role;

update app_user set role = 'CHEF_AGENCE' where role = 'CHEF_SITE';

alter table app_user add constraint app_user_role check (role in (
  'ADMIN', 'DIRECTEUR', 'CAISSIER', 'CHEF_AGENCE', 'CHEF_RECETTES', 'FINANCE', 'COORDINATEUR_FINANCE'));
