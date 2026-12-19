#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
bin_dir="$HOME/.local/bin"
mkdir -p "$bin_dir"

download_verified() {
  url="$1"
  checksum="$2"
  target="$3"
  if [[ -x "$target" ]]; then return; fi
  curl -fL --retry 3 -o "${target}.download" "$url"
  printf '%s  %s\n' "$checksum" "${target}.download" | sha256sum --check -
  mv "${target}.download" "$target"
  chmod 0755 "$target"
}

download_verified \
  'https://kind.sigs.k8s.io/dl/v0.33.0/kind-linux-amd64' \
  'aee6151561422756b764a4ae28e7f44cda5af5a9eead3cc9985112b1de8d8e0d' \
  "$bin_dir/kind"
download_verified \
  'https://github.com/sigstore/cosign/releases/download/v3.1.7/cosign-linux-amd64' \
  '51c91de4d1a42872db0067b48518175e8cb08f6c1d53c21bdc8cb1c552f53afe' \
  "$bin_dir/cosign"

kubectl_version='v1.38.0'
if [[ ! -x "$bin_dir/kubectl" ]]; then
  curl -fL --retry 3 -o "$bin_dir/kubectl.download" \
    "https://dl.k8s.io/release/${kubectl_version}/bin/linux/amd64/kubectl"
  curl -fL --retry 3 -o "$bin_dir/kubectl.sha256" \
    "https://dl.k8s.io/release/${kubectl_version}/bin/linux/amd64/kubectl.sha256"
  printf '%s  %s\n' "$(cat "$bin_dir/kubectl.sha256")" "$bin_dir/kubectl.download" | sha256sum --check -
  mv "$bin_dir/kubectl.download" "$bin_dir/kubectl"
  chmod 0755 "$bin_dir/kubectl"
  rm -f "$bin_dir/kubectl.sha256"
fi

helm_version='v4.3.3'
if [[ ! -x "$bin_dir/helm" ]]; then
  helm_archive="$(mktemp)"
  helm_dir="$(mktemp -d)"
  trap 'rm -f "$helm_archive"; rm -rf "$helm_dir"' EXIT
  curl -fL --retry 3 -o "$helm_archive" \
    "https://get.helm.sh/helm-${helm_version}-linux-amd64.tar.gz"
  expected_checksum="$(curl -fsSL "https://get.helm.sh/helm-${helm_version}-linux-amd64.tar.gz.sha256sum" | awk '{print $1}')"
  printf '%s  %s\n' "$expected_checksum" "$helm_archive" | sha256sum --check -
  tar -xzf "$helm_archive" -C "$helm_dir" linux-amd64/helm
  mv "$helm_dir/linux-amd64/helm" "$bin_dir/helm"
  chmod 0755 "$bin_dir/helm"
fi

export PATH="$bin_dir:$PATH"
if ! kind get clusters | grep -qx entradasya; then
  kind create cluster --config "$repo_root/k8s/local/kind.yaml"
fi
kubectl config use-context kind-entradasya
kubectl get nodes
