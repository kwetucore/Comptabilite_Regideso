#!/usr/bin/env bash
# Démarre la comptabilité comme un système à part de la facturation.
#
#   ./scripts/accounting.sh
#
# - API dédiée sur http://127.0.0.1:8081 (profil « accounting ») : cookie de
#   session distinct, retour Google distinct ; l'application de facturation
#   garde son API sur 8080, inchangée.
# - Interface sur http://127.0.0.1:5174.
# Même base PostgreSQL : la comptabilité lit les factures et les encaissements.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
api_port="${ACCOUNTING_PORT:-8081}"
log="$root/accounting-api.log"

echo "API comptable : http://127.0.0.1:${api_port}  (journal : ${log})"
echo "Interface     : http://127.0.0.1:5174"
echo

(
  cd "$root/server"
  ACCOUNTING_PORT="$api_port" SPRING_PROFILES_ACTIVE=accounting \
    mvn spring-boot:run >"$log" 2>&1
) &
api_pid=$!
trap 'kill "$api_pid" 2>/dev/null || true' EXIT

cd "$root/comptabilite"
REGIDESO_API="http://127.0.0.1:${api_port}" npm run dev
