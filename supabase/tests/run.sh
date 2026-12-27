#!/bin/sh
# Needs a local PostgreSQL where you can create databases. Usage: sh supabase/tests/run.sh
set -e
cd "$(dirname "$0")/.."
dropdb --if-exists nightsky_test
createdb nightsky_test
psql -q -v ON_ERROR_STOP=1 -d nightsky_test -f tests/stub.sql -f schema.sql -f 002_partner_approval.sql -f 003_formats_chat_requests.sql -f 004_profiles.sql -f 005_platforms_bus.sql -f 006_contacts_analytics.sql -f 007_referrals.sql -f 009_ad_stats_identity_currency.sql
psql -q -t -d nightsky_test -f tests/rules.sql -f tests/rules_chat.sql -f tests/rules_profiles.sql -f tests/rules_channels.sql -f tests/rules_contacts.sql -f tests/rules_referrals.sql -f tests/rules_import.sql
