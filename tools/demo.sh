#!/usr/bin/env bash
# clean machine → running, seeded, verified Nomi server.
#
# Brings up an EPHEMERAL Postgres, migrates + seeds the demo tenants, builds,
# launches the server in `disabled` mode (no Meta credentials needed), and
# drives /health + /login + /app. On success the server is LEFT RUNNING and the
# script prints how to reach and stop it. Exit 0 = the Command Center rendered
# for a logged-in owner.
#
# Nothing here touches production: DATABASE_URL is overridden to the local
# ephemeral cluster, so the repo's .env (which may hold prod creds) is ignored.
set -uo pipefail

# Repo root = one level up from this folder (tools/).
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PGPORT="${PGPORT:-55440}"
APPPORT="${PORT:-8787}"
CODE="${OWNER_ACCESS_CODE:-smoke-code}"
SK="${SK:-/tmp/yf-run}"                 # scratch: ephemeral PG data + logs + HTML
BASEURL="http://127.0.0.1:${APPPORT}"
# Whose workspace the owner signs in to: the beauty brand (jury fix L1), or DEMO=home for the homeware shop.
DB_NAME=nomi
case "${DEMO:-beauty}" in
  university) DEMO_BUSINESS="2e5a0000-0000-4000-8000-b00000000001"; DB_NAME=showcase_university ;;
  beauty)  DEMO_BUSINESS="bea70000-0000-4000-8000-0000000000b1" ;;
  home)    DEMO_BUSINESS="de300000-0000-4000-8000-0000000000b1" ;;
  *) echo "FAIL: DEMO must be beauty, home or university (got '$DEMO')" >&2; exit 1 ;;
esac

# An earlier run still up would be wiped under its own feet (its data directory
# is $SK) and would then answer this run's requests with its own, older build:
# on 2026-09-30 a leftover app on the port took the walkthrough's practice
# message and failed it, while this run's server was still starting. Refuse,
# and say what to stop, before touching anything.
if curl -s -o /dev/null --max-time 2 "$BASEURL/health"; then
  echo "FAIL: something already answers on :$APPPORT. If it is your earlier run, use its 'Stop everything' line. If not, leave it: pass your own PORT, PGPORT and SK." >&2; exit 1
fi
if pg_isready -h 127.0.0.1 -p "$PGPORT" >/dev/null 2>&1; then
  echo "FAIL: a Postgres already listens on :$PGPORT. If it is your earlier run, use its 'Stop everything' line. If not, leave it: pass your own PORT, PGPORT and SK." >&2; exit 1
fi
# $SK is shared by every worktree on this Mac unless it is set, so a free port does not make it free: a Postgres can be
# running from it on another port. That one is someone's. Never wipe it (docs/operations/CHECKS.md).
if pg_ctl -D "$SK/pg" status >/dev/null 2>&1; then
  echo "FAIL: a Postgres is running from $SK/pg. If it is your earlier run, use its 'Stop everything' line. If not, leave it: pass your own PORT, PGPORT and SK." >&2; exit 1
fi

rm -rf "$SK"; mkdir -p "$SK"
SOCK="$(mktemp -d /tmp/yfs.XXXX)"       # PG unix-socket dir must be a SHORT path (<103 chars)

fail() {
  echo "FAIL: $*" >&2
  [ -f "$SK/app.log" ] && { echo "--- app.log tail ---" >&2; tail -20 "$SK/app.log" >&2; }
  # Only the server THIS run started. `kill 0` — what an unset APP_PID used to
  # expand to — signals the whole process group, the caller's shell included,
  # so a failure before launch killed whatever ran this script.
  [ -n "${APP_PID:-}" ] && kill "$APP_PID" 2>/dev/null
  pg_ctl -D "$SK/pg" -w stop >/dev/null 2>&1
  exit 1
}

if [ "${1:-}" = "--foreground" ]; then
  stop_demo() {
    trap - EXIT
    trap '' INT TERM HUP
    if [ -n "${APP_PID:-}" ]; then
      kill "$APP_PID" 2>/dev/null || true
      wait "$APP_PID" 2>/dev/null || true
    fi
    if pg_ctl -D "$SK/pg" status >/dev/null 2>&1; then
      pg_ctl -D "$SK/pg" -w stop >/dev/null
    fi
  }
  trap stop_demo EXIT
  trap 'exit 0' INT TERM HUP
fi

echo "[1/6] ephemeral Postgres on :$PGPORT"
initdb -D "$SK/pg" -U postgres --auth-local=trust --auth-host=trust >/dev/null 2>&1 || fail "initdb"
pg_ctl -D "$SK/pg" -o "-p $PGPORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=$SOCK -c timezone=UTC" \
  -l "$SK/pg.log" -w start >/dev/null 2>&1 || fail "postgres start (see $SK/pg.log)"
createdb -h 127.0.0.1 -p "$PGPORT" -U postgres nomi || fail "createdb"

echo "[2/6] migrate + grant app-role login + seed the demo tenant"
export MIGRATE_DATABASE_URL="postgresql://postgres@127.0.0.1:$PGPORT/nomi"
if [ "$DB_NAME" = showcase_university ]; then
  npm_config_offline=true node tools/showcase.mjs build university >"$SK/showcase.log" 2>&1 || fail "university build (see $SK/showcase.log)"
else
  node tools/migrate.mjs >/dev/null 2>&1 || fail "migrate"
fi
# Migration 0005 creates the role NOLOGIN; local runs need it to log in.
# 0005 creates it under its original name and 0026 renames it to nomi_app;
# both have run by the time we get here.
# Host/port/user flags, never the URL as an argument (the rule every tool keeps;
# tests/parity/no-secret-in-argv.test.ts). Local, so there is no password.
psql -h 127.0.0.1 -p "$PGPORT" -U postgres -d nomi -tAc "alter role nomi_app login;" >/dev/null 2>&1 || fail "grant login"
if [ "$DB_NAME" = nomi ]; then
  node tools/seed-demo.mjs >/dev/null 2>&1 || fail "seed demo"
fi
# Practice needs no seed: each workspace practises on its own copy, made on its
# first practice message (docs/architecture/PRACTICE.md).

echo "[3/6] build (tsc → dist)"
npm run build >/dev/null 2>&1 || fail "build"

echo "[4/6] launch server (disabled mode) on :$APPPORT"
# Keep provider settings out of the demo, including those in the project's .env.
env -i PATH="$PATH" HOME="$HOME" \
  WHATSAPP_PROVIDER=disabled \
  DATABASE_URL="postgresql://nomi_app@127.0.0.1:$PGPORT/$DB_NAME" \
  ANTHROPIC_API_KEY="sk-ant-smoke-not-a-real-key-00000000" \
  CREDENTIAL_KEY="$(printf 'a%.0s' $(seq 1 64))" \
  WEBHOOK_VERIFY_TOKEN="smoke-verify-token-0001" \
  WEBHOOK_SECRET="smoke-webhook-secret-0000000000000000" \
  OWNER_ACCESS_CODE="$CODE" \
  PILOT_BUSINESS_ID="$DEMO_BUSINESS" \
  LEGAL_CONTACT_EMAIL="privacy@example.com" \
  COMPONENT_GALLERY=on \
  PORT="$APPPORT" \
  node dist/main.js --local-demo &> "$SK/app.log" &
APP_PID=$!

echo "[5/6] wait for /health"
# Up to three minutes: on an iCloud-synced checkout a cold boot can take well
# over the thirty seconds this once allowed (2026-09-24).
for _ in $(seq 1 360); do
  curl -sf "$BASEURL/health" >/dev/null 2>&1 && break
  kill -0 "$APP_PID" 2>/dev/null || fail "server exited during startup"
  sleep 0.5
done
HEALTH="$(curl -sS "$BASEURL/health" 2>/dev/null)" || fail "health never came up"
echo "  health: $HEALTH"

foreground() {
  printf '\nWebsite: %s/site\n' "$BASEURL"
  if [ "$DB_NAME" = showcase_university ] && [ -f "$HOME/nomi-private/nomi-university-email.txt" ]; then
    printf 'Email sign-in: %s/login\n' "$BASEURL"
    PGPORT="$PGPORT" node tools/local-university-login.mjs || fail "local email sign-in"
  fi
  printf 'Access-code sign-in: %s/login?with=code\nDemo login code: %s\n' "$BASEURL" "$CODE"
  printf 'Nomi demo ready. Customer sending is off.\nPress Ctrl+C to stop.\n'
  wait "$APP_PID"
  exit $?
}

if [ "$DB_NAME" = showcase_university ]; then
  echo "[6/6] set up the university office"
  OWNER_ACCESS_CODE="$CODE" node tools/showcase.mjs setup university --app "$BASEURL" >>"$SK/showcase.log" 2>&1 || {
    if grep -q "Executable doesn't exist" "$SK/showcase.log"; then
      fail "Chromium is missing. Run npx playwright install chromium while online, then retry npm run dev."
    fi
    fail "university setup (see $SK/showcase.log)"
  }
  if [ "${1:-}" = "--foreground" ]; then foreground; fi
  SERVE_ONLY=1
fi

# SERVE_ONLY=1: stop here and leave the server running, to click through it in a browser.
if [ -n "${SERVE_ONLY:-}" ]; then
  echo "Access-code sign-in: $BASEURL/login?with=code"
  echo "Demo login code: $CODE"
  echo "Stop everything: kill $APP_PID; pg_ctl -D $SK/pg stop"
  exit 0
fi

echo "[6/6] drive the owner walkthrough (auth → home → runbook → sandbox rehearsal)"
J="$SK/cookies.txt"
FORM='content-type: application/x-www-form-urlencoded'
# authenticated GET → file, and assert a marker is present
get() {  # get <path> <outfile> <marker> <what>
  curl -sS -b "$J" "$BASEURL$1" -o "$2" || fail "GET $1"
  grep -q "$3" "$2" || fail "$4 (see $2)"
}
# authenticated POST; every owner action is Post/Redirect/Get → expect 302
post() {  # post <path> <data> <what>
  local c; c="$(curl -sS -b "$J" -o /dev/null -w '%{http_code}' -X POST "$BASEURL$1" -H "$FORM" --data "$2")"
  [ "$c" = "302" ] || fail "$3 (POST $1 returned $c, expected 302)"
}

#  auth gate — every owner surface must bounce when signed out
for p in /app /app/assistant/go-live /app/assistant/practice; do
  [ "$(curl -sS -o /dev/null -w '%{http_code}' "$BASEURL$p")" = "302" ] || fail "$p should redirect unauthenticated"
done
[ "$(curl -sS -o /dev/null -w '%{http_code}' -X POST "$BASEURL/app/sandbox/takeover")" = "302" ] \
  || fail "POST /app/sandbox/takeover should redirect unauthenticated"

#  login
curl -sS -c "$J" -o /dev/null -X POST "$BASEURL/login" -H "$FORM" -d "code=$CODE" || fail "login POST"

#  the owner surfaces (the pages as they are since the settings overhaul, rule 104: ONE Settings area)
get /app                 "$SK/app-home.html"     'class="page fc-spanh"'                "Home did not render"
#  Going live: the one readiness list, Start and Stop (jury fix D3: Getting started was merged into it)
get /app/assistant/go-live "$SK/app-onboard.html" '<h1 class="page">Going live'        "Going live did not render"
[ "$(curl -sS -b "$J" -o /dev/null -w '%{redirect_url}' "$BASEURL/app/get-started")" = "$BASEURL/app/assistant/go-live" ] \
  || fail "the old Getting started address no longer opens Going live"
get /app/assistant/practice "$SK/app-sandbox.html" "Practice only."                   "Practice did not render"
get /app/settings        "$SK/app-settings.html" 'href="/app/settings/business/profile"' "The Settings menu page did not render"
#  Reply permissions: the assistant's levels, a choice of three that waits for the page's one Save
get /app/assistant/permissions "$SK/app-permissions.html" 'name="level" value="waits" form="reply-permissions"' "Reply permissions did not render its levels"
#  Promises and words: what the assistant may promise, and the words it never says
get /app/assistant/promises "$SK/app-promises.html" '<h1 class="page">Promises and words</h1>' "Promises and words did not render"

#  Each page is a door to the pages it names, and they must stay reachable.
for pair in app-home.html:/app/products app-settings.html:/app/settings/channels \
            app-settings.html:/app/assistant/promises app-promises.html:/app/assistant/name \
            app-permissions.html:/app/assistant/promises; do
  f="${pair%%:*}"; r="${pair#*:}"
  grep -q "href=\"$r\"" "$SK/$f" || fail "$f no longer links to $r"
  [ "$(curl -sS -b "$J" -o /dev/null -w '%{http_code}' "$BASEURL$r")" = "200" ] || fail "$r stopped rendering"
done

#  rehearsal: buyer turn → take over → owner reply → hand back
post /app/sandbox/message  "text=Do%20you%20make%20canvas%20tote%20bags%3F" "practice customer line"
get  /app/assistant/practice "$SK/app-sandbox.html" 'action="/app/sandbox/takeover"' "take-over control missing"
post /app/sandbox/takeover "" "practice takeover"
get  /app/assistant/practice "$SK/app-sandbox.html" 'action="/app/sandbox/reply"'   "owner reply box missing after takeover"
post /app/sandbox/reply    "text=Owner%20here%20%E2%80%94%20yes%2C%20we%20can%20do%20that." "practice owner reply"
# The reply leaves through the outbound worker to the practice adapter: a second or two.
for _ in $(seq 1 30); do
  curl -sS -b "$J" "$BASEURL/app/assistant/practice" -o "$SK/app-sandbox.html" && grep -q "Owner here" "$SK/app-sandbox.html" && break
  sleep 1
done
grep -q "Owner here" "$SK/app-sandbox.html" || fail "owner reply never reached the transcript"
post /app/sandbox/resume   "" "practice resume"
get  /app/assistant/practice "$SK/app-sandbox.html" 'action="/app/sandbox/takeover"' "did not hand back to the employee"

#  the rehearsal is on record where Going live reads it (pilot.ts: the practice copy's conversation_events)
SEEN="$(psql -h 127.0.0.1 -p "$PGPORT" -U postgres -d nomi -tAc \
  "select string_agg(distinct e.type, ',' order by e.type) from conversation_events e join businesses b on b.id = e.business_id where b.practice_of is not null and e.type in ('takeover','owner_reply','resume_ai');" 2>/dev/null | tr -d ' ')"
[ "$SEEN" = "owner_reply,resume_ai,takeover" ] || fail "rehearsal not on record for the checklist (saw: ${SEEN:-nothing})"
get /app/assistant/go-live "$SK/app-practice.html" 'href="/app/assistant/practice"' "Going live lost its door to Practice"

#  nothing was really delivered: a practice copy can hold no channel credential (0086's trigger)
CREDS="$(psql -h 127.0.0.1 -p "$PGPORT" -U postgres -d nomi -tAc \
  "select count(*) from channel_credentials c join businesses b on b.id = c.business_id where b.practice_of is not null;" 2>/dev/null | tr -d ' ')"
[ "$CREDS" = "0" ] || fail "a practice copy must have NO channel credentials (found $CREDS)"

if [ "${1:-}" = "--foreground" ]; then
  foreground
fi

cat <<EOF

PASS — Nomi is running and the owner walkthrough was driven end-to-end.
  walkthrough:  auth gate → login → Today → Going live → Practice
                → Settings menu → Reply permissions (levels) → Promises and words (+ the doors they hold)
                → customer turn → take over → owner reply → hand back
                rehearsal on record for the checklist: take-over, owner reply and hand-back
                sandbox channel credentials: $CREDS (must be 0 — nothing delivered)
  URL:          $BASEURL
  health:       $HEALTH
  sign in:      $BASEURL/login?with=code
  login code:   $CODE
  pages:        $SK/app-home.html · app-settings.html · app-permissions.html · app-promises.html · app-onboard.html · app-sandbox.html
  cookie jar:   $SK/cookies.txt     (authenticated session)
  app log:      $SK/app.log
  server PID:   $APP_PID            (LEFT RUNNING)

Drive more:
  curl -sb $SK/cookies.txt $BASEURL/app/assistant/knowledge | grep -o 'What your assistant knows'
  curl -sb $SK/cookies.txt $BASEURL/app/inbox     | grep -o 'Inbox'

Stop everything:
  kill $APP_PID; pg_ctl -D $SK/pg stop
EOF
