-- Identifiant de connexion : en plus du nom d'utilisateur, chaque compte peut
-- se connecter avec son adresse courriel. Les comptes de départ créés avant
-- cette migration n'en avaient pas : on en attribue une pour que la
-- réinitialisation du mot de passe par courriel fonctionne. Les comptes
-- ouverts ensuite reçoivent leur adresse au moment de leur création.
--
-- Seuls les comptes du jeu de départ sont concernés : aucune adresse n'est
-- inventée pour un compte créé par l'administration.
update app_user
set email = 'badagaclass@gmail.com'
where username = 'admin'
  and (email is null or btrim(email) = '');

update app_user
set email = lower(username) || '@regideso.cd'
where username in ('chef.goma', 'caisse.goma', 'caisse.keshero', 'recettes', 'finance')
  and (email is null or btrim(email) = '');
