# 🐞 QA Playground — QA Shop

Tienda online de práctica para entrenar **automatización de pruebas**: UI, API REST, SQL e integración.
Incluye **bugs intencionales activables** para practicar su detección.

- **Stack:** Next.js 16 (App Router) + PostgreSQL (Neon) · despliegue en Vercel. Todo en planes gratuitos.
- **UI:** catálogo con búsqueda, filtros, orden y paginación · detalle · carrito · cupones · checkout · órdenes · login/registro.
- **API REST:** documentada con OpenAPI en [`/docs`](http://localhost:3000/docs) y [`/openapi.json`](public/openapi.json).
- **SQL:** esquema con migraciones (`db/migrations`) y datos semilla (`db/seed.sql`), con tabla de movimientos de inventario para validar efectos en la base.

---

## Índice
1. [Base de datos en Neon](#1-base-de-datos-en-neon)
2. [Correr en local](#2-correr-en-local)
3. [Desplegar en Vercel](#3-desplegar-en-vercel)
4. [Datos de prueba](#4-datos-de-prueba)
5. [API](#5-api)
6. [Bugs intencionales](#6-bugs-intencionales)
7. [Selectores para UI](#7-selectores-para-ui)
8. [Ideas de práctica](#8-ideas-de-práctica)

---

## 1. Base de datos en Neon

1. Entra a <https://console.neon.tech> y crea un proyecto (por ejemplo `qa-playground`). La región más cercana a Vercel es `AWS US East (N. Virginia)`.
2. En el dashboard del proyecto pulsa **Connect**.
3. Deja marcada la opción **Connection pooling** y copia la cadena de conexión. Se ve así:
   ```
   postgresql://neondb_owner:XXXX@ep-algo-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
4. **Esa cadena es un secreto.** Nunca la subas al repositorio: va sólo en `.env.local` (ignorado por git) y en las variables de entorno de Vercel.

## 2. Correr en local

Requisitos: Node.js 20 o superior.

```bash
git clone https://github.com/nicolasrod21/qa-playground.git
cd qa-playground
npm install
cp .env.example .env.local        # y pega tu DATABASE_URL de Neon
```

Carga las variables y prepara la base (crea tablas y datos semilla):

```bash
# macOS / Linux
export $(grep -v '^#' .env.local | xargs)
npm run db:migrate
npm run db:seed

npm run dev                         # http://localhost:3000
```

> En Windows (PowerShell): `$env:DATABASE_URL="postgresql://..."` antes de los comandos `npm run db:*`.
> `npm run dev` lee `.env.local` automáticamente; los scripts `db:*` necesitan la variable exportada.

| Script | Qué hace |
|---|---|
| `npm run db:migrate` | Aplica las migraciones pendientes de `db/migrations/` (registradas en `schema_migrations`). |
| `npm run db:seed` | **Borra todos los datos** y carga `db/seed.sql`. |
| `npm run db:reset` | Migra y vuelve a sembrar. |
| `npm run lint` | Chequeo de tipos de TypeScript. |

También puedes usar Postgres local en vez de Neon: `DATABASE_URL=postgres://usuario:pass@localhost:5432/qa_playground`.

## 3. Desplegar en Vercel

1. Entra a <https://vercel.com/new> e **importa** el repositorio `nicolasrod21/qa-playground` (si no aparece, pulsa *Adjust GitHub App Permissions* y dale acceso al repo).
2. Framework: **Next.js** (se detecta solo). No cambies los comandos de build.
3. Abre **Environment Variables** y agrega:
   | Nombre | Valor | Obligatoria |
   |---|---|---|
   | `DATABASE_URL` | la cadena de Neon del paso 1 | Sí |
   | `ADMIN_PASSWORD` | contraseña del usuario `admin@qa.test` (inventa una larga, 12+ caracteres) | Sí, si quieres usar el admin |
   | `RESET_TOKEN` | una contraseña larga inventada por ti | Opcional (para resetear la base desde CI y saltarse el rate limit) |
   | `QA_BUGS_DEFAULT` | ids de bugs separados por coma, o `all` | Opcional |
4. Pulsa **Deploy**.

En cada despliegue Vercel ejecuta `npm run vercel-build`, que **aplica las migraciones** y **siembra los datos sólo si la base está vacía**. No necesitas correr nada a mano.

Comprueba que funciona en `https://<tu-proyecto>.vercel.app/api/health` → `{"status":"ok","database":"ok"}`.

> Plan gratuito: las funciones de Vercel Hobby tienen límite de tiempo y Neon free suspende la base tras 5 min sin uso, así que la **primera petición** después de un rato puede tardar 1–3 s. Es normal (y buena práctica para tus esperas).

## 4. Datos de prueba

**Usuarios**

| Email | Contraseña | Rol / caso |
|---|---|---|
| `ana@qa.test` | `Password123!` | cliente |
| `luis@qa.test` | `Password123!` | cliente |
| `admin@qa.test` | la de tu variable `ADMIN_PASSWORD` | admin (CRUD de productos, cupones, reset) |
| `bloqueado@qa.test` | `Password123!` | cuenta bloqueada → `423` |

> La contraseña del admin **no está en el repo**: como el sitio es público, cualquiera podría entrar como admin y borrar los datos. Se toma de `ADMIN_PASSWORD` en cada deploy, en `npm run db:seed` y en cada reset. Sin esa variable el admin queda sin contraseña utilizable.

**Cupones**

| Código | Regla | Resultado esperado |
|---|---|---|
| `BIENVENIDA10` | 10 % | válido |
| `FIJO5` | 5.00 fijos, subtotal mínimo 20.00 | válido si subtotal ≥ 20 |
| `MEGA50` | 50 % con tope de 30.00, mínimo 100.00 | prueba de valores límite |
| `UNSOLOUSO` | 20 %, 1 solo uso | válido la primera vez, luego `COUPON_USAGE_LIMIT` |
| `VENCIDO20` | vencido | `422 COUPON_EXPIRED` |
| `AGOTADO15` | límite alcanzado | `422 COUPON_USAGE_LIMIT` |
| `INACTIVO` | desactivado | `422 COUPON_INACTIVE` |

**Tarjetas (pago simulado)**: `4111 1111 1111 1111` aprobada · `4000 0000 0000 0002` rechazada (`402`) · cualquier número que no pase Luhn → `400`.

**Productos interesantes**: *Lámpara de Escritorio* (stock 1), *Webcam HD* y *Mancuernas* (agotados), *Aspiradora Robot* (inactiva, no aparece en el catálogo), *Cable USB-C* (0.99).

**Rate limiting**: el login responde `429 TOO_MANY_REQUESTS` (con header `Retry-After`) tras 20 intentos fallidos por IP en 5 minutos, y el registro tras 10 registros por IP en 10 minutos. Si tus suites de CI hacen muchos logins, envía el header `X-Reset-Token: <RESET_TOKEN>` y el límite no se aplica. También es un buen caso de prueba.

**Volver al estado inicial**: `POST /api/admin/reset` como admin, o con el header `X-Reset-Token: <RESET_TOKEN>`. Ideal para el `beforeAll` de tus suites.

## 5. API

Documentación interactiva en `/docs` (Swagger UI) y especificación en `/openapi.json` (impórtala en Postman/Insomnia).

| Método | Ruta | Auth |
|---|---|---|
| GET | `/api/health` | — |
| GET | `/api/bugs` | — |
| POST | `/api/auth/register` · `/api/auth/login` | — |
| POST | `/api/auth/logout` · GET `/api/auth/me` | usuario |
| GET | `/api/categories` · `/api/products` · `/api/products/{id}` | — |
| POST · PUT · DELETE | `/api/products` · `/api/products/{id}` | admin |
| GET · DELETE | `/api/cart` | usuario |
| POST | `/api/cart/items` | usuario |
| PATCH · DELETE | `/api/cart/items/{productId}` | usuario |
| POST | `/api/coupons/validate` | usuario |
| GET | `/api/coupons` | admin |
| POST | `/api/checkout` | usuario |
| GET | `/api/orders` · `/api/orders/{id}` | usuario |
| POST | `/api/orders/{id}/cancel` | usuario |
| POST | `/api/admin/reset` | admin o `X-Reset-Token` |

Autenticación: `POST /api/auth/login` devuelve `{ token, user }` y además setea la cookie `qa_session`. Usa `Authorization: Bearer <token>`.

Errores siempre con el mismo formato:
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Hay campos con errores", "details": { "email": "El email no es válido" } } }
```

Ejemplo rápido:
```bash
BASE=http://localhost:3000
TOKEN=$(curl -s -X POST $BASE/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"ana@qa.test","password":"Password123!"}' | jq -r .token)
curl -s -X POST $BASE/api/cart/items -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"productId":1,"quantity":2}'
```

### Modelo de datos (SQL)

`users` · `sessions` · `categories` · `products` · `carts` · `cart_items` · `coupons` · `orders` · `order_items` · `inventory_movements` · `schema_migrations`

Consultas útiles para validar integraciones:
```sql
-- ¿El checkout descontó stock y registró el movimiento?
SELECT p.name, p.stock, m.change, m.reason, m.order_id
  FROM inventory_movements m JOIN products p ON p.id = m.product_id
 WHERE m.order_id = 1;

-- ¿Cuadra el total guardado con el de las líneas?
SELECT o.id, o.subtotal, o.discount, o.total, sum(i.line_total) AS suma_lineas
  FROM orders o JOIN order_items i ON i.order_id = o.id
 GROUP BY o.id HAVING o.subtotal <> sum(i.line_total) OR o.total <> o.subtotal - o.discount;

-- Stock actual vs. suma de movimientos
SELECT p.id, p.name, p.stock, coalesce(sum(m.change), 0) AS segun_movimientos
  FROM products p LEFT JOIN inventory_movements m ON m.product_id = p.id
 GROUP BY p.id HAVING p.stock <> coalesce(sum(m.change), 0);
```
Puedes ejecutarlas desde el **SQL Editor** de Neon o desde tus tests con cualquier cliente Postgres.

## 6. Bugs intencionales

Por defecto la app funciona **correctamente**. Activa bugs para practicar:

- **UI:** página `/bugs` → marca los que quieras → *Guardar* (se guarda en la cookie `qa_bugs` de tu navegador).
- **API:** header `X-QA-Bugs: search-case-sensitive,coupon-expired-accepted` (o `all` / `none`) en cada petición.
- **Para todos:** variable de entorno `QA_BUGS_DEFAULT` en Vercel.

| Id | Área | Qué pasa |
|---|---|---|
| `login-user-enumeration` | Seguridad | El login dice si el email existe o si la contraseña es incorrecta |
| `register-accepts-invalid-email` | API | El registro acepta emails inválidos |
| `search-case-sensitive` | API | La búsqueda distingue mayúsculas |
| `pagination-off-by-one` | API | La página 2+ repite el último producto de la anterior |
| `price-filter-exclusive` | API | `maxPrice` excluye el valor límite |
| `cart-wrong-status-code` | API | `POST /api/cart/items` responde 200 en vez de 201 |
| `cart-ignores-stock` | API | El carrito acepta más unidades que el stock |
| `cart-total-rounding` | API | El subtotal pierde los centavos |
| `coupon-expired-accepted` | API | Se aceptan cupones vencidos |
| `checkout-stock-not-decremented` | SQL | El checkout no descuenta stock ni registra movimiento |
| `order-total-mismatch` | SQL | La API devuelve el total con descuento pero en BD se guarda sin descuento |
| `products-slow-response` | Rendimiento | `GET /api/products` tarda 2–5 s |
| `ui-add-to-cart-double` | UI | "Agregar al carrito" suma 2 unidades |
| `ui-cart-badge-stale` | UI | El contador del carrito no se actualiza |
| `ui-checkout-validation-missing` | UI | El checkout no muestra los errores por campo |

`GET /api/bugs` devuelve el catálogo y cuáles están activos para tu petición.

## 7. Selectores para UI

Todos los elementos interactivos tienen `data-testid` estables. Algunos:

| Pantalla | Selectores |
|---|---|
| Header | `nav-catalog`, `nav-cart`, `cart-count`, `user-greeting`, `logout-button`, `nav-login` |
| Catálogo | `search-input`, `category-select`, `min-price-input`, `max-price-input`, `sort-select`, `in-stock-checkbox`, `search-button`, `product-card-{id}`, `add-to-cart-{id}`, `next-page`, `prev-page`, `page-indicator` |
| Login / registro | `email-input`, `password-input`, `login-button`, `login-error`, `fullname-input`, `register-button`, `error-{campo}` |
| Carrito | `cart-item-{productId}`, `item-quantity`, `remove-item`, `coupon-input`, `apply-coupon`, `coupon-error`, `summary-subtotal`, `summary-discount`, `summary-total`, `go-to-checkout` |
| Checkout | `fullName-input`, `address-input`, `city-input`, `postalCode-input`, `phone-input`, `cardNumber-input`, `expiry-input`, `cvv-input`, `place-order-button`, `checkout-error`, `error-shipping-postalCode` |
| Orden | `order-success`, `order-id`, `order-status`, `order-total`, `cancel-order`, `confirm-cancel` |
| Bugs | `bug-toggle-{id}`, `save-bugs`, `enable-all-bugs`, `disable-all-bugs` |

Los precios se muestran siempre con el formato `$1234.50`.

## 8. Ideas de práctica

- **UI (Playwright / Cypress / Selenium):** flujo completo de compra, filtros combinados, paginación, validaciones de formularios, sesión expirada, Page Object Model.
- **API (Postman / REST Assured / Playwright request / Karate):** contratos contra el OpenAPI, códigos de estado, casos negativos, valores límite de cupones, autorización (cliente vs admin).
- **SQL:** verificar efectos del checkout y la cancelación en `products`, `orders`, `inventory_movements` y `coupons.used_count`.
- **Integración / E2E:** crear datos por API, verificar en UI y validar en BD; reset de datos con `/api/admin/reset` en CI (GitHub Actions).
- **Caza de bugs:** activa un bug al azar sin mirar cuál y comprueba si tu suite lo detecta.
