#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
[[ "$(kubectl config current-context)" == 'kind-entradasya' ]]

helm repo add falcosecurity https://falcosecurity.github.io/charts --force-update
helm repo update falcosecurity
helm upgrade --install falco falcosecurity/falco \
  --version 9.2.2 \
  --namespace falco --create-namespace \
  --set driver.kind=modern_ebpf \
  --set tty=true \
  --wait --timeout 600s
kubectl -n falco get pods
echo 'Alertas: kubectl -n falco logs -l app.kubernetes.io/name=falco -c falco -f'
