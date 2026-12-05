# events-service

Servicio de catálogo, sectores y cupos de EntradasYa. Utiliza NestJS, Prisma y una base PostgreSQL independiente.

## Preparar PostgreSQL

1. Cambia `change-me` por la misma contraseña en `.env` y en `scripts/database/02-create-events-database.sql`.
2. Desde la raíz del repositorio abre una terminal con acceso a `psql`.
3. Ejecuta con tu usuario administrador:

```powershell
psql -U TU_USUARIO_ADMIN -d postgres -f scripts/database/02-create-events-database.sql
```

4. Desde la raíz del proyecto ejecuta:

```bash
pnpm db:events:deploy
```

## Datos demostrativos

Desde la raíz ejecuta el seed general para crear primero los usuarios y luego los eventos relacionados:

```bash
pnpm db:seed
```

Genera dos eventos publicados, uno en borrador y seis sectores. Usa identificadores fijos, por lo que puede ejecutarse varias veces sin duplicar registros. Las fechas se recalculan para permanecer en el futuro y la capacidad disponible conserva las unidades que ya se hubieran vendido.

## Ejecutar

```bash
pnpm --filter events-service dev
```

El servicio escucha en `http://localhost:3002`.

## Rutas públicas

- `GET /events`: cartelera futura publicada.
- `GET /events/:id`: detalle con sectores activos.
- `GET /media/event-images/:filename`: portada local.
- `GET /media/venue-maps/:filename`: plano de sectores.

## Rutas de organizador

Requieren JWT con rol `ORGANIZER`.

- `POST /organizer/events`: crear borrador.
- `GET /organizer/events`: listar eventos propios.
- `PATCH /organizer/events/:id`: editar borrador.
- `POST /organizer/events/:id/images`: subir `cover` y/o `sectorMap` como multipart.
- `POST /organizer/events/:id/sectors`: crear sector.
- `POST /organizer/events/:id/publish`: publicar.
- `POST /organizer/events/:id/cancel`: cancelar.

Un evento solo puede publicarse si tiene fecha futura, portada y al menos un sector activo.

## Rutas internas

Requieren el encabezado `X-Internal-Api-Key`.

- `POST /internal/capacity/reservations`
- `POST /internal/capacity/releases`

Ejemplo:

```json
{
  "orderId": "uuid",
  "eventId": "uuid",
  "sectorId": "uuid",
  "quantity": 2
}
```

Reservar dos veces la misma orden devuelve el primer resultado sin descontar nuevamente. Cambiar sector o cantidad para la misma orden produce un conflicto de idempotencia.

## Salud

- `GET /health/live`
- `GET /health/ready`

## Verificación

```bash
pnpm --filter events-service build
pnpm --filter events-service lint
pnpm --filter events-service test
pnpm --filter events-service test:e2e
```
