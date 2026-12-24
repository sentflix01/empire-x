#!/usr/bin/env bash
# scripts/pre-migration-backup.sh — make sure a fresh database backup exists
# before production migrations run (audit NB-344). Called by deploy.yml from
# backend/, with DATABASE_URL, JOBS_SECRET and BACKEND_URL in the environment.
#
#   1. No pending migration (db/migrate-all.js --status): exit 0, nothing to do.
#   2. Ask the backend to run the `pre-migration-backup` job, which reuses a
#      backup under an hour old or makes a new one in the private backup bucket.
#      The backend that answers is the one from the LAST deploy: when it is too
#      old to know this job (404), ask for `database-backup` instead, which
#      reuses a backup under 23 hours old.
#   3. Anything but a stored backup stops the deploy, unless the repository
#      variable ALLOW_MIGRATE_WITHOUT_BACKUP is "true" (then a warning).
# Never prints secrets.
set -uo pipefail

fail() {
  if [ "${ALLOW_WITHOUT_BACKUP:-}" = "true" ]; then
    echo "::warning title=Migrating WITHOUT a fresh backup::$1 (ALLOW_MIGRATE_WITHOUT_BACKUP=true)"
    exit 0
  fi
  echo "::error title=No backup before migrations::$1 Migrations were not run. Fix the backup, or set the repository variable ALLOW_MIGRATE_WITHOUT_BACKUP=true for one deploy."
  exit 1
}

status=$(node db/migrate-all.js --status 2>&1) || fail "Could not read the migration status."
pending=$(printf '%s\n' "$status" | sed -n 's/^  pending: \([0-9][0-9]*\).*/\1/p' | head -1)
if [ -z "$pending" ]; then fail "Could not read the number of pending migrations."; fi
if [ "$pending" = "0" ]; then
  echo "No pending migrations; no backup needed."
  exit 0
fi
echo "$pending pending migration(s); asking the backend for a fresh backup."

if [ -z "${JOBS_SECRET:-}" ] || [ -z "${BACKEND_URL:-}" ]; then
  fail "JOBS_SECRET or BACKEND_URL is not set, so no backup could be requested."
fi

# Wake a sleeping instance first (cold starts can take about a minute).
curl -s -o /dev/null --max-time 120 --retry 3 --retry-delay 10 "$BACKEND_URL/health" || true

job=pre-migration-backup
for attempt in 1 2 3 4 5 6 7; do
  rm -f backup-response.json
  code=$(curl -s -o backup-response.json -w '%{http_code}' --max-time 1800 \
    -X POST -H "Authorization: Bearer $JOBS_SECRET" "$BACKEND_URL/api/internal/jobs/$job") || code="curl-error"
  body=$(cat backup-response.json 2>/dev/null || echo '{}')
  ok=$(printf '%s' "$body" | jq -r '.result.ok // empty' 2>/dev/null)
  skipped=$(printf '%s' "$body" | jq -r '.result.skipped // empty' 2>/dev/null)
  reason=$(printf '%s' "$body" | jq -r '.result.reason // .reason // empty' 2>/dev/null)
  echo "attempt $attempt: HTTP $code ok=${ok:-?} skipped=${skipped:-none} reason=${reason:-none}"
  if [ "$code" = "404" ] && [ "$job" = "pre-migration-backup" ] && printf '%s' "$body" | jq -e '.error == "Unknown job"' > /dev/null 2>&1; then
    echo "The running backend is older than this job; asking for database-backup instead."
    job=database-backup
    continue
  fi
  if [ "$code" = "200" ] && { [ "$ok" = "true" ] || [ "$skipped" = "recent" ]; }; then
    echo "### Backup before migrations" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
    if [ "$job" = "database-backup" ] && [ "$skipped" = "recent" ]; then
      hours=$(printf '%s' "$body" | jq -r '.result.lastSuccessHoursAgo // "under 23"' 2>/dev/null)
      echo "::warning title=Backup is not brand new::The newest backup is $hours hours old; changes since then are not in it."
      echo "The newest backup is $hours hours old ($pending pending migration(s))." >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
      exit 0
    fi
    echo "A backup under an hour old is stored (${skipped:+reused; }$pending pending migration(s))." >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
    exit 0
  fi
  # Another backup is running right now: wait for it, then ask again (it will count as recent).
  if [ "$code" = "409" ] || [ "$reason" = "already_running" ] || [ "$skipped" = "already_running" ]; then
    sleep "${RETRY_SECONDS:-60}"
    continue
  fi
  [ "$skipped" = "disabled" ] && fail "The backend has backups turned off (not production, or BACKUP_SCHEDULE_ENABLED unset)."
  fail "The backup job answered HTTP $code${reason:+ ($reason)}."
done
fail "A backup was still running after several tries."
