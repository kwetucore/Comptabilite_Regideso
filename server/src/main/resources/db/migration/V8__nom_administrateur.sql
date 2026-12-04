-- Nom du titulaire du compte administrateur système (compte « admin »).
-- Ne touche que la valeur par défaut du jeu de données initial : un nom déjà
-- personnalisé par l'exploitant est conservé.
update app_user
set full_name = 'Badaga Steven'
where username = 'admin'
  and full_name = 'Administrateur du système';
