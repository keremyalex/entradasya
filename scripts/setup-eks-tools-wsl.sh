#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
for tool in curl tar sha256sum python3; do
  command -v "$tool" >/dev/null || { echo "Falta $tool en Ubuntu WSL" >&2; exit 1; }
done
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT
mkdir -p "$HOME/.local/bin"

if ! command -v aws >/dev/null; then
  curl -fsSL https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip -o "$tmp_dir/awscli.zip"
  python3 - "$tmp_dir/awscli.zip" "$tmp_dir" <<'PY'
from pathlib import Path
import os
import stat
import sys
import zipfile

archive, destination = sys.argv[1:]
with zipfile.ZipFile(archive) as bundle:
    for item in bundle.infolist():
        path = Path(bundle.extract(item, destination))
        mode = item.external_attr >> 16
        if mode and not item.is_dir():
            os.chmod(path, stat.S_IMODE(mode))
PY
  bash "$tmp_dir/aws/install" --install-dir "$HOME/.local/share/aws-cli" --bin-dir "$HOME/.local/bin"
fi

if ! command -v eksctl >/dev/null; then
  version=v0.234.0
  archive=eksctl_Linux_amd64.tar.gz
  base="https://github.com/eksctl-io/eksctl/releases/download/$version"
  curl -fsSL "$base/$archive" -o "$tmp_dir/$archive"
  curl -fsSL "$base/eksctl_checksums.txt" -o "$tmp_dir/checksums.txt"
  (cd "$tmp_dir" && grep " $archive\$" checksums.txt | sha256sum --check)
  tar -xzf "$tmp_dir/$archive" -C "$tmp_dir" eksctl
  install -m 0755 "$tmp_dir/eksctl" "$HOME/.local/bin/eksctl"
fi

aws --version
eksctl version
kubectl version --client
helm version --short
