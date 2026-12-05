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

- **Multi-stage builds** (`builder` → `runner`) sobre `alpine:3.21` mínimo (sin `npm`, `yarn`, `corepack` ni `apk` en producción).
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
