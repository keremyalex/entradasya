#!/usr/bin/env bash
set -euo pipefail
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"
export PATH="$HOME/.local/bin:$PATH"
[[ "${1:-}" == '--delete' ]] || {
  echo 'Uso: bash scripts/delete-eks-test.sh --delete' >&2
  exit 1
}
: "${EXPECTED_AWS_ACCOUNT_ID:?Define EXPECTED_AWS_ACCOUNT_ID antes de borrar}"
actual_account="$(aws sts get-caller-identity --query Account --output text)"
[[ "$actual_account" == "$EXPECTED_AWS_ACCOUNT_ID" ]] || {
  echo 'La cuenta AWS activa no coincide con EXPECTED_AWS_ACCOUNT_ID' >&2
  exit 1
}
cluster_arn="$(aws eks describe-cluster --name entradasya-test --region sa-east-1 --query cluster.arn --output text)"
[[ "$(kubectl config current-context)" == "$cluster_arn" ]] || {
  echo 'Contexto de Kubernetes inesperado' >&2
  exit 1
}
if kubectl get namespace entradasya >/dev/null 2>&1; then
  kubectl -n entradasya delete ingress entradasya-web --ignore-not-found --wait=true --timeout=10m
  kubectl delete namespace entradasya --wait=true --timeout=10m
fi
if kubectl get namespace falco >/dev/null 2>&1; then
  helm uninstall falco --namespace falco --wait || true
  kubectl delete namespace falco --wait=true --timeout=5m
fi
if helm -n kube-system status aws-load-balancer-controller >/dev/null 2>&1; then
  helm -n kube-system uninstall aws-load-balancer-controller --wait
fi
eksctl delete cluster -f k8s/eks/cluster.yaml --wait
policy_arn="arn:aws:iam::$actual_account:policy/EntradasYaTestALBPolicy"
if aws iam get-policy --policy-arn "$policy_arn" >/dev/null 2>&1; then
  managed="$(aws iam list-policy-tags --policy-arn "$policy_arn" \
    --query "length(Tags[?Key=='managed-by' && Value=='entradasya-eks-test'])" --output text 2>/dev/null || true)"
  if [[ "$managed" == 1 ]]; then
    aws iam delete-policy --policy-arn "$policy_arn" || echo 'Revisa la política IAM del ALB manualmente.' >&2
  fi
fi
echo 'Comprueba en AWS Billing y EC2 que no queden recursos de la prueba.'
