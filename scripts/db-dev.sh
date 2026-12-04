#!/usr/bin/env bash
# Base de données de développement REGIDESO.
#
# Crée un cluster PostgreSQL local au projet (.pgdata) sur le port 55432.
# Le serveur PostgreSQL déjà installé sur la machine n'est ni utilisé ni modifié :
# son mot de passe administrateur reste inconnu du projet.
#
#   ./scripts/db-dev.sh start     démarre le cluster (et le crée au premier lancement)
#   ./scripts/db-dev.sh stop      arrête le cluster
#   ./scripts/db-dev.sh status    état du cluster
#   ./scripts/db-dev.sh psql      ouvre une session psql
#   ./scripts/db-dev.sh reset     supprime toutes les données et recrée la base

set -euo pipefail

PORT="${REGIDESO_DB_PORT:-55432}"
PG_BIN="${PG_BIN:-/c/Program Files/PostgreSQL/17/bin}"
[ -d "$PG_BIN" ] || PG_BIN="$(dirname "$(command -v pg_ctl)")"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="$ROOT/.pgdata"
LOG="$DATA/server.log"
DB="regideso"
USER="regideso"

start() {
  if [ ! -d "$DATA" ]; then
    echo "Création du cluster dans $DATA"
    "$PG_BIN/initdb" -D "$DATA" -U "$USER" --auth=trust --encoding=UTF8 --locale=C >/dev/null
  fi

  if "$PG_BIN/pg_ctl" -D "$DATA" status >/dev/null 2>&1; then
    echo "Le cluster tourne déjà sur le port $PORT."
  else
    # Sous Git Bash, `pg_ctl -w` garde le terminal ouvert : on démarre en
    # arrière-plan puis on interroge le serveur nous-mêmes.
    "$PG_BIN/pg_ctl" -D "$DATA" -l "$LOG" -o "-p $PORT -h 127.0.0.1" start </dev/null >>"$LOG" 2>&1 &
    disown || true

    for _ in $(seq 1 60); do
      if "$PG_BIN/pg_isready" -h 127.0.0.1 -p "$PORT" >/dev/null 2>&1; then
        echo "Cluster démarré sur 127.0.0.1:$PORT"
        break
      fi
      sleep 1
    done

    if ! "$PG_BIN/pg_isready" -h 127.0.0.1 -p "$PORT" >/dev/null 2>&1; then
      echo "Le cluster n'a pas démarré. Journal : $LOG" >&2
      exit 1
    fi
  fi

  if ! "$PG_BIN/psql" -h 127.0.0.1 -p "$PORT" -U "$USER" -d postgres -tAc \
      "select 1 from pg_database where datname='$DB'" | grep -q 1; then
    "$PG_BIN/createdb" -h 127.0.0.1 -p "$PORT" -U "$USER" "$DB"
    echo "Base « $DB » créée."
  fi
}

stop() {
  "$PG_BIN/pg_ctl" -D "$DATA" -m fast stop >/dev/null 2>&1 && echo "Cluster arrêté." || echo "Cluster déjà arrêté."
}

status() {
  "$PG_BIN/pg_ctl" -D "$DATA" status || true
}

case "${1:-start}" in
  start) start ;;
  stop) stop ;;
  status) status ;;
  psql) exec "$PG_BIN/psql" -h 127.0.0.1 -p "$PORT" -U "$USER" -d "$DB" ;;
  reset)
    stop
    rm -rf "$DATA"
    start
    echo "Base réinitialisée. Relancez l'API pour rejouer les migrations."
    ;;
  *)
    echo "Usage : $0 {start|stop|status|psql|reset}" >&2
    exit 1
    ;;
esac
