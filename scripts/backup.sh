#!/usr/bin/env bash
#
# Sauvegarde chiffrée de la base REGIDESO.
#
#   bash scripts/backup.sh              # sauvegarde + vérification
#   bash scripts/backup.sh --verify     # vérifie la dernière sauvegarde
#
# Le fichier produit est illisible sans la clé : la clé doit être conservée
# ailleurs que sur le serveur (coffre, clé USB au bureau du chef de centre).
# Une sauvegarde sans copie hors site ne protège pas d'un incendie.

set -euo pipefail

BASE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${BACKUP_DIR:-$BASE_DIR/backups}"
KEY_FILE="${BACKUP_KEY_FILE:-$BASE_DIR/secrets/backup.key}"
RETAIN_DAYS="${BACKUP_RETAIN_DAYS:-30}"

export PGHOST="${PGHOST:-127.0.0.1}"
export PGPORT="${PGPORT:-55432}"
export PGUSER="${PGUSER:-regideso}"
export PGDATABASE="${PGDATABASE:-regideso}"
export PGPASSWORD="${PGPASSWORD:-regideso}"

mkdir -p "$OUT_DIR" "$(dirname "$KEY_FILE")"

if [ "${1:-}" = "--verify" ]; then
  LATEST="$(ls -1t "$OUT_DIR"/regideso-*.dump.enc 2>/dev/null | head -1 || true)"
  if [ -z "$LATEST" ]; then
    echo "Aucune sauvegarde à vérifier dans $OUT_DIR" >&2
    exit 1
  fi
  echo "Vérification de $LATEST"
  openssl enc -d -aes-256-cbc -pbkdf2 -in "$LATEST" -pass "file:$KEY_FILE" \
    | pg_restore --list > /dev/null
  echo "Sauvegarde lisible et complète."
  exit 0
fi

if [ ! -f "$KEY_FILE" ]; then
  openssl rand -base64 48 > "$KEY_FILE"
  chmod 600 "$KEY_FILE" 2>/dev/null || true
  echo "Nouvelle clé de sauvegarde créée : $KEY_FILE"
  echo "Copiez-la hors du serveur avant de poursuivre."
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
PLAIN="$OUT_DIR/regideso-$STAMP.dump"
SEALED="$PLAIN.enc"

echo "Export de la base $PGDATABASE…"
pg_dump --format=custom --compress=9 --file="$PLAIN" "$PGDATABASE"

openssl enc -aes-256-cbc -pbkdf2 -salt -in "$PLAIN" -out "$SEALED" -pass "file:$KEY_FILE"
rm -f "$PLAIN"

if command -v sha256sum > /dev/null 2>&1; then
  sha256sum "$SEALED" > "$SEALED.sha256"
else
  shasum -a 256 "$SEALED" > "$SEALED.sha256"
fi

# Contrôle immédiat : une sauvegarde jamais relue n'est pas une sauvegarde.
openssl enc -d -aes-256-cbc -pbkdf2 -in "$SEALED" -pass "file:$KEY_FILE" \
  | pg_restore --list > /dev/null
echo "Contrôle de lecture : OK"

find "$OUT_DIR" -name 'regideso-*.dump.enc' -type f -mtime "+$RETAIN_DAYS" -delete
find "$OUT_DIR" -name 'regideso-*.dump.enc.sha256' -type f -mtime "+$RETAIN_DAYS" -delete

echo "Sauvegarde terminée : $SEALED"
echo "Taille : $(du -h "$SEALED" | cut -f1) — rétention : $RETAIN_DAYS jours"
