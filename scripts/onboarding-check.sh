#!/usr/bin/env bash
# Runs the "Quick start without Docker" path of docs/ONBOARDING.md end to end,
# without prompts, and fails on the first step that breaks:
#   create the local role and database -> copy the env templates (only if
#   missing) -> npm ci both packages -> migrate -> seed the two local test
#   accounts -> root `npm run dev` -> backend /health -> frontend /login ->
#   sign in with a seeded account through the frontend's /api rewrite.
# CI runs it in .github/workflows/onboarding.yml so the guide cannot rot
# (audit NB-075, NB-076, NB-165, NB-175). Developers can run it too.
#
# Local only. It refuses any DATABASE_URL host but localhost, never edits an
# existing backend/.env or frontend-next/.env.local, and stops every server it
# started on exit. The values it needs come from the environment (exported
# values win over the .env files, which dotenv and Next.js both respect):
#   PSQL_ADMIN      command that runs psql as a database superuser
#                   (default: "sudo -u postgres psql"; set to "" to skip
#                   creating the role and database because they exist)
#   PGPORT          local Postgres port (default 5432)
#   BACKEND_PORT    default 3001; FRONTEND_PORT is fixed at 3002 by the
#                   frontend's `npm run dev` script.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PSQL_ADMIN="${PSQL_ADMIN-sudo -u postgres psql}"
PGPORT="${PGPORT:-5432}"
BACKEND_PORT="${BACKEND_PORT:-3001}"
FRONTEND_PORT=3002
LOG_DIR="${ONBOARDING_LOG_DIR:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}/nodbusiness-onboarding-check}"
mkdir -p "$LOG_DIR"

step() { printf '\n== %s\n' "$*"; }
fail() { printf '::error::%s\n' "$*" >&2; exit 1; }

DEV_PID=""
cleanup() {
  if [ -n "$DEV_PID" ] && kill -0 "$DEV_PID" 2>/dev/null; then
    # Ctrl+C for the whole `npm run dev` process group; scripts/dev.mjs then
    # stops both servers.
    kill -INT -- "-$DEV_PID" 2>/dev/null || true
    for _ in $(seq 1 20); do kill -0 "$DEV_PID" 2>/dev/null || break; sleep 1; done
    kill -KILL -- "-$DEV_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

wait_for() { # url, seconds
  local url="$1" deadline=$((SECONDS + $2))
  until curl -fsS -o /dev/null --max-time 60 "$url" 2>/dev/null; do
    if [ -n "$DEV_PID" ] && ! kill -0 "$DEV_PID" 2>/dev/null; then
      tail -n 60 "$LOG_DIR/dev.log" >&2 || true
      fail "the dev servers exited before $url answered"
    fi
    [ "$SECONDS" -lt "$deadline" ] || { tail -n 60 "$LOG_DIR/dev.log" >&2 || true; fail "timed out waiting for $url"; }
    sleep 2
  done
}

# The documented local credentials (docs/ONBOARDING.md, docker-compose.yml).
export DATABASE_URL="postgresql://nodbusiness:nodbusiness_dev@localhost:${PGPORT}/nodbusiness"
export NODE_ENV=development
export PORT="$BACKEND_PORT"
export FRONTEND_URL="http://localhost:${FRONTEND_PORT}"
export NEXT_PUBLIC_API_BASE_URL="http://localhost:${BACKEND_PORT}"
# One-off values; never printed.
JWT_SECRET="$(openssl rand -hex 32)"; export JWT_SECRET
E2E_TEST_PASSWORD="$(openssl rand -hex 16)"; export E2E_TEST_PASSWORD
E2E_ADMIN_PASSWORD="$(openssl rand -hex 16)"; export E2E_ADMIN_PASSWORD
export ALLOW_E2E_SEED=1

step "1. Create the local role and database"
if [ -n "$PSQL_ADMIN" ]; then
  $PSQL_ADMIN -p "$PGPORT" -v ON_ERROR_STOP=1 -c "CREATE USER nodbusiness WITH PASSWORD 'nodbusiness_dev';"
  $PSQL_ADMIN -p "$PGPORT" -v ON_ERROR_STOP=1 -c "CREATE DATABASE nodbusiness OWNER nodbusiness;"
else
  echo "PSQL_ADMIN is empty: using an existing nodbusiness role and database"
fi

step "2. Environment files from the templates (existing files are kept)"
[ -f "$ROOT/backend/.env" ] || cp "$ROOT/backend/.env.example" "$ROOT/backend/.env"
[ -f "$ROOT/frontend-next/.env.local" ] || cp "$ROOT/frontend-next/.env.local.example" "$ROOT/frontend-next/.env.local"

step "3. Install dependencies (npm run install:all)"
(cd "$ROOT" && npm run install:all)

step "4. Migrations (cd backend && npm run migrate)"
(cd "$ROOT/backend" && npm run migrate) > "$LOG_DIR/migrate.log" 2>&1 || { tail -n 40 "$LOG_DIR/migrate.log" >&2; fail "npm run migrate failed"; }
grep -E "migration\(s\) applied" "$LOG_DIR/migrate.log" || true

step "5. Seed the local test accounts (cd backend && npm run seed:e2e)"
(cd "$ROOT/backend" && npm run seed:e2e)

step "6. Start both dev servers (npm run dev at the repo root)"
set -m # job control: the background job gets its own process group
(cd "$ROOT" && exec npm run dev) > "$LOG_DIR/dev.log" 2>&1 &
DEV_PID=$!
set +m
wait_for "http://localhost:${BACKEND_PORT}/health" 180
curl -fsS "http://localhost:${BACKEND_PORT}/health"; echo
wait_for "http://localhost:${FRONTEND_PORT}/login" 300
echo "frontend /login answered"

step "7. Sign in with the seeded buyer account through the frontend (/api rewrite)"
BODY="$(node -e 'process.stdout.write(JSON.stringify({ email: process.env.E2E_TEST_EMAIL || "e2e-buyer@nodbusiness.test", password: process.env.E2E_TEST_PASSWORD }))')"
STATUS="$(curl -sS -o "$LOG_DIR/login.json" -w '%{http_code}' \
  -H 'Content-Type: application/json' -H "Origin: http://localhost:${FRONTEND_PORT}" \
  --data "$BODY" "http://localhost:${FRONTEND_PORT}/api/auth/login")"
[ "$STATUS" = "200" ] || fail "seeded login returned HTTP $STATUS"
node -e 'const r=require(process.argv[1]); if (!r.access_token) process.exit(1)' "$LOG_DIR/login.json" \
  || fail "seeded login returned no access token"
rm -f "$LOG_DIR/login.json"
echo "seeded login OK"

step "Onboarding path works"
