#!/bin/sh
# Needs a local Postgres you can create databases on:  sh tests/run.sh
set -e
dropdb --if-exists salesboard_test; createdb salesboard_test
psql -q -v ON_ERROR_STOP=1 -d salesboard_test -f tests/stub.sql -f supabase/schema.sql -f tests/rules.sql 2>&1 | grep -E "PASS|FAIL|ERROR" | sed 's/.*NOTICE:  //'
