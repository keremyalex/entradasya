#!/usr/bin/env bash
set -euo pipefail
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"
export PATH="$HOME/.local/bin:$PATH"
for tool in aws kubectl cosign python3; do
  command -v "$tool" >/dev/null || { echo "Falta $tool en Ubuntu WSL" >&2; exit 1; }
done
[[ -f .env && -f .env.images ]] || { echo 'Faltan .env o .env.images' >&2; exit 1; }
cluster_arn="$(aws eks describe-cluster --name entradasya-test --region sa-east-1 --query cluster.arn --output text)"
[[ "$(kubectl config current-context)" == "$cluster_arn" ]] || {
  echo "Contexto inesperado. Ejecuta: aws eks update-kubeconfig --name entradasya-test --region sa-east-1" >&2
  exit 1
}
: "${K8S_EKS_WEB_URL:?Usa scripts/publish-k8s-eks.sh para obtener la URL del ALB}"
web_url="$K8S_EKS_WEB_URL"
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT
python3 scripts/render-k8s-eks.py --web-url "$web_url" --output "$tmp_dir/workloads.yaml"

kubectl apply -f k8s/eks/storage-class.yaml
kubectl create namespace entradasya --dry-run=client -o yaml | kubectl apply -f -
kubectl -n entradasya create secret generic entradasya-runtime \
  --from-env-file=.env --dry-run=client -o yaml | kubectl apply -f -
kubectl -n entradasya create configmap entradasya-db-init \
  --from-file=01-init-dbs.sql=docker/postgres/init-dbs.sql \
  --from-file=02-apply-migrations.sh=k8s/shared/02-apply-migrations.sh \
  --dry-run=client -o yaml | kubectl apply -f -
migration_args=()
for service in auth events orders payments tickets checkin; do
  migration="$(find "entradasya-${service}-service/prisma/migrations" -name migration.sql -type f | sort | head -n 1)"
  [[ -n "$migration" ]] || { echo "Falta migración de $service" >&2; exit 1; }
  migration_args+=("--from-file=${service}.sql=${migration}")
done
kubectl -n entradasya create configmap entradasya-db-migrations \
  "${migration_args[@]}" --dry-run=client -o yaml | kubectl apply -f -
bash scripts/configure-nginx-k8s.sh
kubectl -n entradasya apply -f "$tmp_dir/workloads.yaml"
kubectl -n entradasya rollout status statefulset/entradasya-postgres --timeout=600s
kubectl -n entradasya rollout status deployment/entradasya-mailpit --timeout=300s
for service in auth events orders payments tickets notifications checkin; do
  kubectl -n entradasya rollout status "deployment/entradasya-${service}-service" --timeout=600s
done
kubectl -n entradasya rollout status deployment/entradasya-web --timeout=600s
kubectl -n entradasya get pods,services,pvc
echo "Web: $web_url"
