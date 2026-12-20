#!/usr/bin/env bash
set -euo pipefail
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"
export PATH="$HOME/.local/bin:$PATH"
cluster_arn="$(aws eks describe-cluster --name entradasya-test --region sa-east-1 --query cluster.arn --output text)"
[[ "$(kubectl config current-context)" == "$cluster_arn" ]] || { echo 'Contexto Kubernetes inesperado' >&2; exit 1; }
kubectl -n kube-system rollout status deployment/aws-load-balancer-controller --timeout=300s

# El DNS del ALB aparece después de crear el Ingress. La primera aplicación
# usa un valor provisional y luego reinicia los servicios con la URL real.
hostname="$(kubectl -n entradasya get ingress entradasya-web -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || true)"
if [[ -n "$hostname" ]]; then
  export K8S_EKS_WEB_URL="http://$hostname"
else
  export K8S_EKS_WEB_URL='http://entradasya.invalid'
fi
bash scripts/deploy-k8s-eks.sh
kubectl apply -f k8s/eks/ingress.yaml

for attempt in $(seq 1 60); do
  hostname="$(kubectl -n entradasya get ingress entradasya-web -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')"
  [[ -n "$hostname" ]] && break
  sleep 10
done
[[ -n "$hostname" && "$hostname" =~ ^[a-zA-Z0-9.-]+$ ]] || { echo 'El ALB no recibió DNS. Revisa kubectl describe ingress.' >&2; exit 1; }
public_url="http://$hostname"
kubectl -n entradasya patch configmap entradasya-config --type merge \
  -p "{\"data\":{\"WEB_URL\":\"$public_url\",\"WEB_ORIGIN\":\"$public_url\"}}"
for service in auth events orders payments tickets notifications checkin; do
  kubectl -n entradasya rollout restart "deployment/entradasya-${service}-service"
  kubectl -n entradasya rollout status "deployment/entradasya-${service}-service" --timeout=600s
done
echo "Web pública: $public_url"
