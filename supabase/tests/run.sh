#!/bin/sh
# Needs a local PostgreSQL where you can create databases. Usage: sh supabase/tests/run.sh
set -e
cd "$(dirname "$0")/.."
dropdb --if-exists nightsky_test
createdb nightsky_test
psql -q -v ON_ERROR_STOP=1 -d nightsky_test -f tests/stub.sql -f schema.sql -f 002_partner_approval.sql
psql -q -t -d nightsky_test -f tests/rules.sql
