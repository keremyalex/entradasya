#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
[[ "$(kubectl config current-context)" == "${EXPECTED_KUBE_CONTEXT:-kind-entradasya}" ]] || {
  echo 'Contexto de Kubernetes inesperado' >&2
  exit 1
}

for deployment in $(kubectl -n entradasya get deployments -o name); do
  kubectl -n entradasya rollout status "$deployment" --timeout=120s
done
orders_pod="$(kubectl -n entradasya get pod -l app=entradasya-orders-service -o jsonpath='{.items[0].metadata.name}')"
kubectl -n entradasya exec "$orders_pod" -- node -e '
  Promise.all([
    fetch("http://entradasya-payments-service:3004/health/ready"),
    fetch("http://entradasya-notifications-service:3006/health/ready"),
  ]).then(async responses => {
    for (const response of responses) console.log(response.status, await response.text());
    if (responses.some(response => !response.ok)) process.exit(1);
  }).catch(error => { console.error(error); process.exit(1); });
'

kubectl -n entradasya port-forward service/entradasya-web 18081:8080 >/tmp/entradasya-k8s-web-port-forward.log 2>&1 &
web_pid=$!
kubectl -n entradasya port-forward service/entradasya-mailpit 18026:8025 >/tmp/entradasya-k8s-mailpit-port-forward.log 2>&1 &
mail_pid=$!
trap 'kill "$web_pid" "$mail_pid" 2>/dev/null || true' EXIT

for attempt in $(seq 1 30); do
  if curl -fs http://127.0.0.1:18081/health >/dev/null 2>&1 && curl -fs http://127.0.0.1:18026/ >/dev/null 2>&1; then break; fi
  sleep 1
done
curl -fsS http://127.0.0.1:18081/health
curl -fsS http://127.0.0.1:18081/api/events >/dev/null
curl -fsS http://127.0.0.1:18026/ >/dev/null
echo 'Web, API, pagos, notificaciones y Mailpit: OK'
