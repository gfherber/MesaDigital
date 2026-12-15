#!/usr/bin/env bash
# Aplica shim + migrations + seed num Postgres local e roda os testes de RLS.
# Uso: PGHOST=/tmp PGPORT=54329 PGUSER=postgres supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${TEST_DB:-czap_test}
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in supabase/tests/supabase_shim.sql supabase/migrations/*.sql supabase/seed.sql supabase/tests/rls_test.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
