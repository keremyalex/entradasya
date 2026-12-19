# EntradasYa

Plataforma de venta y gestión de entradas basada en arquitectura de **8 microservicios** (7 backends en **NestJS 11 + Prisma 7 + PostgreSQL** y 1 frontend en **React 19 + Vite + Nginx**), completamente dockerizada, endurecida y optimizada para producción.

## Arquitectura y servicios

| Servicio | Stack | Puerto interno | Imagen final |
|---|---|---:|---:|
| `entradasya-web` | React 19 + Vite + Nginx (reverse proxy) | `8080` *(expuesto)* | ~10.3 MB |
| `entradasya-auth-service` | NestJS 11 + Prisma 7 + Argon2 + JWT | `3001` | ~98.2 MB |
| `entradasya-events-service` | NestJS 11 + Prisma 7 + Multer | `3002` | ~98.6 MB |
| `entradasya-orders-service` | NestJS 11 + Prisma 7 | `3003` | ~98.6 MB |
| `entradasya-payments-service` | NestJS 11 + Prisma 7 | `3004` | ~98.1 MB |
| `entradasya-tickets-service` | NestJS 11 + Prisma 7 + PDFKit + QRCode | `3005` | ~115 MB |
| `entradasya-notifications-service` | NestJS 11 + Nodemailer | `3006` | ~88.6 MB |
| `entradasya-checkin-service` | NestJS 11 + Prisma 7 | `3007` | ~98.6 MB |
| `entradasya-postgres` | PostgreSQL 17 Alpine (6 BDs aisladas) | `5432` | — |
| `entradasya-mailpit` | Mailpit SMTP local | `1025` / `8025` *(UI)* | — |

## Seguridad y optimización Docker

- **Multi-stage builds** (`builder` → `runner`) sobre Alpine 3.22 para los backends y 3.24 para la web (sin `npm`, `yarn`, `corepack` ni `apk` en producción).
- **Sin `root`**: todos los servicios corren como `USER node` (UID 1000) o `USER nginx`.
- **Hardening en `docker-compose.yml`**: `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, `pids_limit: 128`, límites de RAM/CPU, `tmpfs` acotado y rotación de logs.
- **Red aislada**: los 7 backends y PostgreSQL no exponen puertos al host; todo el tráfico HTTP entra por `entradasya-web` (`:8080`).
- **Imágenes versionadas** mediante `IMAGE_TAG` (sin `:latest`).
- **Migraciones automáticas**: PostgreSQL crea las 6 bases de datos/usuarios independientes y aplica las migraciones SQL de Prisma en el primer arranque.

## Inicio rápido

1. Copia el archivo de variables de entorno:
   ```bash
   cp .env.example .env
   ```
2. Compila y levanta todo el stack:
   ```bash
   docker compose up -d --build
   ```
3. Verifica que los 10 contenedores estén sanos:
   ```bash
   docker compose ps
   ```

### URLs locales
- **Aplicación Web:** http://localhost:8080
- **Mailpit (bandeja de correos):** http://localhost:8025

### Comandos útiles
```bash
docker compose logs -f   # ver logs en tiempo real
docker compose down      # detener contenedores
docker compose down -v   # detener y reiniciar bases de datos desde cero
```

## Kubernetes local

El despliegue de prueba en Ubuntu WSL se documenta en [k8s/local/README.md](k8s/local/README.md). Usa `kind`, volúmenes persistentes y las imágenes de GHCR verificadas con Cosign.

El laboratorio temporal en AWS se documenta en [k8s/eks/README.md](k8s/eks/README.md). Requiere las ocho imágenes firmadas y permisos de EKS en la cuenta AWS.

## Imágenes firmadas en GHCR

Al enviar cambios a `main`, `.github/workflows/devsecops-pipeline.yml` audita los ocho servicios. Si pasan las comprobaciones, publica cada imagen en `ghcr.io/keremyalex/entradasya/`, la firma por digest con Cosign y verifica la firma con la identidad de este workflow. Los pull requests solo ejecutan las auditorías; no publican imágenes.

El job `release-manifest` entrega el artefacto **`signed-images`** con el archivo `.env.images`. Cada variable contiene una referencia inmutable `ghcr.io/...@sha256:...`. Descarga ese artefacto del run que quieras desplegar y coloca `.env.images` en la raíz del proyecto. Usa el checkout del mismo commit que produjo las imágenes, ya que PostgreSQL carga las migraciones SQL del checkout local al inicializar el volumen.

Para desplegar en Windows o PowerShell 7:

1. Crea `.env` a partir de `.env.example` y cambia `JWT_SECRET`, `INTERNAL_API_KEY` y `POSTGRES_PASSWORD` por valores propios. El SQL de inicialización también contiene contraseñas fijas de las seis bases; cámbialas junto con las `DATABASE_URL` antes de usar datos reales.
2. Si el paquete GHCR es privado, inicia sesión con `docker login ghcr.io` usando un token con permiso `read:packages`.
3. Instala `cosign` y ejecuta `./scripts/deploy-signed.ps1` desde PowerShell.

El script valida que las ocho referencias tengan digest, comprueba sus firmas y su identidad de GitHub Actions, y solo entonces ejecuta `docker compose up -d --no-build` con `docker-compose.deploy.yml`. El archivo base `docker-compose.yml` sigue sirviendo para desarrollo local. PostgreSQL y Mailpit son imágenes de terceros y no forman parte de las ocho firmas de este proyecto.

Para inspeccionar la configuración sin arrancar contenedores:

```bash
docker compose --env-file .env --env-file .env.images -f docker-compose.yml -f docker-compose.deploy.yml config
```

## Prueba de Falco en Ubuntu WSL2

Desde la terminal de Ubuntu, entra a este repositorio y usa el Docker Engine instalado **dentro de Ubuntu**. El archivo `docker-compose.falco.yml` inicia Falco por separado de los servicios de EntradasYa y usa la sonda modern eBPF para observar eventos del kernel de WSL2.

```bash
docker compose -f docker-compose.falco.yml up -d
docker compose -f docker-compose.falco.yml logs -f falco
```

En otra terminal de Ubuntu, genera una alerta de prueba sin mostrar el contenido del archivo:

```bash
sudo sh -c 'cat /etc/shadow >/dev/null'
```

En los registros debe aparecer `Sensitive file opened for reading by non-trusted program` con `file=/etc/shadow`.

Si también está levantado EntradasYa, puedes provocar la misma alerta **dentro del contenedor web**, sin imprimir el contenido del archivo:

```bash
docker exec -u 0 entradasya-web sh -c 'cat /etc/shadow >/dev/null'
docker logs entradasya-falco 2>&1 | grep 'container_name=entradasya-web'
```

La alerta debe indicar `container_name=entradasya-web`. Esta prueba controlada confirma que Falco observa un contenedor de la aplicación; no implica que bloquee la acción. En WSL, mantén abierta una terminal de Ubuntu durante la demostración, porque los servicios de `systemd` por sí solos no mantienen activa la distribución.

Para detener Falco:

```bash
docker compose -f docker-compose.falco.yml down
```

Falco requiere acceso a eventos del kernel y al socket de Docker. Esta configuración es para una demostración local en Ubuntu WSL2; la prueba se validó con Falco 0.45.2 y Docker Engine ejecutándose dentro de Ubuntu.
