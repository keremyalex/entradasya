#!/usr/bin/env bash
set -euo pipefail
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"
export PATH="$HOME/.local/bin:$PATH"
for tool in aws eksctl kubectl helm curl; do
  command -v "$tool" >/dev/null || { echo "Falta $tool" >&2; exit 1; }
done
: "${EXPECTED_AWS_ACCOUNT_ID:?Define EXPECTED_AWS_ACCOUNT_ID}"
account="$(aws sts get-caller-identity --query Account --output text)"
[[ "$account" == "$EXPECTED_AWS_ACCOUNT_ID" ]] || { echo 'Cuenta AWS inesperada' >&2; exit 1; }
cluster_arn="$(aws eks describe-cluster --name entradasya-test --region sa-east-1 --query cluster.arn --output text)"
[[ "$(kubectl config current-context)" == "$cluster_arn" ]] || { echo 'Contexto Kubernetes inesperado' >&2; exit 1; }
vpc_id="$(aws eks describe-cluster --name entradasya-test --region sa-east-1 --query cluster.resourcesVpcConfig.vpcId --output text)"
policy_name=EntradasYaTestALBPolicy
policy_arn="arn:aws:iam::$account:policy/$policy_name"
if ! aws iam get-policy --policy-arn "$policy_arn" >/dev/null 2>&1; then
  tmp_dir="$(mktemp -d)"
  trap 'rm -rf "$tmp_dir"' EXIT
  curl -fsSL https://raw.githubusercontent.com/kubernetes-sigs/aws-load-balancer-controller/v3.6.3/docs/install/iam_policy.json -o "$tmp_dir/iam-policy.json"
  aws iam create-policy --policy-name "$policy_name" \
    --policy-document "file://$tmp_dir/iam-policy.json" \
    --tags Key=managed-by,Value=entradasya-eks-test >/dev/null
fi
eksctl create iamserviceaccount \
  --cluster entradasya-test --region sa-east-1 \
  --namespace kube-system --name aws-load-balancer-controller \
  --role-name EntradasYaTestALBControllerRole \
  --attach-policy-arn "$policy_arn" --approve
helm repo add eks https://aws.github.io/eks-charts --force-update
helm repo update eks
helm upgrade --install aws-load-balancer-controller eks/aws-load-balancer-controller \
  --namespace kube-system --set clusterName=entradasya-test \
  --set serviceAccount.create=false --set serviceAccount.name=aws-load-balancer-controller \
  --set region=sa-east-1 --set vpcId="$vpc_id" --set replicaCount=1 \
  --wait --timeout 600s
kubectl -n kube-system rollout status deployment/aws-load-balancer-controller --timeout=300s
