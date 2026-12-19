#!/usr/bin/env bash
set -euo pipefail
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"
export PATH="$HOME/.local/bin:$PATH"
for tool in aws eksctl kubectl; do
  command -v "$tool" >/dev/null || { echo "Falta $tool en Ubuntu WSL" >&2; exit 1; }
done
: "${EXPECTED_AWS_ACCOUNT_ID:?Define EXPECTED_AWS_ACCOUNT_ID para evitar crear el clúster en otra cuenta}"
actual_account="$(aws sts get-caller-identity --query Account --output text)"
[[ "$actual_account" == "$EXPECTED_AWS_ACCOUNT_ID" ]] || {
  echo "La cuenta AWS activa no coincide con EXPECTED_AWS_ACCOUNT_ID" >&2
  exit 1
}
clusters="$(aws eks list-clusters --region sa-east-1 --query clusters --output text)"
if [[ " $clusters " == *" entradasya-test "* ]]; then
  echo 'El clúster entradasya-test ya existe; no se creará otro.'
else
  eksctl create cluster -f k8s/eks/cluster.yaml
fi
aws eks update-kubeconfig --name entradasya-test --region sa-east-1
kubectl get nodes -o wide
