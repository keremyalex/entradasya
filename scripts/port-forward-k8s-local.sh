#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
[[ "$(kubectl config current-context)" == 'kind-entradasya' ]]

for attempt in $(seq 1 60); do
  if kubectl -n entradasya get service entradasya-web >/dev/null 2>&1; then break; fi
  sleep 2
done
kubectl -n entradasya get service entradasya-web >/dev/null

wsl_ip="$(hostname -I | awk '{print $1}')"
kubectl -n entradasya port-forward --address "127.0.0.1,$wsl_ip" service/entradasya-web 18080:8080 &
web_pid=$!
kubectl -n entradasya port-forward --address "127.0.0.1,$wsl_ip" service/entradasya-mailpit 18025:8025 &
mail_pid=$!
trap 'kill "$web_pid" "$mail_pid" 2>/dev/null || true' EXIT
echo "Web desde Windows: http://$wsl_ip:18080"
echo "Mailpit desde Windows: http://$wsl_ip:18025"
wait -n "$web_pid" "$mail_pid"
