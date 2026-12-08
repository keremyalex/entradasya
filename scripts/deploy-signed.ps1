param(
  [string]$ConfigFile = '.env',
  [string]$ImagesFile = '.env.images'
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

foreach ($file in @($ConfigFile, $ImagesFile)) {
  if (-not (Test-Path -LiteralPath $file)) { throw "Falta $file" }
}
foreach ($command in @('docker', 'cosign')) {
  if (-not (Get-Command $command -ErrorAction SilentlyContinue)) { throw "Falta $command en PATH" }
}

$composeArgs = @('--env-file', $ConfigFile, '--env-file', $ImagesFile,
  '-f', 'docker-compose.yml', '-f', 'docker-compose.deploy.yml')
$configJson = & docker compose @composeArgs config --format json
if ($LASTEXITCODE -ne 0) { throw 'No se pudo validar Docker Compose' }
$config = $configJson | ConvertFrom-Json

$services = @(
  'entradasya-auth-service', 'entradasya-events-service',
  'entradasya-orders-service', 'entradasya-payments-service',
  'entradasya-tickets-service', 'entradasya-notifications-service',
  'entradasya-checkin-service', 'entradasya-web'
)
$identity = 'https://github.com/keremyalex/entradasya/.github/workflows/devsecops-pipeline.yml@refs/heads/main'
foreach ($service in $services) {
  $entry = $config.services.$service
  if ($null -eq $entry) { throw "Falta el servicio $service" }
  if ($null -ne $entry.build) { throw "El servicio $service todavía tiene build local" }
  $image = $entry.image
  $expected = '^ghcr\.io/keremyalex/entradasya/' + [regex]::Escape($service) + '@sha256:[0-9a-f]{64}$'
  if ($image -cnotmatch $expected) { throw "Imagen o digest inválido para $service" }
  Write-Host "Verificando firma: $service"
  & cosign verify $image --certificate-identity $identity `
    --certificate-oidc-issuer 'https://token.actions.githubusercontent.com' | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Firma no válida para $service" }
}

& docker compose @composeArgs up -d --no-build
if ($LASTEXITCODE -ne 0) { throw 'Falló el despliegue' }
