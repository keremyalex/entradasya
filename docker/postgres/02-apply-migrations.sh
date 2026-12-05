#!/bin/sh
set -e

apply_migrations() {
  db="$1"
  user="$2"
  dir="/migrations/$3"
  for f in "$dir"/*/migration.sql; do
    [ -f "$f" ] || continue
    echo "Applying $f to $db..."
    psql -v ON_ERROR_STOP=1 --username "$user" --dbname "$db" -f "$f"
  done
}

apply_migrations auth_db auth_user auth
apply_migrations events_db events_user events
apply_migrations orders_db orders_user orders
apply_migrations payments_db payments_user payments
apply_migrations tickets_db tickets_user tickets
apply_migrations checkin_db checkin_user checkin
