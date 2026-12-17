<!-- resttek-plan:20261217-5-gestion-de-mesas -->

# Gestión de mesas

## Metadatos

| Campo            | Valor                                                                    |
| ---------------- | ------------------------------------------------------------------------ |
| Plan             | `20261217-5-gestion-de-mesas`                                            |
| Rama git         | `5-gestion-de-mesas`                                                     |
| Issue            | https://github.com/egerpe-ats/curso-claude-at-5/issues/5 (#5)            |
| Tipo             | feature                                                                  |
| Aplicaciones     | api, web-admin, web-empleados, web-clientes                              |
| Ejecución        | Paralela por aplicaciones (API, web-admin, web-empleados y web-clientes en paralelo; Documentación al final) |
| Fecha            | 2026-12-17                                                               |
| Estado           | Completado                                                               |
| Estimación total | ~245 min (30 tareas) |

## Tarea

Introducir el concepto de **mesa** en Resttek:

- **Administrador** (`web-admin`): CRUD de las mesas de cada restaurante. Una mesa tiene `id`, `número`, `descripción`, `capacidad` y `estado` (`libre`, `ocupada`, `reservada`).
- **Cliente** (`web-clientes`): al elegir un restaurante, indica primero el número de personas; se le muestran las mesas y solo puede elegir las libres con capacidad suficiente. Al pulsar «Continuar», la mesa pasa a `ocupada` y se le lleva a la carta, desde donde envía su pedido a cocina y barra (el pedido queda asociado a la mesa).
- **Empleados** (`web-empleados`): ven el estado de las mesas, pueden cambiarlo y ven el estado de los pedidos de las mesas ocupadas. Los **cocineros quedan excluidos**: no ven las mesas ni pueden cambiarlas (D3).

## Contexto

- **No existe el dominio mesa.** Solo hay una columna suelta `orders.table_id TEXT` (nullable, sin FK) en `packages/api/src/config/database.ts`, que el seed rellena con `'5'` (`packages/api/src/scripts/seed.ts`). `POST /api/v1/orders` ya acepta `tableId` en el body (`packages/api/src/controllers/order.controller.ts`), pero `web-clientes` siempre envía `tableId: null` (`packages/web-clientes/src/app/core/services/order.service.ts`).
- **API hexagonal + DDD.** Por decisión del usuario, el nuevo dominio mesa será un **bounded context** `packages/api/src/contexts/table/` con la misma estructura que `contexts/employee/` (CLAUDE.md y `docs/arquitectura/arquitectura-api.md` hoy reservan el hexagonal para `employee`; se actualizan en DOC-2). Referencias:
  - **domain**: `Employee.ts` (constructor privado + `Employee.create()` con validaciones, getters sin setters), `value-objects/Role.ts` (el VO valida en su constructor y expone `getValue()`), `IEmployeeRepository.ts` (interfaz con prefijo `I`).
  - **application**: `CreateEmployeeUseCase.ts` (una clase por acción con `execute()`, dependencias por constructor, DTO de entrada), `mocks/MockDependencies.ts`, `EmployeeUseCases.test.ts`.
  - **infrastructure**: `SqliteEmployeeRepository.ts` (+ test de integración con `:memory:`), `http/EmployeeController.ts` (handlers como arrow functions con `next(error)`), `http/dependencies.ts` (cableado centralizado) y `http/employee.routes.ts`.
  - El alias de path `@employee/*` está en `packages/api/tsconfig.json` (Vitest lo resuelve con `vite-tsconfig-paths` y `tsx` en dev), así que hará falta `@table/*`. Los errores de dominio siguen en `errors/DomainErrors.ts`, compartido por todos. `supertest` está en `devDependencies` pero aún no se usa.
- **Errores.** `errors/DomainErrors.ts` define errores `AppError`; `contexts/shared/infrastructure/http/errorHandler.ts` mapea por nombre a 404/401 y el resto a 400. No hay mapeo a **409**, que hará falta para conflictos (número duplicado, mesa no disponible).
- **Esquema.** Las tablas se crean con `CREATE TABLE IF NOT EXISTS` en `runInitialMigrations()`; una tabla nueva se crea en una BD existente sin borrarla (`docs/dominio/modelo-datos.md`).
- **Pedidos.** `repositories/order.repository.ts` hace `SELECT o.*` con `LEFT JOIN restaurants`; las pantallas de `web-empleados` (`features/orders/pages/{cocina,barra,salon}/*.component.html`) muestran `Mesa {{ order.tableId }}`, que con mesas reales sería un UUID. Hace falta devolver el número de mesa (`tableNumber`).
- **web-admin**: patrón feature + Store (`features/ingredients/{models,services,store,pages}`, `ingredients.routes.ts`), rutas anidadas en `app.routes.ts` bajo `restaurants/:restaurantId`, navegación en `core/layout/shell.component.html` y tarjetas en `features/restaurants/pages/restaurant-dashboard/`. Los iconos de Lucide se registran con `LucideAngularModule.pick({...})` en `app.config.ts`.
- **web-empleados**: feature `orders` con `OrderStore` (polling cada 30 s, `startPolling`/`stopPolling`), páginas cocina/barra/salón y enlaces en `core/layout/shell.component.html`. El `restaurantId` se toma de `AuthStore.user()`.
- **web-clientes**: sin patrón Store; servicios en `core/services` con `API_URL` inyectado, componentes con `.subscribe()` y `CartStore` (local, sin HTTP) como único store. Flujo actual: `restaurants` → `restaurants/:id` (carta, `features/menu/restaurant-menu.component.ts`) → `cart` → `orders/:id`.
- **Diseño**: `docs/Diseño_mesas_web-clientes.png` muestra el paso «Mesa» entre «Restaurante» y «Carta»: stepper, leyenda (Libre / Reservada / Ocupada / Tu mesa), rejilla de mesas `M<n>` con capacidad y estado, panel «Tu mesa» y botón «Continuar a la carta». También incluye una pestaña «Tengo una reserva» con código de reserva, que la issue no menciona (ver D1).

## Alcance

### Incluido

- API: bounded context `contexts/table/` con arquitectura hexagonal + DDD (entidad `Table`, value objects, puerto `ITableRepository`, casos de uso, adaptadores SQLite y HTTP) y tabla `tables`; CRUD (admin/manager), cambio de estado (empleados), listado público y ocupación atómica por el cliente; mapeo 404/409 de los nuevos errores; `tableNumber` en las respuestas de pedidos; mesas en el seed.
- web-admin: listado, alta, edición y borrado de mesas por restaurante, con enlaces en la navegación y el dashboard.
- web-empleados: página «Mesas» con estado, cambio de estado y pedidos activos de las mesas ocupadas (polling 30 s); número de mesa en cocina/barra/salón.
- web-clientes: paso «Mesa» (número de personas, selección de mesa, ocupación) entre restaurante y carta, y envío del `tableId` con el pedido.
- Documentación de endpoints, modelo de datos y glosario, y actualización de `CLAUDE.md` con hexagonal + DDD como estilo para los dominios nuevos.

### Fuera de alcance

- Reservas: crear reservas o validar un código de reserva (pestaña «Tengo una reserva» del diseño; D1). El estado `reservada` solo se asigna a mano (admin, manager o camarero).
- Liberar la mesa automáticamente (al pagar, al entregar todo, por tiempo). Solo la libera a mano un empleado cambiando el estado (D2).
- Validar en `POST /orders` que el `tableId` pertenece al restaurante y está ocupada (D4: por ahora no).
- Comprobar que un manager/empleado solo gestiona mesas de su propio restaurante (las rutas anidadas existentes tampoco lo hacen).
- Migrar a hexagonal los dominios que ya están por capas (`restaurant`, `dish`, `ingredient`, `order`).
- Plano visual con posiciones de las mesas, unir mesas, tests de frontend.

## Contrato entre aplicaciones

Modelo JSON de mesa (`Table`), común a todas las respuestas autenticadas:

```ts
type TableStatus = 'libre' | 'ocupada' | 'reservada'

interface Table {
  id: string            // UUID
  restaurantId: string
  number: number        // entero ≥ 1, único por restaurante
  description: string | null
  capacity: number      // entero ≥ 1 (comensales)
  status: TableStatus
  createdAt: string     // ISO
  updatedAt: string     // ISO
}
```

Errores: cuerpo `{ "error": "<NombreDelError>", "message": "..." }` (formato actual del `errorHandler`). 401 sin token, 403 rol no autorizado.

- `GET /api/v1/restaurants/:restaurantId/tables` — admin, manager, camarero (cocinero → 403). Respuesta `200`: `Table[]` ordenadas por `number`.
- `GET /api/v1/restaurants/:restaurantId/tables/:id` — admin, manager, camarero (cocinero → 403). Respuesta `200`: `Table`. Errores: `404 TableNotFoundError` (no existe o es de otro restaurante).
- `POST /api/v1/restaurants/:restaurantId/tables` — admin, manager. Petición: `{ number: number, description?: string | null, capacity: number, status?: TableStatus }` (`status` por defecto `libre`). Respuesta `201`: `Table`. Errores: `400` (`InvalidTableNumberError`, `InvalidTableCapacityError`, `InvalidTableStatusError`), `409 TableNumberAlreadyExistsError`.
- `PUT /api/v1/restaurants/:restaurantId/tables/:id` — admin, manager. Petición: `{ number, description, capacity, status }`. Respuesta `200`: `Table`. Errores: `400`, `404`, `409 TableNumberAlreadyExistsError`.
- `DELETE /api/v1/restaurants/:restaurantId/tables/:id` — admin, manager. Respuesta `204` sin cuerpo. Errores: `404`, `409 TableOccupiedError` (no se borra una mesa ocupada).
- `PATCH /api/v1/restaurants/:restaurantId/tables/:id/status` — admin, manager, camarero (cocinero → 403). Petición: `{ status: TableStatus }`. Respuesta `200`: `Table`. Errores: `400 InvalidTableStatusError`, `404`.
- `POST /api/v1/restaurants/:restaurantId/tables/:id/occupy` — cliente. Petición: `{ people: number }` (entero ≥ 1). Respuesta `200`: `Table` con `status: 'ocupada'`. Errores: `400 InvalidPeopleCountError`, `400 TableCapacityExceededError` (`people > capacity`), `404`, `409 TableNotAvailableError` (la mesa ya no está `libre`; la comprobación es atómica).
- `GET /api/v1/public/restaurants/:restaurantId/tables` — sin autenticación. Respuesta `200`: `{ id, number, description, capacity, status }[]` ordenadas por `number` (todas las mesas, para pintar la rejilla con su estado; el filtro por capacidad lo hace el cliente).
- Pedidos (ya existentes): `POST /api/v1/orders` recibe `tableId` = `Table.id`. Las respuestas de `GET /api/v1/orders/active`, `GET /api/v1/orders/mine`, `GET /api/v1/orders/:id` y `POST /api/v1/orders` añaden `tableNumber: number | null` (nulo si el pedido no tiene mesa o la mesa no existe).

Cada frontend define su propia copia del modelo `Table` en su paquete (no se toca `web-shared`).

## Lista de tareas

> **Flujo TDD.** Cada tarea agrupa su test y su código y se cierra con un commit propio:
>
> 1. **Rojo:** escribe el test y ejecútalo para comprobar que falla por el motivo esperado.
> 2. **Verde:** escribe el código mínimo para que pase.
> 3. **Refactor:** limpia el código si hace falta, con todo en verde.
> 4. **Commit:** ejecuta la verificación del grupo (todo en verde) y haz un commit con el test y el código juntos, siguiendo Conventional Commits.
>
> Cada tarea debe poder completarse en 5-10 minutos.
>
> **Verificación por paquete.** `api`: `npm test -w @resttek/api`. Frontends: `npm run build -w @resttek/<paquete>` (no hay tests de frontend configurados).

### Grupo: API

- **Paquete:** `packages/api`
- **Depende de:** ninguno
- **Verificación:** `npm test -w @resttek/api`
- **Arquitectura:** hexagonal + DDD en `packages/api/src/contexts/table/` (`domain/`, `application/`, `infrastructure/`), siguiendo `contexts/employee/`. Solo el cambio en pedidos (API-13) se hace en el dominio `order`, que sigue por capas.

- [x] **API-1. Alias `@table` y value object `TableStatus`** _(~5 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/domain/value-objects/TableStatus.test.ts` — acepta `libre`, `ocupada` y `reservada`; normaliza `' OCUPADA '` → `ocupada`; lanza `InvalidTableStatusError` con `'cerrada'` y con cadena vacía; `TableStatus.libre()` crea el estado por defecto; `isFree()` solo es cierto para `libre`.
  - **Código (verde):** `packages/api/tsconfig.json` — alias `"@table/*": ["contexts/table/*"]`; `packages/api/src/contexts/table/domain/value-objects/TableStatus.ts` — clase VO como `Role` (`TableStatusType`, validación en el constructor, `getValue()`, `isFree()`, factoría `libre()`); `packages/api/src/errors/DomainErrors.ts` — `InvalidTableStatusError`.
  - **Commit:** `feat(api): añade el contexto de mesas y el value object TableStatus`

- [x] **API-2. Value objects `TableNumber` y `TableCapacity`** _(~5 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/domain/value-objects/TableNumber.test.ts` y `TableCapacity.test.ts` — aceptan enteros ≥ 1; rechazan 0, negativos, decimales y valores no numéricos (`InvalidTableNumberError` / `InvalidTableCapacityError`); `TableCapacity.fits(people)` es cierto si `people <= capacity`.
  - **Código (verde):** `packages/api/src/contexts/table/domain/value-objects/TableNumber.ts` y `TableCapacity.ts`; `packages/api/src/errors/DomainErrors.ts` — `InvalidTableNumberError`, `InvalidTableCapacityError`.
  - **Commit:** `feat(api): añade los value objects de número y capacidad de mesa`

- [x] **API-3. Entidad `Table`** _(~10 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/domain/Table.test.ts` — `Table.create()` con datos válidos expone `id`, `restaurantId`, `number`, `description`, `capacity`, `status`, `createdAt` y `updatedAt` por getters (primitivos, no VO); `status` por defecto `libre` y `description` `null` si viene vacía; lanza `RestaurantIdRequiredError` sin restaurante y los errores de los VO con número, capacidad o estado inválidos.
  - **Código (verde):** `packages/api/src/contexts/table/domain/Table.ts` — `TableProps`, constructor privado, `static create(props)` con las validaciones y los VO, getters sin setters.
  - **Commit:** `feat(api): añade la entidad Table`

- [x] **API-4. Comportamiento de la entidad: editar, cambiar estado y ocupar** _(~10 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/domain/Table.test.ts` — `updateDetails({ number, description, capacity, status })` valida igual que `create` y renueva `updatedAt` sin tocar `createdAt`; `changeStatus('reservada')` cambia el estado y `updatedAt`; `occupy(people)` pasa a `ocupada` si está libre y cabe; `people` no entero o < 1 → `InvalidPeopleCountError`; `people > capacity` → `TableCapacityExceededError`; mesa no libre → `TableNotAvailableError`; `isOccupied()` devuelve si está ocupada.
  - **Código (verde):** `packages/api/src/contexts/table/domain/Table.ts` — métodos `updateDetails`, `changeStatus`, `occupy`, `isOccupied`; `packages/api/src/errors/DomainErrors.ts` — `InvalidPeopleCountError`, `TableCapacityExceededError`, `TableNotAvailableError`.
  - **Commit:** `feat(api): añade el comportamiento de dominio de la mesa`

- [x] **API-5. Puerto `ITableRepository` y adaptador SQLite** _(~10 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/infrastructure/SqliteTableRepository.test.ts` (integración con `:memory:`, como `SqliteEmployeeRepository.test.ts`): `save` + `findById` reconstruye la entidad `Table`; `save` sobre una existente actualiza; `findByRestaurant` devuelve solo las del restaurante, ordenadas por número; `findByNumber(restaurantId, number)` encuentra o devuelve `null`; `delete` la elimina.
  - **Código (verde):** `packages/api/src/config/database.ts` — `CREATE TABLE IF NOT EXISTS tables (id TEXT PRIMARY KEY, restaurant_id TEXT NOT NULL, number INTEGER NOT NULL, description TEXT, capacity INTEGER NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(restaurant_id, number), FOREIGN KEY(restaurant_id) REFERENCES restaurants(id))`; `packages/api/src/contexts/table/domain/ITableRepository.ts` (`findById`, `findByRestaurant`, `findByNumber`, `save`, `delete`, `occupyIfFree`); `packages/api/src/contexts/table/infrastructure/SqliteTableRepository.ts` con alias snake_case → camelCase y reconstrucción con `Table.create()`.
  - **Commit:** `feat(api): añade el repositorio SQLite de mesas`

- [x] **API-6. Ocupación atómica en el repositorio** _(~5 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/infrastructure/SqliteTableRepository.test.ts` — `occupyIfFree(table)` devuelve `true` y guarda `ocupada` si en BD estaba `libre`; devuelve `false` sin cambiar nada si en BD ya estaba `ocupada` o `reservada` (simula una carrera ocupándola antes por SQL).
  - **Código (verde):** `packages/api/src/contexts/table/infrastructure/SqliteTableRepository.ts` — `occupyIfFree()` con `UPDATE tables SET status = 'ocupada', updated_at = ? WHERE id = ? AND status = 'libre'` y `RunResult.changes === 1`.
  - **Commit:** `feat(api): añade la ocupación atómica de mesas en SQLite`

- [x] **API-7. Casos de uso de alta y edición** _(~10 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/application/TableUseCases.test.ts` — con `MockTableRepository`: `CreateTableUseCase.execute({ restaurantId, number, description, capacity, status })` guarda y devuelve la mesa; número repetido en el mismo restaurante → `TableNumberAlreadyExistsError` (en otro restaurante sí se permite); `UpdateTableUseCase.execute({ restaurantId, id, ... })` actualiza, permite conservar su propio número, rechaza el de otra mesa y lanza `TableNotFoundError` si no existe o es de otro restaurante.
  - **Código (verde):** `packages/api/src/contexts/table/application/mocks/MockTableRepository.ts`; `application/CreateTableUseCase.ts` y `application/UpdateTableUseCase.ts` (con sus DTO); `packages/api/src/errors/DomainErrors.ts` — `TableNumberAlreadyExistsError`, `TableNotFoundError`.
  - **Commit:** `feat(api): añade los casos de uso de alta y edición de mesas`

- [x] **API-8. Casos de uso de consulta y borrado** _(~10 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/application/TableUseCases.test.ts` — `ListTablesUseCase.execute(restaurantId)` devuelve las del restaurante; `GetTableUseCase.execute(restaurantId, id)` lanza `TableNotFoundError` si no existe o es de otro restaurante; `DeleteTableUseCase` borra una mesa libre, lanza `TableNotFoundError` si no existe y `TableOccupiedError` si está ocupada.
  - **Código (verde):** `packages/api/src/contexts/table/application/ListTablesUseCase.ts`, `GetTableUseCase.ts` y `DeleteTableUseCase.ts`; `packages/api/src/errors/DomainErrors.ts` — `TableOccupiedError`.
  - **Commit:** `feat(api): añade los casos de uso de consulta y borrado de mesas`

- [x] **API-9. Casos de uso de cambio de estado y ocupación** _(~10 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/application/TableUseCases.test.ts` — `ChangeTableStatusUseCase.execute({ restaurantId, id, status })` guarda el nuevo estado (y lanza `TableNotFoundError` / `InvalidTableStatusError`); `OccupyTableUseCase.execute({ restaurantId, id, people })` ocupa y devuelve la mesa, propaga los errores de `Table.occupy()` y lanza `TableNotAvailableError` si `occupyIfFree` devuelve `false` (el mock permite forzarlo).
  - **Código (verde):** `packages/api/src/contexts/table/application/ChangeTableStatusUseCase.ts` y `OccupyTableUseCase.ts` (carga la mesa, `table.occupy(people)` y `repo.occupyIfFree(table)`); `occupyIfFree` en `MockTableRepository`.
  - **Commit:** `feat(api): añade los casos de uso de cambio de estado y ocupación de mesas`

- [x] **API-10. Códigos HTTP 404 y 409 para los errores de mesa** _(~5 min)_
  - **Test (rojo):** `packages/api/src/contexts/shared/infrastructure/http/errorHandler.test.ts` (nuevo) — con un `res` simulado: `TableNotFoundError` → 404; `TableNumberAlreadyExistsError`, `TableNotAvailableError` y `TableOccupiedError` → 409; `InvalidTableStatusError` → 400; `RestaurantNotFoundError` sigue en 404 y un `Error` genérico en 500.
  - **Código (verde):** `packages/api/src/contexts/shared/infrastructure/http/errorHandler.ts` — añadir `TableNotFoundError` a `NOT_FOUND_ERRORS` y una lista `CONFLICT_ERRORS` → 409.
  - **Commit:** `feat(api): mapea los errores de mesa a 404 y 409`

- [x] **API-11. Adaptador HTTP: endpoints de gestión de mesas** _(~10 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/infrastructure/http/table.routes.test.ts` (nuevo, `supertest` sobre `app` con `dbConfig.initialize()` en `:memory:`, un restaurante insertado y JWT firmados con `jsonwebtoken` y el secreto por defecto de `middlewares.ts`): sin token → 401; `cliente` en `POST` → 403; `admin` `POST` → 201 con el cuerpo del contrato; número duplicado → 409; `GET` lista → 200 ordenada; `GET /:id` de otro restaurante → 404; `PUT` → 200; `camarero` `PATCH /:id/status` → 200; `cocinero` en `GET` lista, `GET /:id` y `PATCH /:id/status` → 403; `camarero` `DELETE` → 403; `manager` `DELETE` → 204.
  - **Código (verde):** `packages/api/src/contexts/table/infrastructure/http/TableController.ts` — `create`, `list`, `get`, `update`, `delete`, `changeStatus` y `toJSON(table)`; `http/dependencies.ts` — repo SQLite → casos de uso → controlador; `http/table.routes.ts` — `Router({ mergeParams: true })`, `authenticate` + `authorize()` según el contrato; `packages/api/src/app.ts` — montar en `/api/v1/restaurants/:restaurantId/tables`.
  - **Commit:** `feat(api): expone los endpoints de gestión de mesas`

- [x] **API-12. Adaptador HTTP: listado público y ocupación** _(~10 min)_
  - **Test (rojo):** `packages/api/src/contexts/table/infrastructure/http/table.routes.test.ts` — `GET /api/v1/public/restaurants/:restaurantId/tables` sin token → 200 con `{ id, number, description, capacity, status }` (sin `restaurantId` ni fechas); `cliente` `POST /:id/occupy` `{ people: 2 }` → 200 con `status: 'ocupada'`; segunda ocupación → 409; más personas que la capacidad → 400; `camarero` en `occupy` → 403.
  - **Código (verde):** `packages/api/src/contexts/table/infrastructure/http/TableController.ts` — `listPublic`, `occupy`; `http/table.public.routes.ts` (nuevo, `mergeParams`); `http/table.routes.ts` — `router.post('/:id/occupy', authenticate, authorize(['cliente']), ...)`; `http/dependencies.ts` — `OccupyTableUseCase`; `packages/api/src/app.ts` — montar `/api/v1/public/restaurants/:restaurantId/tables`.
  - **Commit:** `feat(api): añade el listado público de mesas y su ocupación por el cliente`

- [x] **API-13. Número de mesa en las respuestas de pedidos** _(~10 min)_
  - **Test (rojo):** `packages/api/src/repositories/order.repository.test.ts` (nuevo, integración `:memory:`): con una mesa `number = 5` y un pedido con su `tableId`, `findById`, `findActiveByRestaurant` y `findByClientId` devuelven `tableNumber: 5`; un pedido sin mesa devuelve `tableNumber: null`.
  - **Código (verde):** `packages/api/src/models/order.model.ts` — `tableNumber?: number | null` en `Order`; `packages/api/src/repositories/order.repository.ts` — `LEFT JOIN tables t ON o.table_id = t.id` y `t.number as table_number` en las tres consultas, mapeado a `tableNumber`. El dominio `order` sigue por capas (ver A11).
  - **Commit:** `feat(api): incluye el número de mesa en los pedidos`

- [x] **API-14. Mesas en los datos de prueba** _(~5 min)_
  - **Test:** no aplica, porque `seed.ts` es un script sin tests. Ejecuta la verificación del grupo y `npm run seed` dos veces (idempotente) para comprobar que no falla.
  - **Código:** `packages/api/src/scripts/seed.ts` — `INSERT OR IGNORE` de mesas con ids fijos (`rest-1-table-1`…`rest-1-table-8` con capacidades 2–8 y alguna `reservada`; `rest-2-table-1`…`rest-2-table-4`); el pedido de ejemplo usa `table_id = 'rest-1-table-5'` y esa mesa queda `ocupada`.
  - **Commit:** `chore(api): añade mesas a los datos de prueba`

### Grupo: web-admin

- **Paquete:** `packages/web-admin`
- **Depende de:** ninguno. Trabaja contra el *Contrato entre aplicaciones*, no necesita la API terminada.
- **Verificación:** `npm run build -w @resttek/web-admin`

- [x] **ADM-1. Modelo, servicio y store de mesas** _(~10 min)_
  - **Test (rojo):** crea primero `table.store.ts` importando `TableService` y el modelo y comprueba que el build falla mientras no existen.
  - **Código (verde):** `packages/web-admin/src/app/features/tables/models/table.model.ts` — `TableStatus`, `Table`, `CreateTableDto`, `UpdateTableDto`; `services/table.service.ts` — `getAll`, `getById`, `create`, `update`, `delete` sobre `${environment.apiUrl}/restaurants/:restaurantId/tables`; `store/table.store.ts` — mismo patrón que `IngredientStore` (signals privadas + `asReadonly()`, `loadByRestaurant`, `create`, `update`, `delete`, descarte de respuestas de otro restaurante).
  - **Commit:** `feat(web-admin): añade el modelo, el servicio y el store de mesas`

- [x] **ADM-2. Listado de mesas** _(~10 min)_
  - **Test (rojo):** el build falla porque `tables.routes.ts` carga un `TableListComponent` que aún no existe.
  - **Código (verde):** `packages/web-admin/src/app/features/tables/pages/table-list/table-list.component.{ts,html}` — tabla con número, descripción, capacidad y estado (badge), botones editar y borrar (con confirmación y mensaje si la API devuelve 409 por mesa ocupada), estados de carga, error y vacío; `features/tables/tables.routes.ts` (`''`, `new`, `:id/edit`); `app.routes.ts` — hijo `tables` bajo `restaurants/:restaurantId`.
  - **Commit:** `feat(web-admin): añade el listado de mesas del restaurante`

- [x] **ADM-3. Formulario de alta y edición de mesas** _(~10 min)_
  - **Test (rojo):** el build falla porque la ruta `new` / `:id/edit` carga un `TableFormComponent` inexistente.
  - **Código (verde):** `packages/web-admin/src/app/features/tables/pages/table-form/table-form.component.{ts,html}` — formulario reactivo como `ingredient-form` (número y capacidad enteros ≥ 1 obligatorios, descripción opcional, `select` de estado), accesible por teclado con etiquetas asociadas; en 409 muestra «Ya existe una mesa con ese número».
  - **Commit:** `feat(web-admin): añade el formulario de alta y edición de mesas`

- [x] **ADM-4. Acceso a «Mesas» desde la navegación** _(~5 min)_
  - **Test (rojo):** el build falla si el template usa un icono de Lucide no registrado; añade primero el enlace con el icono nuevo.
  - **Código (verde):** `packages/web-admin/src/app/core/layout/shell.component.html` — enlace «Mesas» en el sub-nav del restaurante; `features/restaurants/pages/restaurant-dashboard/restaurant-dashboard.component.html` — tarjeta «Mesas»; `app.config.ts` — registrar el icono (p. ej. `Armchair`) en `LucideAngularModule.pick`.
  - **Commit:** `feat(web-admin): enlaza la gestión de mesas en la navegación`

### Grupo: web-empleados

- **Paquete:** `packages/web-empleados`
- **Depende de:** ninguno. Trabaja contra el *Contrato entre aplicaciones*.
- **Verificación:** `npm run build -w @resttek/web-empleados`

- [x] **EMP-1. Modelo, servicio y store de mesas** _(~10 min)_
  - **Test (rojo):** el build falla mientras `TableStore` referencia un `TableService`/modelo que no existen.
  - **Código (verde):** `packages/web-empleados/src/app/features/tables/models/table.model.ts`; `services/table.service.ts` — `getAll(restaurantId)`, `updateStatus(restaurantId, id, { status })`; `store/table.store.ts` — patrón de `OrderStore`: `tables`, `loading`, `error`, `loadTables`, `updateStatus` (actualiza la mesa con la respuesta), `startPolling`/`stopPolling` cada 30 s.
  - **Commit:** `feat(web-empleados): añade el modelo, el servicio y el store de mesas`

- [x] **EMP-2. Página «Mesas» con cambio de estado** _(~10 min)_
  - **Test (rojo):** el build falla porque la ruta `mesas` carga un `MesasComponent` inexistente.
  - **Código (verde):** `packages/web-empleados/src/app/features/tables/pages/mesas/mesas.component.{ts,html,css}` — rejilla de mesas (número, capacidad, descripción, badge de estado) con un `select` accesible para cambiar el estado; resumen «N mesas · M libres»; polling en `ngOnInit`/`ngOnDestroy`; `app.routes.ts` — ruta `mesas` con un guard funcional en línea que, si `AuthStore.user()?.role === 'cocinero'`, redirige a `/cocina` (D3); `core/layout/shell.component.ts/.html` — enlace «Mesas» visible solo si el rol no es `cocinero`; `app.config.ts` — icono en `LucideAngularModule.pick`.
  - **Commit:** `feat(web-empleados): añade la página de mesas con cambio de estado`

- [x] **EMP-3. Pedidos de las mesas ocupadas** _(~10 min)_
  - **Test (rojo):** el build falla mientras el template usa un `computed` `ordersByTable` aún no definido.
  - **Código (verde):** `packages/web-empleados/src/app/features/tables/pages/mesas/mesas.component.{ts,html}` — inyecta `OrderStore`, arranca también su polling y, para cada mesa `ocupada`, muestra sus pedidos activos (`order.tableId === table.id`) con cada plato y su estado (`pendiente`, `preparando`, `listo`, `entregado`) o «Sin pedidos».
  - **Commit:** `feat(web-empleados): muestra los pedidos de las mesas ocupadas`

- [x] **EMP-4. Número de mesa en cocina, barra y salón** _(~5 min)_
  - **Test (rojo):** el build falla mientras los templates usan `order.tableNumber`, que no existe en el modelo.
  - **Código (verde):** `packages/web-empleados/src/app/features/orders/models/order.model.ts` — `tableNumber?: number | null`; `features/orders/pages/{cocina,barra,salon}/*.component.html` — mostrar `Mesa {{ order.tableNumber ?? order.tableId }}`.
  - **Commit:** `feat(web-empleados): muestra el número de mesa en los pedidos`

### Grupo: web-clientes

- **Paquete:** `packages/web-clientes`
- **Depende de:** ninguno. Trabaja contra el *Contrato entre aplicaciones*.
- **Verificación:** `npm run build -w @resttek/web-clientes`

- [x] **CLI-1. Modelo y servicio de mesas** _(~5 min)_
  - **Test (rojo):** el build falla mientras `table.service.ts` importa un modelo `Table` que no existe.
  - **Código (verde):** `packages/web-clientes/src/app/core/models/table.model.ts` — `TableStatus`, `PublicTable`, `Table`; `core/services/table.service.ts` (con `API_URL` inyectado) — `getByRestaurant(restaurantId)` → `GET /public/restaurants/:id/tables`, `occupy(restaurantId, tableId, people)` → `POST /restaurants/:id/tables/:tableId/occupy`.
  - **Commit:** `feat(web-clientes): añade el modelo y el servicio de mesas`

- [x] **CLI-2. Mesa elegida en `CartStore`** _(~5 min)_
  - **Test (rojo):** el build falla mientras el código usa `cartStore.selectTable()`/`cartStore.table()` sin definir.
  - **Código (verde):** `packages/web-clientes/src/app/core/store/cart.store.ts` — señal `_table` (`{ restaurantId, tableId, number, people } | null`) expuesta con `asReadonly()`, `selectTable()`, `clearTable()`; se persiste en `sessionStorage` para no perder la mesa al recargar; `addItem` de otro restaurante vacía el carrito pero no toca la mesa; `clear()` vacía los platos y conserva la mesa.
  - **Commit:** `feat(web-clientes): guarda la mesa elegida en el carrito`

- [x] **CLI-3. Paso «Mesa»: número de personas y rejilla** _(~10 min)_
  - **Test (rojo):** el build falla porque la ruta `restaurants/:id/mesa` carga un `TableSelectionComponent` inexistente.
  - **Código (verde):** `packages/web-clientes/src/app/features/tables/table-selection.component.ts` — cabecera del restaurante, stepper Restaurante → Mesa → Carta, campo «Número de personas» (entero ≥ 1), leyenda (Libre / Reservada / Ocupada / Tu mesa) y rejilla según `docs/Diseño_mesas_web-clientes.png`; una mesa es seleccionable solo si `status === 'libre' && capacity >= people` (botón accesible, `aria-pressed`); las demás se ven deshabilitadas; resumen «N mesas · M libres»; `app.routes.ts` — ruta `restaurants/:id/mesa`.
  - **Commit:** `feat(web-clientes): añade el paso de elección de mesa`

- [x] **CLI-4. Ocupar la mesa y continuar a la carta** _(~10 min)_
  - **Test (rojo):** el build falla mientras el botón «Continuar a la carta» llama a un método `continue()` sin implementar.
  - **Código (verde):** `packages/web-clientes/src/app/features/tables/table-selection.component.ts` — panel «Tu mesa»; «Continuar a la carta» deshabilitado sin mesa; al pulsarlo llama a `tableService.occupy(...)`, guarda la mesa con `cartStore.selectTable()` y navega a `/restaurants/:id`; si la API responde 409 muestra «Esa mesa acaba de ocuparse, elige otra» y recarga la rejilla; si responde 400 muestra el mensaje de capacidad.
  - **Commit:** `feat(web-clientes): ocupa la mesa elegida antes de ir a la carta`

- [x] **CLI-5. Flujo restaurante → mesa → carta** _(~10 min)_
  - **Test (rojo):** el build falla mientras `restaurant-menu.component.ts` usa `cartStore.table()` antes de que exista en el template/import.
  - **Código (verde):** `packages/web-clientes/src/app/features/restaurants/restaurant-list.component.ts` — la tarjeta enlaza a `['/restaurants', id, 'mesa']`; `features/menu/restaurant-menu.component.ts` — si `cartStore.table()` no es de este restaurante, redirige a `mesa`; muestra «Mesa N · X personas» y un enlace para cambiar de mesa.
  - **Commit:** `feat(web-clientes): exige elegir mesa antes de ver la carta`

- [x] **CLI-6. Enviar el pedido con la mesa** _(~5 min)_
  - **Test (rojo):** el build falla al llamar a `createOrder(restaurantId, tableId, items)` con la firma antigua.
  - **Código (verde):** `packages/web-clientes/src/app/core/services/order.service.ts` — `createOrder(restaurantId, tableId, items)` envía `tableId`; `features/cart/cart.component.ts` — pasa `cartStore.table()?.tableId ?? null` y muestra la mesa en el resumen; `core/models/order.model.ts` — `tableNumber?: number | null`.
  - **Commit:** `feat(web-clientes): asocia el pedido a la mesa elegida`

### Grupo: Documentación

- **Depende de:** todos los grupos anteriores
- **Verificación:** `npm test -w @resttek/api`

- [x] **DOC-1. Documentar el dominio mesa** _(~10 min)_
  - **Test:** no aplica, porque solo cambia documentación. Ejecuta la verificación para confirmar que todo sigue en verde.
  - **Cambios:** `docs/arquitectura/arquitectura-api.md` — endpoints de mesas (gestión, estado, público, ocupación), `tableNumber` en pedidos y mapeo 409 del `errorHandler`; `docs/dominio/modelo-datos.md` — tabla `tables` en el diagrama ER y en el detalle, relación con `orders.table_id`; `docs/dominio/glosario.md` — «Mesa», «Estado de mesa» y la entidad `Table` y sus VO en la tabla de patrones; `docs/arquitectura/arquitectura-frontend.md` — paso «Mesa» en el flujo de `web-clientes` y página «Mesas» de `web-empleados`.
  - **Commit:** `docs: documenta la gestión de mesas`

- [x] **DOC-2. Hexagonal + DDD como estilo para dominios nuevos** _(~5 min)_
  - **Test:** no aplica, porque solo cambia documentación. Ejecuta la verificación para confirmar que todo sigue en verde.
  - **Cambios:** `CLAUDE.md` y `docs/arquitectura/arquitectura-api.md` (sección «Los dos estilos») — el hexagonal + DDD ya no es «solo `employee`»: se aplica a `employee` y `table`, y es el estilo para los dominios nuevos; `restaurant`, `dish`, `ingredient` y `order` siguen por capas. `Table` deja de ser «la única entidad» junto a `Employee`, y hay que añadir el alias `@table/*`.
  - **Commit:** `docs: establece hexagonal + DDD como estilo para los dominios nuevos de la API`

## Criterios de aceptación

- [x] `POST /api/v1/restaurants/:restaurantId/tables` como admin o manager devuelve 201 con la mesa (`status` `libre` por defecto); con un número ya usado en ese restaurante devuelve 409; con capacidad 0 devuelve 400; como camarero o cliente devuelve 403.
- [x] `GET`, `PUT` y `DELETE` de mesas responden según el contrato; borrar una mesa `ocupada` devuelve 409; una mesa de otro restaurante devuelve 404.
- [x] `PATCH .../tables/:id/status` como camarero cambia el estado (200) y rechaza estados no válidos (400).
- [x] Un `cocinero` recibe 403 al listar, consultar o cambiar el estado de las mesas.
- [x] `GET /api/v1/public/restaurants/:restaurantId/tables` responde 200 sin token con las mesas ordenadas por número.
- [x] `POST .../tables/:id/occupy` como cliente ocupa una mesa libre (200); una segunda ocupación de la misma mesa devuelve 409; más personas que la capacidad devuelve 400.
- [x] Las respuestas de pedidos incluyen `tableNumber` (o `null` sin mesa).
- [x] En `web-admin`, desde un restaurante se accede a «Mesas» y se pueden listar, crear, editar y borrar mesas.
- [x] En `web-clientes`, al pulsar un restaurante se pide el número de personas; solo se pueden elegir mesas libres con capacidad suficiente; «Continuar a la carta» ocupa la mesa y lleva a la carta; el pedido enviado queda asociado a esa mesa; sin mesa elegida no se accede a la carta.
- [x] En `web-empleados`, la página «Mesas» muestra el estado de cada mesa, permite cambiarlo y, en las ocupadas, lista sus pedidos activos con el estado de cada plato; cocina, barra y salón muestran el número de mesa. Un cocinero no ve el enlace «Mesas» y, si entra en `/mesas`, se le redirige a `/cocina`.
- [x] `npm test` pasa en verde (170 tests) y `npm run build` compila en `web-admin`, `web-empleados` y `web-clientes`.
  - _Evidencia de los criterios de interfaz (web-admin, web-clientes y web-empleados):_ builds en verde y revisión del código. **No se han probado en un navegador ni contra la API arrancada.**
- [x] `npm run seed` crea mesas en los dos restaurantes y es idempotente.
  - _Evidencia:_ dos ejecuciones sobre una BD con los restaurantes dejan 12 mesas (8 + 4). En una BD **vacía** el seed falla por un error que ya existía (ver A15), no por este cambio.
- [x] Cada tarea tiene su propio commit con el test y el código juntos, y la verificación de su grupo pasa en verde después de cada commit.
- [x] El dominio mesa está en `packages/api/src/contexts/table/` con `domain/` (entidad `Table` con constructor privado + `create()`, value objects, `ITableRepository`), `application/` (casos de uso con `execute()` y mocks) e `infrastructure/` (`SqliteTableRepository`, `http/`), sin ficheros en `models/`, `services/`, `controllers/` ni `routes/` para mesas.
- [x] `docs/arquitectura/arquitectura-api.md`, `docs/dominio/modelo-datos.md`, `docs/dominio/glosario.md` y `docs/arquitectura/arquitectura-frontend.md` documentan las mesas, y `CLAUDE.md` refleja que los dominios nuevos usan hexagonal + DDD.

## Dudas y decisiones

### Dudas para el usuario

- [x] **D1.** El diseño (`docs/Diseño_mesas_web-clientes.png`) incluye la pestaña «Tengo una reserva» con código de reserva, que la issue no menciona. ¿Queda fuera de esta issue o hay que implementar reservas con código?
  - **Respuesta:** queda fuera de esta issue.
- [x] **D2.** ¿Quién libera una mesa ocupada? ¿Solo a mano o también de forma automática (al entregar todos los pedidos, al pagar)?
  - **Respuesta:** solo a mano, por un empleado.
- [x] **D3.** Permisos: CRUD para `admin` y `manager`; ¿el cambio de estado para todos los empleados, `cocinero` incluido?
  - **Respuesta:** no. Los cocineros no deben ni siquiera ver las mesas. Consulta y cambio de estado: `admin`, `manager` y `camarero`; el CRUD sigue en `admin` y `manager`.
- [x] **D4.** ¿Debe `POST /api/v1/orders` validar que el `tableId` existe, es del restaurante y está ocupada?
  - **Respuesta:** por ahora no.
- [x] **D5.** En la app de clientes, ¿se muestran todas las mesas con las no elegibles deshabilitadas (como en el diseño) o solo las libres con capacidad suficiente?
  - **Respuesta:** se sigue el diseño: todas las mesas, con las no elegibles deshabilitadas.

### Decisiones tomadas por el agente

- **A1.** El dominio mesa es un bounded context **hexagonal + DDD** en `contexts/table/`, con `contexts/employee/` como plantilla. La lógica de negocio (validaciones, cambio de estado y ocupación) vive en la entidad `Table` y sus value objects (`TableStatus`, `TableNumber`, `TableCapacity`), y los casos de uso solo orquestan. — _Motivo:_ preferencia del usuario («a partir de ahora, hexagonal con DDD»).
- **A2.** La tabla se llama `tables`, con `number` entero y único por restaurante (`UNIQUE(restaurant_id, number)`) y `description` opcional. — _Motivo:_ el número identifica la mesa ante clientes y empleados («M5»).
- **A3.** La entidad valida la ocupación (`Table.occupy()`), y el adaptador SQLite la confirma de forma atómica con `UPDATE ... WHERE status = 'libre'` y la comprobación de `changes` (`ITableRepository.occupyIfFree()`). Si no cambia ninguna fila, responde 409. — _Motivo:_ evita que dos clientes ocupen la misma mesa a la vez sin sacar la regla de negocio del dominio.
- **A4.** Se añade el código 409 al `errorHandler` (`CONFLICT_ERRORS`) para número duplicado, mesa no disponible y borrado de mesa ocupada. — _Motivo:_ son conflictos con el estado actual, no errores de validación (400).
- **A5.** El listado para clientes es público (`/api/v1/public/...`, como la carta) y devuelve todas las mesas; el filtro por personas se hace en el cliente y la API lo vuelve a validar al ocupar. La ocupación va en `/api/v1/restaurants/:restaurantId/tables/:id/occupy` con rol `cliente`, porque las rutas públicas no llevan autenticación. — _Motivo:_ pintar la rejilla completa del diseño sin duplicar endpoints y sin dejar ocupar mesas sin sesión.
- **A6.** Los pedidos devuelven `tableNumber` mediante `LEFT JOIN tables`. — _Motivo:_ cocina, barra y salón muestran hoy `order.tableId`, que pasará a ser un UUID.
- **A7.** En `web-clientes` la mesa elegida vive en `CartStore` (sigue siendo local, sin HTTP) y se guarda en `sessionStorage`. — _Motivo:_ es el único store de la app, y sin persistencia una recarga perdería la mesa, que ya está ocupada y no se podría volver a elegir. `clear()` tras enviar un pedido conserva la mesa para poder pedir más.
- **A8.** Los frontends tienen cada uno su copia del modelo `Table` y no se toca `web-shared`. — _Motivo:_ es lo que hace el proyecto con `Order` y `Dish`, y permite implementar los cuatro grupos en paralelo.
- **A9.** La «prueba» de las tareas de frontend es que el build compile; no se añade test runner. — _Motivo:_ no hay tests de frontend configurados y la skill no permite añadir tooling.
- **A10.** No se borra la BD existente: `CREATE TABLE IF NOT EXISTS` crea `tables` en una BD ya creada, y el seed inserta las mesas con ids fijos para ser idempotente. — _Motivo:_ el cambio no añade columnas a tablas existentes.
- **A11.** El cambio en pedidos (`tableNumber`, API-13) se hace en el dominio `order`, que sigue por capas, y no se migra. — _Motivo:_ es un `LEFT JOIN` en una consulta existente; migrar `order` a hexagonal sería otra tarea, que queda fuera de alcance.
- **A12.** Los errores de mesa se añaden a `errors/DomainErrors.ts` y no se crea un fichero de errores propio del contexto. — _Motivo:_ es donde están también los errores de `employee`, y el `errorHandler` los mapea por nombre.

### Desviaciones durante la implementación

- **A13.** `POST /api/v1/orders` relee el pedido tras crearlo (`OrderService.create` → `findById`) para devolver `tableNumber`, como prometía el contrato. Se detectó al validar los criterios y se corrigió con un commit propio (`fix(api)`), con test. — _Motivo:_ las tareas del plan solo cubrían las consultas; la respuesta del alta no pasaba por el JOIN. La respuesta del `POST` gana además `restaurantName` y los datos de plato de cada ítem.
- **A14.** API-14 (seed) la terminó el orquestador: el subagente de API se detuvo tras API-13. Los otros 13 commits de la API son del subagente y se revisaron antes de integrar.
- **A15.** `npm run seed` falla en una BD **vacía** (`FOREIGN KEY constraint failed`) por un error anterior a esta issue: `seed.ts` crea los empleados con `restaurantId: 'rest-1'` antes de insertar los restaurantes. No se ha corregido, por estar fuera del alcance; para comprobar API-14 se insertaron antes los dos restaurantes.
- **A16.** DOC-1 y DOC-2 se commitearon por separado, pero el cambio de «Los dos estilos» en `arquitectura-api.md` (previsto en DOC-2) entró en el commit de DOC-1, junto al resto de ese fichero. DOC-2 solo contiene `CLAUDE.md`.
- **A17.** En los frontends, los rojos de varias tareas fueron artificiales o no se pudieron reproducir (el build solo compila lo alcanzable desde `main.ts`): EMP-1 y ADM-4 no tuvieron rojo real. En ADM-2 la ruta `new` / `:id/edit` se añadió en ADM-3 para no romper el build, y el icono `armchair` de ADM-2 no se registró hasta ADM-4.
- **A18.** En `web-clientes` se registraron además los iconos `Check` y `Armchair` en `app.config.ts`; la mesa solo se envía con el pedido si es del mismo restaurante que el carrito, y el CSS inline de `table-selection.component.ts` se compactó para no superar el presupuesto de 4 kB por componente.
- **Pendiente (fuera de alcance):** un cliente que pulsa «Cambiar de mesa» deja ocupada la anterior (no hay endpoint de cliente para liberarla; D2), y `my-orders` / `order-detail` de `web-clientes` no muestran el número de mesa.
