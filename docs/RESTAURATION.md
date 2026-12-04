# Sauvegarde et restauration

La base contient les relevés, les factures et les encaissements : c'est la
comptabilité de l'eau vendue. Une sauvegarde qui n'a jamais été relue n'est pas
une sauvegarde ; ce document décrit la marche à suivre, à faire et à refaire.

## Ce qui est sauvegardé

| Élément | Où | Fréquence |
| --- | --- | --- |
| Base PostgreSQL (toutes les tables) | `backups/regideso-AAAAMMJJ-HHMMSS.dump.enc` | chaque jour |
| Clé de déchiffrement | `secrets/backup.key` puis copie hors site | créée une fois |
| Clé AES des secrets TOTP | `APP_SECRET_KEY` ou `secrets/app.key` | créée une fois |
| Code de l'application | dépôt Git ou archive datée | à chaque version |

Sans la clé et sans le code, une sauvegarde ne suffit pas à redémarrer le
service.

## Sauvegarde quotidienne

```bash
bash scripts/backup.sh            # export + chiffrement + contrôle de lecture
bash scripts/backup.sh --verify   # relit la dernière sauvegarde
```

Le script :

1. exporte la base au format `custom` de `pg_dump` (restauration sélective) ;
2. chiffre le fichier en AES-256 (PBKDF2) avec `secrets/backup.key` ;
3. relit le fichier pour vérifier qu'il est complet ;
4. supprime les sauvegardes de plus de 30 jours (`BACKUP_RETAIN_DAYS`).

Planification sous Windows (Planificateur de tâches, chaque jour à 21 h 30) :

```
Programme : C:\Program Files\Git\bin\bash.exe
Arguments : -lc "cd /c/Users/<compte>/Desktop/Regideso && bash scripts/backup.sh"
```

Sous Linux, une entrée `cron` :

```
30 21 * * *  cd /opt/regideso && bash scripts/backup.sh >> backups/backup.log 2>&1
```

## Copie hors site

La sauvegarde doit quitter la machine : disque externe au bureau du chef de
centre, ou envoi chiffré vers un espace de stockage de la direction. Le fichier
`.enc` peut circuler sans risque, **la clé jamais avec lui**.

À vérifier chaque mois : la sauvegarde de la veille s'ouvre avec la clé et la
liste des tables du mois dernier est lisible.

## Restauration complète

Arrêter l'application, puis :

```bash
# 1. Déchiffrer dans un fichier temporaire
openssl enc -d -aes-256-cbc -pbkdf2 \
  -in backups/regideso-20261120-213000.dump.enc \
  -out /tmp/regideso.dump -pass file:secrets/backup.key

# 2. Contrôler le contenu avant d'écraser quoi que ce soit
pg_restore --list /tmp/regideso.dump | head -20

# 3. Créer une base neuve et restaurer dedans
createdb -h 127.0.0.1 -p 55432 -U regideso regideso_restaure
pg_restore -h 127.0.0.1 -p 55432 -U regideso -d regideso_restaure \
  --no-owner --no-privileges /tmp/regideso.dump

# 4. Contrôler les totaux avant de basculer
psql -h 127.0.0.1 -p 55432 -U regideso -d regideso_restaure -c \
  "select count(*) as factures, sum(total) as total_facture from invoice;"
psql -h 127.0.0.1 -p 55432 -U regideso -d regideso_restaure -c \
  "select count(*) as encaissements, sum(amount) as total from payment where cancelled_at is null;"
```

Si les totaux correspondent au dernier état connu, renommer l'ancienne base et
mettre la restaurée à la place :

```sql
alter database regideso rename to regideso_avant_restauration;
alter database regideso_restaure rename to regideso;
```

Puis redémarrer l'application. Les migrations Flyway ne rejouent rien : la table
`flyway_schema_history` est dans la sauvegarde.

## Restauration d'une seule table

Le format `custom` permet d'extraire une table sans toucher au reste :

```bash
pg_restore -h 127.0.0.1 -p 55432 -U regideso -d regideso \
  --data-only --table=payment /tmp/regideso.dump
```

## Après une restauration

1. Vérifier la connexion avec un compte de caisse.
2. Contrôler le journal d'audit (Administration → Journal) : les dernières
   lignes doivent précéder l'incident.
3. Émettre une sauvegarde immédiate de la base restaurée, datée.
4. Noter l'incident : date, cause, durée, données perdues, décision prise.
