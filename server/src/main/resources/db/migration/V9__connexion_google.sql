-- Connexion avec un compte Google : l'identifiant unique Google (« sub ») est
-- conservé sur la fiche de l'agent. Le lien n'est créé qu'à la première
-- connexion Google réussie sur une adresse déjà enregistrée dans app_user.
-- Aucun compte n'est créé automatiquement depuis Google.
alter table app_user add column google_sub varchar(64);

create unique index app_user_google_sub_idx on app_user (google_sub)
  where google_sub is not null;
