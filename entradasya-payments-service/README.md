# payments-service

Simulador local de pagos de EntradasYa. No procesa dinero real y solo acepta llamadas internas de `orders-service`.

## Reglas de la v1

- Una tarjeta de prueba terminada en `0000` devuelve `REJECTED`.
- Cualquier otra tarjeta con formato y vigencia válidos devuelve `APPROVED`.
- Solo se procesan montos positivos en `BOB`.
- `orderId` es único y funciona como clave de idempotencia.
- Repetir la misma orden con el mismo monto y moneda devuelve la transacción existente.
- Repetirla con otro monto o moneda devuelve `IDEMPOTENCY_CONFLICT`.
- Solo se persisten los últimos cuatro dígitos. El número completo, titular, vencimiento y CVV no se guardan ni se registran en logs.

## Endpoints internos

| Método | Ruta | Uso |
|---|---|---|
| `POST` | `/internal/payments` | Procesar un pago idempotente |
| `GET` | `/internal/payments/orders/:orderId` | Consultar el resultado de una orden |
| `GET` | `/health/live` | Estado del proceso |
| `GET` | `/health/ready` | Disponibilidad de PostgreSQL |

Las rutas `/internal` requieren `X-Internal-Api-Key`. El servicio escucha solamente en `127.0.0.1` durante la v1 local.

Ejemplo de solicitud interna:

```json
{
  "orderId": "UUID",
  "amount": 240,
  "currency": "BOB",
  "payment": {
    "cardNumber": "4111111111111111",
    "cardHolder": "CLIENTE PRUEBA",
    "expiryMonth": 12,
    "expiryYear": 2030,
    "cvv": "123"
  }
}
```

## Base de datos local

1. Cambia `change-me` en `.env` y `../../scripts/database/04-create-payments-database.sql`.
2. Ejecuta el script con una cuenta administradora de PostgreSQL.
3. Desde la raíz ejecuta `pnpm db:payments:deploy`.

## Desarrollo

```bash
pnpm --filter payments-service dev
pnpm --filter payments-service test
pnpm --filter payments-service test:e2e
pnpm --filter payments-service build
```
