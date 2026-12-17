# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Resttek: plataforma de gestión de restaurantes. Monorepo con **npm workspaces** (`packages/*`, Node 22+): una API (`api`), tres apps Angular 21 (`web-admin` :4200, `web-empleados` :4201, `web-clientes` :4202) y una librería compartida (`web-shared`). La documentación (en español) está en `docs/`: `arquitectura/` y `dominio/` (glosario, modelo de datos). Consúltala antes de tocar el dominio.

## Comandos

Todos se ejecutan desde la raíz:

```bash
npm install            # instala todos los workspaces
npm run seed           # datos de prueba (idempotente, INSERT OR IGNORE); la contraseña de cada usuario es su email
npm run dev:api        # API en :3000 (tsx watch); healthcheck en /health
npm run dev:admin      # :4200
npm run dev:empleados  # :4201
npm run dev:clientes   # :4202
npm test               # tests de la API (Vitest)
```

- Los puertos de los frontends están fijados en cada `angular.json`. No pases `--port` a través de `npm run`, porque se interpreta mal.
- Un solo test: `npm test -w @resttek/api -- src/services/order.service.test.ts` (o `-t "nombre"` para filtrar por título). Modo watch: `npm run test:watch -w @resttek/api`.
- No hay lint ni tests de frontend configurados. `ng build` está en cada paquete Angular.
- Los frontends hacen proxy de `/api` a `localhost:3000` (`proxy.conf.json`), así que la API debe estar arrancada.
- `web-shared` se consume desde el fuente (`main: src/index.ts`, sin build). Los cambios requieren reiniciar el dev server del frontend.

## Arquitectura de la API (`packages/api`)

Express 5 + TypeScript (ESM) + SQLite (`sqlite3`, fichero `packages/api/resttek.db`; en `NODE_ENV=test` usa `:memory:`). Las tablas se crean al arrancar (`config/database.ts`). Se usan aliases de path (`@errors/...`) vía tsconfig; en Vitest los resuelve `vite-tsconfig-paths`.

**Conviven dos estilos arquitectónicos; identifica cuál aplica antes de editar:**

1. **Hexagonal + DDD** para los contextos `src/contexts/employee/` y `src/contexts/table/` (domain / application / infrastructure). **Es el estilo para los dominios nuevos**: cada uno es un contexto con su alias `@<contexto>/*` en tsconfig. Las entidades (`Employee`, `Table`) tienen constructor privado + `create()` con las validaciones, y value objects que validan en su constructor. Casos de uso de una sola acción (`execute()`), interfaces con prefijo `I` (`IEmployeeRepository`, `ITableRepository`). `contexts/shared/` guarda el value object `Email`, los middlewares y el `errorHandler`.
2. **Por capas** para `restaurant`, `dish`, `ingredient` y `order` (dominios anteriores, sin migrar): `models/`, `repositories/`, `services/`, `controllers/`, `routes/`, con un fichero por dominio. Aquí no hay entidades con comportamiento: son interfaces planas, y la validación está en los servicios y en funciones `normalizeX()` de los modelos. La interfaz del repositorio va sin prefijo `I` y en el mismo fichero que su implementación SQLite.

Cableado de dependencias: se hace dentro de cada fichero de rutas (repo → service → controller). Los contextos hexagonales (`employee`, `table`) lo centralizan en `infrastructure/http/dependencies.ts`. Los routers anidados bajo `/restaurants/:restaurantId/...` necesitan `Router({ mergeParams: true })`.

Convenciones:
- Los repositorios SQLite renombran snake_case a camelCase con alias en el SQL.
- Hay mocks de repositorios en `repositories/mocks/` y en `contexts/<contexto>/application/mocks/`, y los tests de servicios y casos de uso los usan.
- Los endpoints cuelgan de `/api/v1`. `/health` es la excepción. Hay rutas públicas en `/api/v1/public/...` para la app de clientes. El control de acceso es `authenticate` + `authorize([...roles])` (roles: admin, manager, camarero, cocinero, cliente). `GET /restaurants` filtra por `req.user.restaurantId` si el usuario no es admin. La lista completa de endpoints está en `docs/arquitectura/arquitectura-api.md`.

## Arquitectura del frontend

Angular 21: standalone components, signals, **zoneless** (sin `zone.js`), guards e interceptors funcionales. RxJS solo para HTTP.

- `web-admin` y `web-empleados`: feature-based (`features/<f>/{pages,services,models,store}`). Patrón Store: servicio `providedIn: 'root'` con signals privadas expuestas con `asReadonly()`, y `firstValueFrom` sobre el service. Los componentes hablan con el store, no con el service.
- `web-clientes` **no sigue ese patrón**: modelos y servicios en `core/`, componentes que llaman a los services con `.subscribe()`, y `CartStore` como único store (local, sin HTTP).
- Polling en vez de websockets: `web-empleados` cada 30 s (en `OrderStore`), `web-clientes` cada 10 s (lista de pedidos) y 5 s (detalle), con `setInterval` en el componente.
- `@resttek/web-shared` aporta auth (service, store, guard), interceptores (Bearer token; 401 → login), los componentes de login y registro, el token `API_URL` y `styles/base.css` (design system). Lo comparten las tres apps.
