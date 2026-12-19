#!/bin/sh
set -eu

apply_migration() {
  database="$1"
  database_user="$2"
  migration="$3"
  echo "Applying $migration to $database"
  psql -v ON_ERROR_STOP=1 --username "$database_user" --dbname "$database" -f "/migrations/$migration.sql"
}

apply_migration auth_db auth_user auth
apply_migration events_db events_user events
apply_migration orders_db orders_user orders
apply_migration payments_db payments_user payments
apply_migration tickets_db tickets_user tickets
apply_migration checkin_db checkin_user checkin
