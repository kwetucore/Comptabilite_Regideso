-- Réglages d'exploitation modifiables depuis l'application.
--
-- Le compte expéditeur des courriels de service (invitation, réinitialisation)
-- se règle ici : le mot de passe d'application Gmail y est conservé chiffré
-- (AES-256-GCM, clé APP_SECRET_KEY ou secrets/app.key), jamais en clair.
create table app_setting (
  key        varchar(60) primary key,
  value      text,
  updated_at timestamptz not null default now()
);

-- Réinitialisation : au lien à jeton s'ajoute un code à six chiffres, plus
-- court à recopier depuis un téléphone. Seul le condensat SHA-256 du code est
-- conservé ; cinq essais au maximum par demande.
alter table password_reset
  add column code_hash varchar(64),
  add column attempts  int not null default 0;
