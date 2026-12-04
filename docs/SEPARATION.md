# Separating the two systems — step by step

The project now holds two independent front-ends and one shared API:

| | Billing (water) | Accounting |
| --- | --- | --- |
| Front-end | `facturation/` | `comptabilite/` |
| Dev address | http://localhost:5173 | http://localhost:5174 |
| API process | `server/` on port 8080 (default profile) | `server/` on port 8081 (`accounting` profile) |
| Session cookie | `REGIDESO_SESSION` | `REGIDESO_ACCOUNTING_SESSION` |
| Google return URI | `GOOGLE_REDIRECT_URI` (`…:5173/api/auth/google/callback`) | `GOOGLE_REDIRECT_URI_ACCOUNTING` (`…:5174/api/auth/google/callback`) |
| Password reset link | `APP_PUBLIC_URL` | `APP_ACCOUNTING_URL` |

What stays shared, and why:

- `server/` — one Spring Boot code base, run twice (two processes, two cookies,
  two ports). Accounting reads the invoices and receipts produced by billing,
  so one storage location is needed.
- `.pgdata/` — one PostgreSQL database on port 55432.
- `scripts/` — database, backup and logo tools used by both.

---

## Step 1 — freeze the billing side

Work only in `comptabilite/` (and, when a change is shared, in `server/`).
Nothing under `facturation/` should change while you develop accounting.

## Step 2 — check each front-end builds on its own

```bash
cd facturation  && npm install && npm run typecheck && npm run build
cd ../comptabilite && npm install && npm run typecheck && npm run build
```

Both must finish with exit code 0. Each folder has its own `package.json`,
dependencies and `dist/`; nothing is imported from the other folder.

## Step 3 — start the database

```bash
./scripts/db-dev.sh start      # first run creates .pgdata
./scripts/db-dev.sh status     # must say the cluster is running
```

## Step 4 — start billing (terminal 1 and 2)

```bash
# terminal 1
cd server && mvn spring-boot:run                 # API http://127.0.0.1:8080

# terminal 2
cd facturation && npm run dev                    # UI http://localhost:5173
```

## Step 5 — start accounting as its own system (terminal 3)

```bash
./scripts/accounting.sh
```

It starts the API on 8081 with the `accounting` profile (own port, own session
cookie), then the UI on 5174 pointing at it. Log: `accounting-api.log`.

Manual equivalent:

```bash
cd server && ACCOUNTING_PORT=8081 SPRING_PROFILES_ACTIVE=accounting mvn spring-boot:run
cd comptabilite && REGIDESO_API=http://127.0.0.1:8081 npm run dev
```

## Step 6 — prove the sessions are separate

```bash
curl -s -i -X POST http://localhost:5173/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"Admin@2026"}' | grep -i set-cookie
# set-cookie: REGIDESO_SESSION=…

curl -s -i -X POST http://localhost:5174/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"Admin@2026"}' | grep -i set-cookie
# set-cookie: REGIDESO_ACCOUNTING_SESSION=…
```

Then sign in on one side and reload the other: it must still ask for a login.

## Step 7 — keep settings per system

`server/` reads `../.env`. When both instances run from `server/`, they share it.
That is intended for the database and mail settings.

If you later copy the API to give accounting its own machine, put a `.env` next
to that copy and set at least:

```properties
APP_PUBLIC_URL=http://<host>:5173
APP_ACCOUNTING_URL=http://<host>:5174
APP_SECRET_KEY=<same key on both, or sessions/2FA secrets will not decrypt>
DB_URL=jdbc:postgresql://<db host>:55432/regideso
```

Do not use the same session cookie name for both processes; the `accounting`
profile already sets `REGIDESO_ACCOUNTING_SESSION`.

## Step 8 — Google sign-in (only if you use it)

1. Google Cloud Console → Credentials → OAuth client (Web application).
2. Authorised redirect URIs, both on the same client:
   - `http://127.0.0.1:5173/api/auth/google/callback`
   - `http://127.0.0.1:5174/api/auth/google/callback`
3. In `.env`:

```properties
GOOGLE_CLIENT_ID=…
GOOGLE_CLIENT_SECRET=…
GOOGLE_REDIRECT_URI=http://127.0.0.1:5173/api/auth/google/callback
GOOGLE_REDIRECT_URI_ACCOUNTING=http://127.0.0.1:5174/api/auth/google/callback
```

4. Restart both API processes. The Google button appears on both logins; an
   accounting sign-in returns to 5174, a billing sign-in returns to 5173.

## Step 9 — backups

One command covers both systems, because they share one database:

```bash
bash scripts/backup.sh
bash scripts/backup.sh --verify
```

Keep `secrets/backup.key` and `APP_SECRET_KEY` off the machine (see
`docs/RESTAURATION.md`).

---

## Step 10 — take one system out

### Remove accounting from this project

```bash
rm -rf comptabilite scripts/accounting.sh
```

Keep `facturation/`, `server/`, `scripts/`, `.env`, `.pgdata/`.
Billing keeps working on 5173 + 8080; the accounting endpoints in `server/`
stay available but unused.

### Remove billing from this project

```bash
rm -rf facturation
```

Keep `comptabilite/`, `server/`, `scripts/`, `.env`, `.pgdata/`.
Accounting keeps working on 5174 + 8081. If billing is gone for good, also set
`DEMO_DATA=false` and stop billing on 8080.

### Move accounting to another computer

Copy these together — they must travel as one set:

```
comptabilite/
server/
scripts/accounting.sh
.env                       (or server/.env with the keys from step 7)
docs/
```

Then on the new machine:

```bash
cd comptabilite && npm install
cd server && mvn -DskipTests package
./scripts/accounting.sh
```

Move the database either with a plain `pg_dump`/`pg_restore` or with the
encrypted dump from `scripts/backup.sh` and `secrets/backup.key`.

### Move billing to another computer

Same procedure, replacing `comptabilite/` with `facturation/` and using
`mvn spring-boot:run` on 8080 + `npm run dev` in `facturation/`.

---

## Checklist after any change

- [ ] `npm run typecheck` and `npm run build` pass in the front-end you touched
- [ ] `mvn compile` passes in `server/`
- [ ] `curl -s http://127.0.0.1:8080/api/health` → `{"status":"ok"}`
- [ ] `curl -s http://127.0.0.1:8081/api/health` → `{"status":"ok"}` (accounting running)
- [ ] the two login responses set `REGIDESO_SESSION` and `REGIDESO_ACCOUNTING_SESSION`
- [ ] signing in on one side does not open the other
- [ ] `bash scripts/backup.sh --verify` succeeds
