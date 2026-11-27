# API de contratos y pagos

Todas las rutas requieren `Authorization: Bearer <JWT>` y están limitadas al rol administrativo. Se aceptan los roles `admin`, `administrator` y `administrador` sin distinguir mayúsculas; se normalizan a `admin`. Las rutas llevan el prefijo global `/api`.

## Endpoints

| Método | Ruta | Acción |
| --- | --- | --- |
| `GET` | `/api/admin/contracts` | Lista contratos, cliente y cuotas |
| `POST` | `/api/admin/contracts` | Crea un contrato y sus cuotas |
| `PATCH` | `/api/admin/contracts/{contractId}` | Actualiza `title`, `description` o `status` |
| `POST` | `/api/admin/contracts/{contractId}/installments/{installmentId}/payments` | Registra el pago único de una cuota |

Las respuestas devuelven el contrato directamente e incluyen `client_name` e `installments`. Los importes se manejan como enteros positivos CLP; las cuotas deben sumar exactamente `total_amount`. La creación del contrato y sus cuotas se ejecuta en una transacción.

Los pagos aceptan los medios `transfer`, `cash`, `card` y `other`. La cuota se bloquea dentro de una transacción para evitar pagos duplicados concurrentes. Cuando se paga la última cuota, el contrato pasa automáticamente a `completed`. Un contrato `cancelled` no admite cambios ni pagos; un contrato `completed` no puede reactivarse ni cancelarse.

## Base de datos

Las tablas `contracts` y `contract_installments` están incluidas en `DATABASE_SETUP.sql`. En producción, donde TypeORM no sincroniza el esquema, ejecuta las dos sentencias `CREATE TABLE` y el índice `idx_contracts_client_id` en la base de datos antes de desplegar el backend.

## Errores

- `400`: datos inválidos, plan vacío, números de cuota duplicados o suma que no coincide.
- `401`: JWT ausente o inválido.
- `403`: rol distinto al administrativo.
- `404`: cliente, contrato o cuota inexistente.
- `409`: cuota ya pagada o contrato que no admite la operación.
