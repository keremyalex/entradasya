#!/usr/bin/env bash
set -euo pipefail
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"
export PATH="$HOME/.local/bin:$PATH"

dns_ip="$(kubectl -n kube-system get service kube-dns -o jsonpath='{.spec.clusterIP}')"
[[ "$dns_ip" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || { echo 'No se encontró la IP de CoreDNS' >&2; exit 1; }

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT
python3 - "$dns_ip" "$tmp_dir/nginx.conf" <<'PY'
from pathlib import Path
import re
import sys

dns_ip, output_path = sys.argv[1:]
source = Path('entradasya-web/nginx.conf').read_text(encoding='utf-8')
source = source.replace('resolver 127.0.0.11', f'resolver {dns_ip}')
source = re.sub(
    r'http://(entradasya-[a-z-]+)(?=:\d+)',
    r'http://\1.entradasya.svc.cluster.local',
    source,
)
Path(output_path).write_text(source, encoding='utf-8')
PY

kubectl -n entradasya create configmap entradasya-nginx \
  --from-file=nginx.conf="$tmp_dir/nginx.conf" --dry-run=client -o yaml | kubectl apply -f -
if kubectl -n entradasya get deployment entradasya-web >/dev/null 2>&1; then
  kubectl -n entradasya rollout restart deployment/entradasya-web
  kubectl -n entradasya rollout status deployment/entradasya-web --timeout=180s
fi
