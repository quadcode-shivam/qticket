#!/usr/bin/env bash
# Starts a throwaway PostgreSQL, applies the migrations and runs the tests.
set -euo pipefail
cd "$(dirname "$0")"
BIN=${PG_BIN:-/usr/lib/postgresql/16/bin}
DIR=$(mktemp -d); PORT=${PGPORT:-54329}
AS=""; if [ "$(id -u)" = 0 ]; then chown postgres "$DIR"; AS="runuser -u postgres --"; fi
$AS "$BIN/initdb" -D "$DIR/data" -U postgres -A trust >/dev/null
$AS "$BIN/pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR -c max_connections=300" -l "$DIR/log" -w start >/dev/null
trap '$AS "$BIN/pg_ctl" -D "$DIR/data" -m fast stop >/dev/null; rm -rf "$DIR"' EXIT
export DATABASE_URL="postgres://postgres@127.0.0.1:$PORT/postgres"
for f in supabase_shim.sql ../supabase/migrations/*.sql; do psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f "$f"; done
npm install --silent
node --test --test-concurrency=1 ./*.test.mjs
