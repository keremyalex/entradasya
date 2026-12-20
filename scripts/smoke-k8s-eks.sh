#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
cluster_arn="$(aws eks describe-cluster --name entradasya-test --region sa-east-1 --query cluster.arn --output text)"
[[ "$(kubectl config current-context)" == "$cluster_arn" ]] || { echo 'Contexto Kubernetes inesperado' >&2; exit 1; }
hostname="$(kubectl -n entradasya get ingress entradasya-web -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')"
[[ -n "$hostname" ]] || { echo 'El Ingress aún no tiene DNS' >&2; exit 1; }
url="http://$hostname"
for attempt in $(seq 1 30); do
  if curl -fsS --max-time 10 "$url/health" >/dev/null 2>&1; then break; fi
  sleep 10
done
curl -fsS --max-time 10 "$url/health"
curl -fsS --max-time 10 "$url/api/events" >/dev/null
echo "Web y API públicas: OK ($url)"
