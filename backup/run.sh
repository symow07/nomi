#!/usr/bin/env bash
# backup/run.sh — the daily backup, run by Railway on a cron schedule inside the
# project's private network, so the public TCP proxy (which accepts a
# connection and then goes silent, 2026-09-22/23) is not on the path.
#
# Six steps, in this order, and the order is the point:
#   1. dump   roles + database, over postgres.railway.internal
#   2. drill  restore the pair into a throwaway cluster IN THIS CONTAINER and
#             run the same four checks the laptop runs (tools/verify-restore.sh)
#             — a dump that does not restore is not uploaded
#   3. encrypt with the age PUBLIC key (the private key never lives on Railway)
#   4. upload to the bucket under daily/<name>/, then read the listing back
#   5. prune  dailies older than 60 days, and the manual pairs tools/backup.sh
#             leaves at the bucket root older than 180 — one rule for both,
#             with both limits side by side in backup/retention.sh
#   6. record a row in backup_runs (what the app's stale-backup alert reads),
#             then ping the dead-man's switch
#
# A RUN THAT FAILS SAYS SO TWICE (0217). It writes a row in backup_failures —
# its name, the step it was on, why — and then pings /fail. The app reads the
# row: the heartbeat fails, and the operator is told within five minutes, by
# every way the app has. Before 0217 only the ping knew, and the app learned of
# a failure 36 hours later by the absence of a good run (2026-10-22: the upload
# was refused, and nobody heard).
#
# CONNECTION. Everything comes from the environment as Railway reference
# variables — PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE from the Postgres
# service, ACCESS_KEY_ID/SECRET_ACCESS_KEY/ENDPOINT/BUCKET from the bucket.
# No URL is built and nothing secret is ever an argument to a command
# (tests/parity/no-secret-in-argv.test.ts).
#
# Any failure exits non-zero: Railway shows the run as failed, backup_failures
# gets its row, the /fail ping fires if a ping URL is set, and nothing
# half-made reaches the bucket.
set -uo pipefail

: "${PGHOST:?}" "${PGPORT:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${PGDATABASE:?}"
: "${AGE_RECIPIENT:?}" "${BUCKET:?}" "${ACCESS_KEY_ID:?}" "${SECRET_ACCESS_KEY:?}" "${ENDPOINT:?}"
PING="${BACKUP_PING_URL:-}"

# How long copies are kept, and the rule that prunes them (step 5): one file,
# shared with the laptop's tools. If it is missing the backup still runs — the
# prune never stands between the database and a copy of it — and the run ends
# as failed once the copy is safe and recorded, so somebody looks.
RETENTION_OK=""
if [ -r "$(dirname "$0")/retention.sh" ] && . "$(dirname "$0")/retention.sh"; then RETENTION_OK=1; fi
# The limits are code now, reviewed like code. A service variable left over
# from before is named, never obeyed.
if [ -n "${RETENTION_DAYS:-}" ] && [ "$RETENTION_DAYS" != "${BACKUP_KEEP_DAILY_DAYS:-}" ]; then
  echo "note: RETENTION_DAYS=$RETENTION_DAYS is set on this service and is not read — the limits are in backup/retention.sh" >&2
fi
PGBIN="${PGBIN:-/usr/lib/postgresql/18/bin}"
export PGCONNECT_TIMEOUT="${PGCONNECT_TIMEOUT:-20}"

TS="$(date -u +%Y%m%dT%H%M%SZ)"
NAME="nomi-backup-$TS"
WORK="$(mktemp -d /tmp/bk.XXXXXX)"
STAGE="$WORK/$NAME"
mkdir -p "$STAGE"
trap 'rm -rf "$WORK"' EXIT

ping() { [ -n "$PING" ] && curl -fsS -m 10 --retry 2 -o /dev/null "$PING$1" ${2:+--data-raw "$2"} || true; }
# The step the run is on, for backup_failures: read, dump, drill, encrypt,
# upload, prune, record (the table's own list).
STEP=read
# Best effort, and bounded: a database that cannot be reached is often WHY the
# run failed, and then the ping below is the only word that leaves.
note_failure() {
  PGOPTIONS="-c statement_timeout=10000" "$PGBIN/psql" -v ON_ERROR_STOP=1 -q \
    -v name="$NAME" -v step="$STEP" -v reason="$1" >/dev/null 2>&1 <<'SQL' \
    || echo "    the failure could not be written to backup_failures either" >&2
insert into backup_failures (name, step, reason) values (:'name', :'step', left(:'reason', 500));
SQL
}
fail() { echo "FAILED: $*" >&2; note_failure "$*"; ping /fail "$*"; exit 1; }
ping /start

# ── 1 · dump ────────────────────────────────────────────────────────────────
echo "[1/6] dumping $PGDATABASE from $PGHOST"
SERVER="$("$PGBIN/psql" -tAc 'show server_version' 2>/dev/null | tr -d ' ')"
SCHEMA_V="$("$PGBIN/psql" -tAc 'select max(version) from _migrations' 2>/dev/null | tr -d ' ')"
RUNTIME_ROLE="$("$PGBIN/psql" -tAc \
  "select rolname from pg_roles where rolname in ('nomi_app','yiwuflow_app') order by rolname limit 1" 2>/dev/null | tr -d ' ')"
[ -n "$SERVER" ] && [ -n "$SCHEMA_V" ] && [ -n "$RUNTIME_ROLE" ] \
  || fail "could not read what to back up (server='$SERVER' schema='$SCHEMA_V' role='$RUNTIME_ROLE')"
# The prune (step 5) dates pairs by the DATABASE's clock, not this
# container's: a clock that ran ahead here would age every pair at once. This
# container's clock only measures the minutes between now and step 5.
DB_EPOCH="$("$PGBIN/psql" -tAc 'select extract(epoch from now())::bigint' 2>/dev/null | tr -d ' ')"
CLOCK_OFFSET=""
case "$DB_EPOCH" in ''|*[!0-9]*) ;; *) CLOCK_OFFSET=$(( DB_EPOCH - $(date -u +%s) )) ;; esac

STEP=dump
"$PGBIN/pg_dumpall" --roles-only -l "$PGDATABASE" -f "$STAGE/roles-$TS.sql" || fail "roles dump"
grep -qE "CREATE ROLE $RUNTIME_ROLE([^a-zA-Z0-9_]|$)" "$STAGE/roles-$TS.sql" \
  || fail "roles file does not contain $RUNTIME_ROLE — a restore would lose every RLS policy"
"$PGBIN/pg_dump" -Fc -f "$STAGE/nomi-$TS.dump" || fail "database dump"
[ -s "$STAGE/nomi-$TS.dump" ] || fail "dump file is empty"
# The table of contents goes to a FILE, then grep. Piped into `grep -q`, grep
# exits on the first match, pg_restore dies of SIGPIPE, and under pipefail the
# pipeline reports failure on a perfectly good dump (the first live run,
# 2026-09-23 10:07 UTC, failed exactly so).
"$PGBIN/pg_restore" -l "$STAGE/nomi-$TS.dump" > "$WORK/toc" || fail "dump has no readable table of contents"
grep -q businesses "$WORK/toc" || fail "dump has no businesses table"
echo "    roles $(stat -c %s "$STAGE/roles-$TS.sql") bytes · dump $(stat -c %s "$STAGE/nomi-$TS.dump") bytes · $(grep -c ' TABLE ' "$WORK/toc") tables in the TOC"

sha() { sha256sum "$1" | awk '{print $1}'; }
DUMP_BYTES="$(stat -c %s "$STAGE/nomi-$TS.dump")"
DUMP_SHA="$(sha "$STAGE/nomi-$TS.dump")"
{
  echo "Nomi logical backup"
  echo "taken_utc:       $TS"
  echo "taken_by:        railway-cron"
  echo "database:        $PGDATABASE"
  echo "server_version:  $SERVER"
  echo "client_pg_dump:  $("$PGBIN/pg_dump" --version | sed 's/^pg_dump (PostgreSQL) //')"
  echo "schema_version:  $SCHEMA_V"
  echo "runtime_role:    $RUNTIME_ROLE"
  echo
  echo "roles-$TS.sql    $(stat -c %s "$STAGE/roles-$TS.sql") bytes  sha256=$(sha "$STAGE/roles-$TS.sql")"
  echo "nomi-$TS.dump    $DUMP_BYTES bytes  sha256=$DUMP_SHA"
  echo
  echo "RESTORE ROLES FIRST. See docs/operations/BACKUP-RESTORE.md."
} > "$STAGE/MANIFEST.txt"
echo "    $DUMP_BYTES bytes, schema $SCHEMA_V, role $RUNTIME_ROLE"

# ── 2 · drill ───────────────────────────────────────────────────────────────
# The laptop's script, unchanged: a throwaway cluster, roles first, the four
# checks. It exits non-zero unless all four pass, and (d) — isolation denies
# with no tenant context — is the one that catches a roles-less restore.
echo "[2/6] restore drill"
STEP=drill
PGBIN="$PGBIN" bash /app/verify-restore.sh "$STAGE" || fail "restore drill did not pass — this dump is NOT uploaded"
echo "restore_drill:   passed 4/4 in the backup container" >> "$STAGE/MANIFEST.txt"

# ── 3 · encrypt ─────────────────────────────────────────────────────────────
echo "[3/6] encrypting (recipient ${AGE_RECIPIENT:0:16}…)"
STEP=encrypt
ENC="$STAGE/encrypted"; mkdir -p "$ENC"
for f in "$STAGE/roles-$TS.sql" "$STAGE/nomi-$TS.dump" "$STAGE/MANIFEST.txt"; do
  age -r "$AGE_RECIPIENT" -o "$ENC/$(basename "$f").age" "$f" || fail "age failed on $(basename "$f")"
done

# ── 4 · upload ──────────────────────────────────────────────────────────────
echo "[4/6] uploading to $BUCKET/daily/$NAME/"
STEP=upload
export RCLONE_CONFIG_BK_TYPE=s3 RCLONE_CONFIG_BK_PROVIDER=Other
export RCLONE_CONFIG_BK_ACCESS_KEY_ID="$ACCESS_KEY_ID" RCLONE_CONFIG_BK_SECRET_ACCESS_KEY="$SECRET_ACCESS_KEY"
export RCLONE_CONFIG_BK_ENDPOINT="$ENDPOINT" RCLONE_CONFIG_BK_REGION="${REGION:-auto}"
rclone copy "$ENC" "BK:$BUCKET/daily/$NAME/" --s3-no-check-bucket || fail "upload"
LISTED="$(rclone ls "BK:$BUCKET/daily/$NAME/" 2>/dev/null)"
[ "$(echo "$LISTED" | grep -c '\.age$')" = "3" ] || fail "readback: expected 3 objects, got: $LISTED"
echo "$LISTED" | awk '{printf "      %-40s %s bytes\n", $2, $1}'

# ── 5 · prune ───────────────────────────────────────────────────────────────
# Dailies after 60 days; the manual pairs tools/backup.sh leaves at the bucket
# root after 180. One rule for both (backup/retention.sh): dated by the UTC
# time in the name, whole pairs only, never a name it cannot date, never the
# pair just uploaded, never the newest pair of its kind. A prune that cannot
# finish does not stop the run here — the copy above is good and is recorded
# first (step 6) — and the run then ends as failed, naming why.
echo "[5/6] pruning: dailies older than ${BACKUP_KEEP_DAILY_DAYS:-?} days, manual pairs older than ${BACKUP_KEEP_MANUAL_DAYS:-?} days"
PRUNE_PROBLEM=""
PRUNE_SUMMARY="nothing pruned"
if [ -z "$RETENTION_OK" ]; then
  PRUNE_PROBLEM="backup/retention.sh is not beside run.sh in the image"
elif [ -z "$CLOCK_OFFSET" ]; then
  PRUNE_PROBLEM="could not read the database's clock to date the pairs by"
else
  NOW=$(( $(date -u +%s) + CLOCK_OFFSET ))
  prune_bucket daily "BK:$BUCKET/daily/" "$BACKUP_KEEP_DAILY_DAYS" "$NOW" "$NAME" || PRUNE_PROBLEM="the dailies"
  DAILY_PRUNED="$RETENTION_PRUNED"
  prune_bucket manual "BK:$BUCKET/" "$BACKUP_KEEP_MANUAL_DAYS" "$NOW" \
    || PRUNE_PROBLEM="${PRUNE_PROBLEM:+$PRUNE_PROBLEM and }the manual pairs"
  PRUNE_SUMMARY="pruned $DAILY_PRUNED daily and $RETENTION_PRUNED manual pair(s)"
fi
if [ -n "$PRUNE_PROBLEM" ]; then echo "    THE PRUNE DID NOT FINISH: $PRUNE_PROBLEM" >&2; fi

# ── 6 · record, then ping ───────────────────────────────────────────────────
echo "[6/6] recording the run"
STEP=record
"$PGBIN/psql" -v ON_ERROR_STOP=1 -q \
  -v name="$NAME" -v taken="$TS" -v bytes="$DUMP_BYTES" -v sha="$DUMP_SHA" -v schema="$SCHEMA_V" <<'SQL' \
  || fail "could not record the run in backup_runs (is migration 0069 applied?)"
insert into backup_runs (name, taken_at, dump_bytes, sha256, schema_version, drill_passed, taken_by)
values (:'name', to_timestamp(:'taken', 'YYYYMMDD"T"HH24MISS"Z"') at time zone 'UTC', :'bytes'::bigint, :'sha', :'schema'::int, true, 'railway-cron');
SQL

# The copy is safe and recorded; only now may a prune problem fail the run.
STEP=prune
[ -z "$PRUNE_PROBLEM" ] \
  || fail "$NAME is uploaded and recorded, but the prune did not finish: $PRUNE_PROBLEM (see [5/6])"
ping "" "$PRUNE_SUMMARY"
echo "OK — $NAME: dumped, restored in a throwaway cluster, encrypted, uploaded, recorded; $PRUNE_SUMMARY."
