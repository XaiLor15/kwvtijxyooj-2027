#!/usr/bin/env bash
# Applies every migration to a fresh database on a plain PostgreSQL server and
# runs the RLS tests. Uses a stand-in for the Supabase-specific schemas.
#   DATABASE_URL=postgres://postgres@localhost:5432/postgres bash supabase/tests/run.sh
# The target database "rls_test" is dropped and recreated.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${DATABASE_URL:?set DATABASE_URL to a PostgreSQL server you can create databases on}"
TEST_URL="${DATABASE_URL%/*}/rls_test"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -c "DROP DATABASE IF EXISTS rls_test" -c "CREATE DATABASE rls_test"
psql "$TEST_URL" -v ON_ERROR_STOP=1 -q -f supabase/tests/supabase-stub.sql 2>/dev/null
for f in $(ls supabase/migrations/*.sql | sort); do
  psql "$TEST_URL" -v ON_ERROR_STOP=1 -q -1 -f "$f" >/dev/null 2>&1 || { echo "migration failed: $f"; psql "$TEST_URL" -v ON_ERROR_STOP=1 -q -1 -f "$f"; exit 1; }
done
# Sample rows the tests rely on (never part of the migrations).
psql "$TEST_URL" -v ON_ERROR_STOP=1 -q -1 -f supabase/seed.sql >/dev/null || { echo "seed failed"; psql "$TEST_URL" -v ON_ERROR_STOP=1 -q -1 -f supabase/seed.sql; exit 1; }
status=0
for t in supabase/tests/rls_*.sql; do
  echo "== $t"
  if out=$(psql "$TEST_URL" -v ON_ERROR_STOP=1 -q -f "$t" 2>&1); then
    echo "$out" | grep -c "^ PASS" | sed 's/^/passed: /'
  else
    echo "$out" | grep -E "FAIL|ERROR"; status=1
  fi
done
exit $status
