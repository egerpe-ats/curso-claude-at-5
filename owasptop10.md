# Auditoría OWASP Top 10 (2021) — `packages/api`

Auditoría estática y de solo lectura del código de `packages/api` (Express 5 + TypeScript + SQLite). Se repartió entre dos revisores en paralelo: A01–A05 y A06–A10. Los hallazgos duplicados entre ambos se han fusionado, y se indican todas las categorías OWASP que afectan a cada uno.

- **Fecha:** 2026-12-17
- **Versión del estándar:** OWASP Top 10 2021
- **Alcance:** `packages/api/src`, `package.json`, `package-lock.json` (raíz) y `scripts/seed.ts`. Los frontends solo se miraron donde afectan a la API.
- **Limitaciones:**
  - Es análisis estático. No se explotó nada en una instancia en ejecución.
  - No se pudo comprobar si existe un fichero `.env`. Un hook del proyecto bloqueó su lectura. `.gitignore` lo excluye y `git ls-files` no muestra ninguno versionado.
  - Las rutas son relativas a `packages/api/src/`. Los números de línea son orientativos y pueden variar entre revisores, por lo que, cuando se contradecían, se cita solo el fichero.

## Resumen

| Severidad | Nº |
|---|---|
| Crítica | 1 |
| Alta | 8 |
| Media | 9 |
| Baja | 6 |

| Categoría | Resultado |
|---|---|
| A01 Broken Access Control | Hallazgos (#2, #3, #17) |
| A02 Cryptographic Failures | Hallazgos (#1, #4, #22) |
| A03 Injection | **Sin inyección.** Todas las queries usan parámetros `?`. Solo hay un hallazgo menor de validación (#20) |
| A04 Insecure Design | Hallazgos (#5, #6, #10, #11) |
| A05 Security Misconfiguration | Hallazgos (#12, #13, #14, #23) |
| A06 Vulnerable Components | Hallazgos (#8, #18, #24) |
| A07 Identification & Authentication Failures | Hallazgos (#1, #4, #5, #7, #15, #16, #21) |
| A08 Software & Data Integrity Failures | Hallazgos (#6, #10, #19, #20). Sin deserialización insegura ni mass assignment |
| A09 Logging & Monitoring Failures | Hallazgos (#9, #12) |
| A10 SSRF | **Sin hallazgos.** La API no hace peticiones salientes |

## Índice (de más a menos crítico)

| # | Severidad | Hallazgo | OWASP |
|---|---|---|---|
| 1 | Crítica | Secreto JWT por defecto hardcodeado y `dotenv` nunca cargado | A02, A07 |
| 2 | Alta | Pedidos sin `authorize` ni control de propietario/tenant (IDOR) | A01 |
| 3 | Alta | Sin aislamiento multi-restaurante en platos e ingredientes | A01 |
| 4 | Alta | Credenciales por defecto del seed (contraseña = email, admin incluido) | A02, A07, A09 |
| 5 | Alta | Sin rate limiting ni protección contra fuerza bruta | A04, A07 |
| 6 | Alta | DoS por `quantity` sin límite al crear pedidos | A04, A08 |
| 7 | Alta | Sin política de contraseñas (se acepta la vacía) | A07, A04 |
| 8 | Alta | CVE en dependencias de runtime (`body-parser`, `proxy-addr`, `qs`, cadena `sqlite3`) | A06 |
| 9 | Alta | Sin logging de seguridad ni auditoría | A09 |
| 10 | Media | Creación de pedidos sin transacción ni validación de platos | A04, A08 |
| 11 | Media | Estados de pedido sin máquina de estados y precio sin histórico | A04 |
| 12 | Media | Errores internos expuestos al cliente y errores tragados sin log | A05, A09 |
| 13 | Media | CORS abierto a cualquier origen | A05 |
| 14 | Media | Sin cabeceras de seguridad (helmet) y `X-Powered-By` activo | A05 |
| 15 | Media | JWT sin revocación, con claims obsoletos hasta 8 h | A07, A01 |
| 16 | Media | Enumeración de usuarios (registro y tiempos del login) | A07, A02, A04 |
| 17 | Media | `GET /restaurants/:id` y la ruta pública exponen datos del propietario | A01 |
| 18 | Media | CVE críticos en `vitest`/`vite`/`esbuild` (solo desarrollo) | A06 |
| 19 | Baja | `price`/`quantity`/`limit` sin validación de tipo ni tope | A08, A04 |
| 20 | Baja | `logoUrl` sin validación de esquema | A08, A03 |
| 21 | Baja | Emails sin normalizar (sensibles a mayúsculas) | A07 |
| 22 | Baja | Sin HTTPS/HSTS en la API y token en `localStorage` en el frontend | A02 |
| 23 | Baja | Parseo de JSON malformado devuelve 500, límite de body implícito, `PORT` sin validar | A05 |
| 24 | Baja | `dotenv` declarado pero sin uso | A06 |

---

## Crítica

### 1. Secreto JWT por defecto hardcodeado y `dotenv` nunca cargado
- **OWASP:** A02 Cryptographic Failures, A07 Authentication Failures
- **Ficheros:**
  - `contexts/shared/infrastructure/http/middlewares.ts:4` usa `process.env.JWT_SECRET || 'super-secret-resttek-key'`.
  - `contexts/employee/infrastructure/BcryptAuthService.ts:5` repite el mismo literal para firmar.
  - `package.json` declara `dotenv`, pero ningún fichero de `src` lo importa.
- **Problema:**
  - Si `JWT_SECRET` no está en el entorno real del proceso, la API firma y verifica con un secreto público (está en el repositorio), sin aviso ni fallo al arrancar.
  - Un `.env` no se leería, porque nadie ejecuta `dotenv.config()`. Por eso es probable que un despliegue use el secreto por defecto.
  - El secreto está duplicado en dos ficheros.
  - `authenticate` (`middlewares.ts:25-26`) confía en `role` y `restaurantId` del payload y no comprueba que el usuario exista.
- **Explotación:**
  1. El atacante firma `jwt.sign({id:'x', role:'admin', restaurantId:null}, 'super-secret-resttek-key')`.
  2. Envía `Authorization: Bearer <token>`.
  3. Obtiene control total de la API, sin credenciales: crear empleados admin, listar usuarios, editar restaurantes y platos.
- **Recomendación:**
  - Quitar el fallback y abortar el arranque si falta `JWT_SECRET` o tiene menos de 32 caracteres.
  - Centralizarlo en un único módulo de configuración que cargue `dotenv/config`.
  - Fijar `algorithms: ['HS256']` en `jwt.verify` y añadir `issuer`/`audience`.
  - Rotar el secreto.

---

## Alta

### 2. Pedidos sin `authorize` ni control de propietario/tenant (IDOR)
- **OWASP:** A01 Broken Access Control
- **Ficheros:**
  - `routes/order.routes.ts:14-18` solo aplica `authenticate`, sin `authorize`.
  - `controllers/order.controller.ts` (`getActiveOrders`, `getById`, `updateItemStatus`).
  - `services/order.service.ts` no compara nada con `req.user`.
- **Problema:**
  - `GET /orders/:id` devuelve cualquier pedido (con `clientId`, mesa, notas y platos) a cualquier usuario autenticado, aunque sea un `cliente` ajeno.
  - `GET /orders/active?restaurantId=X` lista los pedidos activos de cualquier restaurante.
  - `PATCH /orders/:orderId/items/:itemId/status` permite a cualquier usuario autenticado cambiar el estado de cualquier ítem de cualquier restaurante.
- **Explotación:** el registro público es abierto. Un cliente recién registrado enumera pedidos de otros restaurantes con `?restaurantId=rest-2`. También marca como `entregado` ítems de la cocina de otro local y la sabotea.
- **Recomendación:**
  - `authorize(['admin','manager','camarero','cocinero'])` en `/active` y en el PATCH.
  - Comprobar `req.user.restaurantId === order.restaurantId`, salvo para admin.
  - En `GET /orders/:id`, permitir solo al propietario (`clientId === user.id`) o al personal del restaurante del pedido.

### 3. Sin aislamiento multi-restaurante en platos e ingredientes
- **OWASP:** A01 Broken Access Control
- **Ficheros:**
  - `routes/dish.routes.ts:14-18` y `routes/ingredient.routes.ts:14-18`: `authorize` solo comprueba el rol y el `:restaurantId` de la URL nunca se compara con `req.user.restaurantId`.
  - `controllers/dish.controller.ts`, `services/dish.service.ts` y `controllers/ingredient.controller.ts`: `findById`/`update`/`delete` buscan por `id` sin verificar que pertenezca al restaurante de la ruta.
- **Explotación:**
  - Un `manager` de `rest-1` hace `POST /restaurants/rest-2/dishes` y crea platos en otro restaurante.
  - Hace `PUT`/`DELETE /restaurants/rest-1/dishes/<id-de-rest-2>` y modifica o borra platos ajenos, porque el `restaurantId` de la URL no se usa para filtrar.
  - Un `cocinero` o `manager` lee stock e ingredientes de otro restaurante.
- **Recomendación:**
  - Middleware `enforceTenant`: `req.user.role === 'admin' || req.user.restaurantId === req.params.restaurantId`.
  - Consultas con `WHERE id = ? AND restaurant_id = ?`.
  - Validar que los `ingredientId` de un plato pertenecen al mismo restaurante.

### 4. Credenciales por defecto del seed (contraseña = email, admin incluido)
- **OWASP:** A02, A07, A09 (se imprimen en consola)
- **Fichero:** `scripts/seed.ts:22` (admin), `:51` (resto de usuarios). Las contraseñas se imprimen en `:27`, `:56` y `:205-216`.
- **Problema:** `admin@resttek.com` y todos los empleados y clientes tienen como contraseña su propio email, algo documentado en `CLAUDE.md`. Nada impide ejecutar el seed contra una base de datos real, ni fuerza el cambio de contraseña, ni lo limita a `NODE_ENV=development`.
- **Explotación:** login con `admin@resttek.com` / `admin@resttek.com` en `POST /api/v1/auth/login`. Con ese token se accede a todos los endpoints de admin. Se combina con #5, que no limita los intentos.
- **Recomendación:**
  - Bloquear el seed si `NODE_ENV=production`.
  - Generar contraseñas aleatorias o leerlas de variables de entorno.
  - No imprimirlas.
  - Forzar el cambio en el primer login.

### 5. Sin rate limiting ni protección contra fuerza bruta
- **OWASP:** A04 Insecure Design, A07 Authentication Failures
- **Ficheros:** `app.ts:16-17` (solo `cors()` y `express.json()`), `routes/auth.routes.ts:6-7`. `package.json` no incluye ninguna librería de límite.
- **Problema:** intentos ilimitados en `/auth/login` y `/auth/register`, que además es abierto y sin verificación de email ni captcha.
- **Explotación:**
  - Fuerza bruta o credential stuffing contra el admin.
  - Registro masivo de cuentas, útil para abusar de #2 y #6.
  - Saturación de CPU con bcrypt.
- **Recomendación:**
  - `express-rate-limit` por IP y por email en `/auth/*` (por ejemplo 5–10 intentos cada 15 min).
  - Bloqueo temporal o backoff progresivo.
  - Configurar `trust proxy` correctamente.
  - Verificación de email en el registro.

### 6. DoS por `quantity` sin límite al crear pedidos
- **OWASP:** A04 Insecure Design, A08 Data Integrity
- **Ficheros:** `services/order.service.ts` (bucle `for (i < item.quantity)`), `repositories/order.repository.ts` (un `INSERT` secuencial por unidad), `controllers/order.controller.ts`.
- **Problema:** `quantity` se expande en una fila por unidad y no se valida su tipo, que sea entero ni su máximo. `items` tampoco se valida: si falta, lanza `TypeError`.
- **Explotación:** cualquier usuario autenticado, incluido un `cliente` recién registrado, envía `POST /api/v1/orders` con `{"restaurantId":"rest-1","items":[{"dishId":"<id>","quantity":100000000}]}`. El proceso agota memoria y CPU y la API deja de responder para todos.
- **Recomendación:**
  - Validar con un esquema (zod o similar): `Number.isInteger(quantity)` y `1 <= quantity <= 20`, `items.length <= 50`, longitud máxima de `notes`.
  - Guardar `quantity` en una sola fila en vez de expandirla.

### 7. Sin política de contraseñas (se acepta la vacía)
- **OWASP:** A07 Authentication Failures, A04
- **Ficheros:**
  - `contexts/employee/application/RegisterClientUseCase.ts:38` y `CreateEmployeeUseCase.ts:20-28` hashean la contraseña sin validarla.
  - `contexts/employee/domain/Employee.ts` solo valida que `passwordHash` no esté vacío, lo que siempre se cumple tras bcrypt.
- **Problema:** no hay longitud mínima ni control de tipo. `""` y `"1"` son aceptadas, porque bcrypt hashea la cadena vacía. Si no se envía `password`, bcrypt lanza un error y la API responde 500.
- **Explotación:** `POST /api/v1/auth/register` con `"password":""` crea una cuenta con contraseña vacía y devuelve un JWT directamente. Las contraseñas triviales se adivinan con facilidad (ver #5).
- **Recomendación:** validar que sea string, de 8–12 caracteres como mínimo y 72 bytes como máximo (límite de bcrypt), y contrastarla con una lista de contraseñas comunes.

### 8. CVE en dependencias de runtime
- **OWASP:** A06 Vulnerable and Outdated Components
- **Ficheros:** `packages/api/package.json` y `package-lock.json` raíz (`sqlite3@5.1.7`, `body-parser@2.2.2`, `qs@6.15.0`, `proxy-addr@2.0.7`, `tar@6.2.1`).
- **Hallazgos** (`npm audit -w @resttek/api --omit=dev`):
  - **`body-parser` 2.0.0–2.3.0 (alta):** DoS por límite inválido que desactiva el control de tamaño (`GHSA-v422-hmwv-36x6`) y DoS por bytes extra tras un cuerpo comprimido (`GHSA-27r3-jxmh-p828`). Es el parser de `express.json()` y es alcanzable sin autenticar.
  - **`proxy-addr` ≤2.0.7 (crítica según el aviso):** suplantación de IP (`GHSA-jqcg-44mw-7w3h`). Hoy no hay `trust proxy`, pero afectará a cualquier rate limit por IP que se añada (#5).
  - **`qs` 6.15.0 (moderada):** varios DoS.
  - **`sqlite3` 5.1.7 (alta):** arrastra `node-gyp`, `tar`, `cacache` y `@tootallnate/once`. Es riesgo de instalación/compilación (cadena de suministro), no de ejecución. El arreglo es `sqlite3@6.x`, un cambio mayor que hay que probar.
- **Contexto:** `npm audit` global da 62 vulnerabilidades (7 críticas, 25 altas), pero la mayoría es del árbol de Angular y queda fuera de `packages/api`.
- **Recomendación:** `npm audit fix`, planificar la subida de `sqlite3`, y añadir `npm audit --omit=dev` y Dependabot/Renovate al CI.

### 9. Sin logging de seguridad ni auditoría
- **OWASP:** A09 Logging and Monitoring Failures
- **Ficheros:** `contexts/shared/infrastructure/http/middlewares.ts:21-29,35-39` (401/403 sin registrar), `contexts/employee/application/LoginUseCase.ts`, `AuthController.ts`, `app.ts` (sin middleware de acceso).
- **Problema:** solo hay `console.log` de arranque en `server.ts`. No se registra ningún login correcto o fallido, token inválido, acceso denegado, alta de empleado ni cambio en restaurantes, platos o pedidos. Tampoco hay request-id ni alertas.
- **Explotación:** una fuerza bruta (#5), un admin creado con un token robado o un JWT falsificado (#1) no dejan ninguna traza.
- **Recomendación:** logger estructurado (pino) y middleware de acceso. Registrar eventos de auditoría con `userId`, IP, `requestId`, ruta y resultado, y enviarlos a un sistema centralizado con alertas por umbral de fallos.

---

## Media

### 10. Creación de pedidos sin transacción ni validación de platos
- **OWASP:** A04 Insecure Design, A08 Data Integrity
- **Ficheros:** `services/order.service.ts`, `repositories/order.repository.ts:44-56`.
- **Problema:**
  - Se inserta el pedido y luego cada ítem, sin transacción.
  - No se valida que `dishId` exista, esté `available` ni pertenezca a `restaurantId`.
  - `restaurantId` y `tableId` del body se aceptan tal cual.
  - Con `foreign_keys=ON`, un `dishId` inexistente falla en el INSERT del ítem después de insertar el pedido, y queda un pedido huérfano o parcial.
- **Explotación:** pedir platos no disponibles o de otro restaurante, suplantar cualquier mesa y dejar basura persistente en `/orders/active`.
- **Recomendación:** envolver en `BEGIN`/`COMMIT`/`ROLLBACK` y validar platos, restaurante y mesa antes de insertar.

### 11. Estados de pedido sin máquina de estados y precio sin histórico
- **OWASP:** A04 Insecure Design
- **Ficheros:** `services/order.service.ts` (cambio de estado de ítems), `config/database.ts` (`order_items` sin precio), `repositories/order.repository.ts` (lee `d.price` en vivo).
- **Problema:** se acepta cualquier transición (por ejemplo `entregado` → `pendiente`), sin control de qué rol puede hacer cada una. Al no guardar el precio en `order_items`, cambiar el precio de un plato reescribe los pedidos pasados.
- **Recomendación:** definir transiciones permitidas por rol y guardar un snapshot del precio en `order_items`.

### 12. Errores internos expuestos al cliente y errores tragados sin log
- **OWASP:** A05 Security Misconfiguration, A09 Logging
- **Ficheros:**
  - `controllers/order.controller.ts`: los `catch` devuelven `error.message` con 400 o convierten cualquier excepción en 400/500 sin registrarla.
  - `contexts/shared/infrastructure/http/errorHandler.ts:32`: el 500 genérico no registra `err`.
  - `middlewares.ts:28`: `catch {}` ignora la causa del fallo de `jwt.verify`.
- **Problema:** se filtran detalles del esquema, como `SQLITE_CONSTRAINT: FOREIGN KEY constraint failed` o `TypeError: request.items is not iterable`. A la vez, los fallos internos y los intentos de manipular el token son invisibles. El `errorHandler` común sí evita exponer stack traces.
- **Recomendación:** que `OrderController` delegue en `next(error)`, que el `errorHandler` registre siempre el error real (con stack y `requestId`) y que se registre la causa del fallo de `jwt.verify` sin incluir el token.

### 13. CORS abierto a cualquier origen
- **OWASP:** A05 Security Misconfiguration
- **Fichero:** `app.ts:16` (`app.use(cors())` sin opciones).
- **Problema:** `Access-Control-Allow-Origin: *`, sin lista blanca de los orígenes legítimos (4200/4201/4202 en desarrollo). Al usarse Bearer en cabecera y no cookies, no hay CSRF clásico, pero se amplía la superficie combinado con tokens en `localStorage` (#22).
- **Recomendación:** `cors({ origin: [lista por entorno], methods: [...] })`.

### 14. Sin cabeceras de seguridad (helmet) y `X-Powered-By` activo
- **OWASP:** A05 Security Misconfiguration
- **Fichero:** `app.ts:14-17`. `helmet` no está en `package.json`.
- **Problema:** faltan `X-Content-Type-Options`, `Strict-Transport-Security`, `Cache-Control` y `Content-Security-Policy`. Express anuncia `X-Powered-By: Express`.
- **Recomendación:** `app.use(helmet())` y `app.disable('x-powered-by')`.

### 15. JWT sin revocación, con claims obsoletos hasta 8 h
- **OWASP:** A07, A01
- **Ficheros:** `contexts/employee/infrastructure/BcryptAuthService.ts:18` (`expiresIn: '8h'`), `middlewares.ts:25-26`.
- **Problema:** `role` y `restaurantId` viajan en el token y `authenticate` no consulta la BD. No hay logout, lista de revocación ni refresh token. Un empleado despedido, con el rol cambiado o con el token robado conserva sus permisos hasta 8 h. El algoritmo no se fija en `verify`.
- **Recomendación:** access token corto (unos 15 min) más refresh token rotativo con revocación, `algorithms: ['HS256']`, y recargar el empleado en operaciones sensibles.

### 16. Enumeración de usuarios (registro y tiempos del login)
- **OWASP:** A07, A02, A04
- **Ficheros:**
  - `contexts/employee/application/RegisterClientUseCase.ts:33-36` lanza `DuplicatedEmailError` (400 con mensaje específico), lo que revela si un email existe.
  - `LoginUseCase.ts:29-35` devuelve error inmediatamente si el email no existe, sin ejecutar `bcrypt.compare`.
- **Problema:** el mensaje del login es el mismo en ambos casos, pero la diferencia de tiempo (~0 ms frente a ~60–100 ms de bcrypt) permite distinguir cuentas existentes.
- **Recomendación:** ejecutar siempre `bcrypt.compare` contra un hash ficticio cuando el usuario no existe, y dar una respuesta genérica en el registro (o verificar por correo).

### 17. `GET /restaurants/:id` y la ruta pública exponen datos del propietario
- **OWASP:** A01 Broken Access Control
- **Ficheros:** `routes/restaurant.routes.ts:16`, `controllers/restaurant.controller.ts:25-32`, `routes/restaurant.public.routes.ts:14`.
- **Problema:** `GET /restaurants/:id` no tiene `authorize` ni filtro de tenant (a diferencia de `GET /restaurants`). Devuelve email, teléfono y nombre del propietario. La ruta pública `/public/restaurants/:id` entrega esos mismos datos sin autenticación.
- **Recomendación:** que la ruta pública devuelva un DTO reducido (nombre, dirección, logo) y alinear `/restaurants/:id` con el filtro de tenant.

### 18. CVE críticos en `vitest`/`vite`/`esbuild` (solo desarrollo)
- **OWASP:** A06 Vulnerable and Outdated Components
- **Fichero:** `packages/api/package.json` (`vitest ^3.1.1` → 3.2.4; `vite 7.3.1`; `esbuild 0.27.4`).
- **Problema:** `vitest` ≤4.1.10 (crítica: lectura y ejecución de ficheros con Vitest UI activo) y `vite` 7.0.0–7.3.7 (crítica: path traversal y RCE accesible por red en el servidor de desarrollo). Solo aplican en desarrollo y CI con el servidor expuesto en red. No afectan a producción.
- **Recomendación:** `npm audit fix`, subir `vitest` y no exponer servidores de desarrollo fuera de localhost.

---

## Baja

### 19. `price`/`quantity`/`limit` sin validación de tipo ni tope
- **OWASP:** A08, A04
- **Ficheros:** `services/dish.service.ts:~103`, `services/ingredient.service.ts:~87`, `models/dish.model.ts`, `EmployeeController.ts:~38`.
- **Problema:**
  - `props.price <= 0` es falso para `"abc"`, `NaN` o `Infinity`. Se persisten valores no numéricos en una columna `REAL`.
  - El `limit` de la paginación de empleados no tiene tope, y en SQLite un `limit` negativo significa "sin límite".
  - Las listas públicas no se paginan.
- **Recomendación:** `Number.isFinite(price) && price > 0` con máximo y 2 decimales, `limit <= 100` y validación de esquema.

### 20. `logoUrl` sin validación de esquema
- **OWASP:** A08, A03
- **Ficheros:** `services/restaurant.service.ts`, `controllers/restaurant.controller.ts:17,72`.
- **Problema:** se acepta cualquier string (`javascript:`, `data:`, URL de tracking) y se sirve incluso en el endpoint público. Hoy `web-admin` usa `<img [src]>`, que Angular sanea, así que el riesgo es latente. Solo un admin puede escribirlo.
- **Recomendación:** validar con `new URL()`, aceptar solo `https:` y limitar la longitud.

### 21. Emails sin normalizar (sensibles a mayúsculas)
- **OWASP:** A07
- **Ficheros:** `contexts/shared/domain/value-objects/Email.ts`, índice `UNIQUE` de `employees.email` en `config/database.ts:163`.
- **Problema:** `Juan@x.com` y `juan@x.com` son cuentas distintas, lo que permite duplicados y suplantación visual. El login tampoco normaliza.
- **Recomendación:** pasar a minúsculas y `trim` en el value object, y `COLLATE NOCASE` en el índice.

### 22. Sin HTTPS/HSTS en la API y token en `localStorage` en el frontend
- **OWASP:** A02 Cryptographic Failures
- **Ficheros:** `server.ts:11` (`app.listen(PORT)` en HTTP plano, enlazado a todas las interfaces), `web-shared/src/lib/auth/auth.store.ts:18`.
- **Problema:** sin un proxy TLS delante, los Bearer tokens viajan en claro. En `localStorage` son robables ante cualquier XSS.
- **Recomendación:** terminar TLS en el proxy o balanceador, añadir HSTS (con helmet) y valorar una cookie `HttpOnly` + `SameSite`. También conviene subir el coste de bcrypt de 10 a 12.

### 23. JSON malformado devuelve 500, límite de body implícito, `PORT` sin validar
- **OWASP:** A05
- **Ficheros:** `errorHandler.ts:15-33`, `app.ts:17`, `server.ts:4`, `models/dish.model.ts:35,38`.
- **Problema:** el `SyntaxError` de body-parser y los `Error` genéricos acaban en 500 en vez de 400. `express.json()` usa el límite por defecto sin declararlo. `PORT` no se valida.
- **Recomendación:** `express.json({ limit: '100kb' })` explícito y mapear los errores de parseo a 400.

### 24. `dotenv` declarado pero sin uso
- **OWASP:** A06
- **Fichero:** `packages/api/package.json`.
- **Problema:** dependencia de producción sin ningún `import` en `src/`. Aumenta la superficie y oculta la falta de configuración real (ver #1).
- **Recomendación:** usarla o eliminarla.

---

## Verificado y correcto

- **SQL:** todas las queries de los repositorios, de `config/database.ts` y del seed usan parámetros `?`. En `SqliteEmployeeRepository.findAll` solo se concatenan literales fijos.
- **Sin ejecución de código:** no hay `eval`, `child_process`, plantillas HTML ni NoSQL, y la API solo devuelve JSON.
- **Contraseñas:** se guardan con bcrypt (10 rounds) y `passwordHash` nunca se devuelve en las respuestas.
- **Registro público:** fuerza `role: 'cliente'` y `restaurantId: null`, por lo que no permite escalar el rol.
- **Pedidos:** el `clientId` sale del JWT y no del body, y el precio se lee de la tabla `dishes`, no del cliente.
- **Mass assignment:** los controladores extraen campos explícitos del body.
- **Errores:** el `errorHandler` común devuelve un 500 genérico sin stack trace. `/health` solo devuelve `{status:'ok'}`.
- **SSRF:** no hay peticiones salientes en `src/`.
- **Repositorio:** `.env` y `*.db` están en `.gitignore`.

## Orden de arreglo sugerido

1. **#1** (JWT por defecto): un token falsificado da acceso total sin credenciales.
2. **#2, #3, #4**: control de acceso y credenciales por defecto.
3. **#5, #6, #7**: rate limit, DoS de pedidos y política de contraseñas.
4. **#8, #9**: dependencias y logging.
5. El resto, por severidad.
