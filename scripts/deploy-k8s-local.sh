#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"
export PATH="$HOME/.local/bin:$PATH"

for command_name in kubectl python3 cosign; do
  command -v "$command_name" >/dev/null || { echo "Falta $command_name en WSL" >&2; exit 1; }
done
[[ "$(kubectl config current-context)" == "kind-entradasya" ]] || {
  echo 'El contexto activo debe ser kind-entradasya' >&2
  exit 1
}
[[ -f .env && -f .env.images ]] || { echo 'Faltan .env o .env.images' >&2; exit 1; }
export K8S_LOCAL_WEB_URL="${K8S_LOCAL_WEB_URL:-http://$(hostname -I | awk '{print $1}'):18080}"

case "${1:-}" in
  '') ;;
  --preview)
    for service in payments notifications; do
      docker build -t "entradasya-${service}-service:k8s-local" "entradasya-${service}-service"
    done
    kind load docker-image entradasya-payments-service:k8s-local \
      entradasya-notifications-service:k8s-local --name entradasya
    export K8S_PREVIEW_LOCAL_FIXES=1
    ;;
  *) echo "Opción desconocida: $1" >&2; exit 1 ;;
esac

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

# Renderiza solo referencias GHCR con digest y verifica su firma antes de crear Pods.
python3 - "$repo_root" "$tmp_dir/workloads.yaml" <<'PY'
from pathlib import Path
import re
import subprocess
import sys
import os

root, output = map(Path, sys.argv[1:])
expected = {
    'AUTH': 'entradasya-auth-service',
    'EVENTS': 'entradasya-events-service',
    'ORDERS': 'entradasya-orders-service',
    'PAYMENTS': 'entradasya-payments-service',
    'TICKETS': 'entradasya-tickets-service',
    'NOTIFICATIONS': 'entradasya-notifications-service',
    'CHECKIN': 'entradasya-checkin-service',
    'WEB': 'entradasya-web',
}
values = {}
for line in (root / '.env.images').read_text(encoding='utf-8').splitlines():
    line = line.strip()
    if not line or line.startswith('#'):
        continue
    key, sep, value = line.partition('=')
    if not sep or key in values:
        raise SystemExit(f'Entrada repetida o inválida en .env.images: {key}')
    values[key] = value

template = (root / 'k8s/local/workloads.yaml.tpl').read_text(encoding='utf-8')
web_url = os.environ['K8S_LOCAL_WEB_URL']
if not re.fullmatch(r'https?://[A-Za-z0-9.:-]+', web_url):
    raise SystemExit('K8S_LOCAL_WEB_URL no tiene un formato válido')
template = template.replace('@@WEB_URL@@', web_url)
template = template.replace('@@STORAGE_CLASS@@', 'standard')
identity = 'https://github.com/keremyalex/entradasya/.github/workflows/devsecops-pipeline.yml@refs/heads/main'
for short_name, service in expected.items():
    key = f'{short_name}_IMAGE'
    image = values.get(key, '')
    pattern = rf'ghcr\.io/keremyalex/entradasya/{re.escape(service)}@sha256:[0-9a-f]{{64}}'
    if not re.fullmatch(pattern, image):
        raise SystemExit(f'Falta un digest válido para {key}')
    if os.environ.get('K8S_PREVIEW_LOCAL_FIXES') == '1' and short_name in ('PAYMENTS', 'NOTIFICATIONS'):
        image = f'{service}:k8s-local'
        print(f'Imagen local de prueba (sin firma): {service}', file=sys.stderr)
    else:
        print(f'Verificando firma: {service}', file=sys.stderr)
        subprocess.run([
            'cosign', 'verify', image,
            '--certificate-identity', identity,
            '--certificate-oidc-issuer', 'https://token.actions.githubusercontent.com',
        ], check=True, stdout=subprocess.DEVNULL)
    template = template.replace(f'@@{key}@@', image)

if '@@' in template:
    raise SystemExit('Quedaron imágenes sin reemplazar en el manifiesto')
output.write_text(template, encoding='utf-8')
PY

kubectl create namespace entradasya --dry-run=client -o yaml | kubectl apply -f -
kubectl -n entradasya create secret generic entradasya-runtime \
  --from-env-file=.env --dry-run=client -o yaml | kubectl apply -f -

kubectl -n entradasya create configmap entradasya-db-init \
  --from-file=01-init-dbs.sql=docker/postgres/init-dbs.sql \
  --from-file=02-apply-migrations.sh=k8s/local/02-apply-migrations.sh \
  --dry-run=client -o yaml | kubectl apply -f -

migration_args=()
for service in auth events orders payments tickets checkin; do
  migration="$(find "entradasya-${service}-service/prisma/migrations" -name migration.sql -type f | sort | head -n 1)"
  [[ -n "$migration" ]] || { echo "Falta migración de $service" >&2; exit 1; }
  migration_args+=("--from-file=${service}.sql=${migration}")
done
kubectl -n entradasya create configmap entradasya-db-migrations \
  "${migration_args[@]}" --dry-run=client -o yaml | kubectl apply -f -

bash scripts/configure-nginx-k8s-local.sh

kubectl -n entradasya apply -f "$tmp_dir/workloads.yaml"
for service in auth events orders payments tickets notifications checkin; do
  kubectl -n entradasya rollout restart "deployment/entradasya-${service}-service"
done
kubectl -n entradasya rollout status statefulset/entradasya-postgres --timeout=600s
kubectl -n entradasya rollout status deployment/entradasya-mailpit --timeout=300s
for service in auth events orders payments tickets notifications checkin; do
  kubectl -n entradasya rollout status "deployment/entradasya-${service}-service" --timeout=600s
done
kubectl -n entradasya rollout status deployment/entradasya-web --timeout=600s
kubectl -n entradasya get pods
echo 'Web y Mailpit: bash scripts/port-forward-k8s-local.sh'
