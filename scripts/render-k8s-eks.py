#!/usr/bin/env python3
"""Render EKS workloads from verified, digest-pinned GHCR images."""

import argparse
from pathlib import Path
import re
import subprocess


SERVICES = {
    "AUTH": "entradasya-auth-service",
    "EVENTS": "entradasya-events-service",
    "ORDERS": "entradasya-orders-service",
    "PAYMENTS": "entradasya-payments-service",
    "TICKETS": "entradasya-tickets-service",
    "NOTIFICATIONS": "entradasya-notifications-service",
    "CHECKIN": "entradasya-checkin-service",
    "WEB": "entradasya-web",
}
IDENTITY = "https://github.com/keremyalex/entradasya/.github/workflows/devsecops-pipeline.yml@refs/heads/main"
ISSUER = "https://token.actions.githubusercontent.com"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--web-url", required=True)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    if not re.fullmatch(r"https?://[A-Za-z0-9.:-]+", args.web_url):
        parser.error("WEB_URL inválida")

    root = Path(__file__).resolve().parent.parent
    values: dict[str, str] = {}
    for raw in (root / ".env.images").read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        key, sep, value = line.partition("=")
        if not sep or key in values:
            parser.error(f"Entrada repetida o inválida en .env.images: {key}")
        values[key] = value

    manifest = (root / "k8s/shared/workloads.yaml.tpl").read_text(encoding="utf-8")
    manifest = manifest.replace("@@WEB_URL@@", args.web_url)
    manifest = manifest.replace("@@STORAGE_CLASS@@", "entradasya-gp3")
    for short_name, service in SERVICES.items():
        key = f"{short_name}_IMAGE"
        image = values.get(key, "")
        expected = rf"ghcr\.io/keremyalex/entradasya/{re.escape(service)}@sha256:[0-9a-f]{{64}}"
        if not re.fullmatch(expected, image):
            parser.error(f"Falta un digest válido para {key}")
        subprocess.run(
            ["cosign", "verify", image,
             "--certificate-identity", IDENTITY,
             "--certificate-oidc-issuer", ISSUER],
            check=True, stdout=subprocess.DEVNULL,
        )
        manifest = manifest.replace(f"@@{key}@@", image)
        print(f"Firma verificada: {service}")
    if "@@" in manifest:
        parser.error("Quedaron marcadores sin reemplazar en el manifiesto")
    args.output.write_text(manifest, encoding="utf-8")


if __name__ == "__main__":
    main()
