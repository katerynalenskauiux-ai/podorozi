#!/usr/bin/env bash
# Локальна перевірка міграції та сценаріїв на чистому Postgres (не потрібна для Supabase).
# Використання: PGHOST=/tmp/pgsock PGPORT=5544 bash supabase/tests/run_local.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
P="psql -U ${PGUSER:-postgres} -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists podorozi_test" >/dev/null
$P -c "create database podorozi_test" >/dev/null
$P -d podorozi_test -f supabase/tests/supabase_stubs.sql 2>/dev/null
sed 's/^create extension if not exists pg_net.*$//' supabase/migrations/*.sql | $P -d podorozi_test
$P -d podorozi_test -f supabase/seed.sql
$P -d podorozi_test -f supabase/tests/scenarios.sql
echo "ALL SCENARIOS PASSED"
