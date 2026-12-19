#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
cluster_arn="$(aws eks describe-cluster --name entradasya-test --region sa-east-1 --query cluster.arn --output text)"
[[ "$(kubectl config current-context)" == "$cluster_arn" ]] || {
  echo 'Contexto de Kubernetes inesperado' >&2
  exit 1
}
kubectl -n entradasya get service entradasya-web entradasya-mailpit >/dev/null
wsl_ip="$(hostname -I | awk '{print $1}')"
kubectl -n entradasya port-forward --address "127.0.0.1,$wsl_ip" service/entradasya-web 28080:8080 &
web_pid=$!
kubectl -n entradasya port-forward --address "127.0.0.1,$wsl_ip" service/entradasya-mailpit 28025:8025 &
mail_pid=$!
trap 'kill "$web_pid" "$mail_pid" 2>/dev/null || true' EXIT
echo "Web desde Windows: http://$wsl_ip:28080"
echo "Mailpit desde Windows: http://$wsl_ip:28025"
wait -n "$web_pid" "$mail_pid"
