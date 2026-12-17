<!-- resttek-plan:{{yyyyMMdd}}-{{num_issue}}-{{breve_descripcion}} -->

# {{titulo}}

## Metadatos

| Campo            | Valor                                                                    |
| ---------------- | ------------------------------------------------------------------------ |
| Plan             | `{{yyyyMMdd}}-{{num_issue}}-{{breve_descripcion}}`                       |
| Rama git         | `{{num_issue}}-{{breve_descripcion}}`                                    |
| Issue            | {{url de la issue}} (#{{num_issue}})                                     |
| Tipo             | {{feature / bugfix / refactor / docs / chore}}                           |
| Aplicaciones     | {{api, web-admin, web-empleados, web-clientes, web-shared (las afectadas)}} |
| Ejecución        | {{Secuencial (una sola aplicación) / Paralela por aplicaciones}}         |
| Fecha            | {{yyyy-MM-dd}}                                                           |
| Estado           | Borrador                                                                 |
| Estimación total | {{suma de las tareas, p. ej. ~60 min}}                                   |

## Tarea

{{Descripción clara y breve de lo que hay que hacer, según la issue: la funcionalidad a añadir o el bug a corregir. En un bug, incluye el comportamiento actual y el esperado.}}

## Contexto

{{Qué hay hoy en el código y por qué se hace este cambio. Indica los archivos, capas y documentación relevantes que has revisado, con rutas concretas (por ejemplo `packages/api/src/services/...`). Menciona las convenciones del proyecto que afectan al cambio.}}

## Alcance

### Incluido

- {{Qué sí se va a hacer}}

### Fuera de alcance

- {{Qué no se va a hacer en este plan}}

## Contrato entre aplicaciones

> **Solo si el plan afecta a varias aplicaciones; si no, elimina esta sección.** Es lo que permite trabajar cada grupo por separado: cada app implementa su lado del contrato sin esperar a las demás.

- `{{MÉTODO /api/v1/ruta}}` — {{roles autorizados}}. Petición: `{{cuerpo / parámetros}}`. Respuesta `{{código}}`: `{{cuerpo}}`. Errores: {{códigos y casos}}.
- {{Modelos TypeScript o cambios en `web-shared` que comparten las apps}}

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

> **Plan de una sola aplicación:** usa un único grupo (o ninguno) y numera las tareas `1, 2, 3...`.
> **Plan de varias aplicaciones:** un grupo por aplicación, como los de abajo. Cada grupo se puede implementar en paralelo con un subagente en su propio worktree. Deja solo los grupos que apliquen.

### Grupo: Compartido (web-shared)

> Solo si hay cambios en `packages/web-shared` de los que dependen varias apps. Se implementa **antes** que los grupos que lo consumen.

- **Paquete:** `packages/web-shared`
- **Depende de:** ninguno
- **Verificación:** `npm run build -w @resttek/{{app que lo consume}}`

- [ ] **SHR-1. {{Título del incremento}}** _(~10 min)_
  - **Test (rojo):** {{comprobación que debe fallar}}
  - **Código (verde):** `packages/web-shared/src/{{ruta}}` — {{cambios}}
  - **Commit:** `{{tipo}}(web-shared): {{descripción}}`

### Grupo: API

- **Paquete:** `packages/api`
- **Depende de:** ninguno
- **Verificación:** `npm test -w @resttek/api`

- [ ] **API-1. {{Título del incremento}}** _(~10 min)_
  - **Test (rojo):** `packages/api/src/{{ruta}}.test.ts` — {{casos que deben fallar antes de escribir el código}}
  - **Código (verde):** `packages/api/src/{{capa}}/{{archivo}}.ts` — {{funciones y cambios por capa}}
  - **Commit:** `{{tipo}}(api): {{descripción}}`

- [ ] **API-2. {{Título del incremento}}** _(~5 min)_
  - **Test (rojo):** `packages/api/src/{{ruta}}.test.ts` — {{casos}}
  - **Código (verde):** `packages/api/src/{{capa}}/{{archivo}}.ts` — {{cambios}}
  - **Commit:** `{{tipo}}(api): {{descripción}}`

### Grupo: web-admin

- **Paquete:** `packages/web-admin`
- **Depende de:** {{ninguno / Compartido (web-shared)}}. Trabaja contra el *Contrato entre aplicaciones*, no necesita la API terminada.
- **Verificación:** `npm run build -w @resttek/web-admin`

- [ ] **ADM-1. {{Título del incremento}}** _(~10 min)_
  - **Test (rojo):** {{comprobación que debe fallar}}
  - **Código (verde):** `packages/web-admin/src/app/features/{{f}}/{{...}}` — {{cambios}}
  - **Commit:** `{{tipo}}(web-admin): {{descripción}}`

### Grupo: web-empleados

> Mismo formato. Prefijo `EMP-`. Elimina el grupo si no aplica.

### Grupo: web-clientes

> Mismo formato. Prefijo `CLI-`. Elimina el grupo si no aplica.

### Grupo: Documentación

> Solo si hay que documentar algo que abarca varios paquetes. Se implementa **después** de los demás grupos. Si la documentación es de un solo paquete, ponla como última tarea de su grupo.

- **Depende de:** todos los grupos anteriores
- **Verificación:** `npm test -w @resttek/api`

- [ ] **DOC-1. Documentación** _(~5 min)_
  - **Test:** no aplica, porque solo cambia documentación. Ejecuta la verificación para confirmar que todo sigue en verde.
  - **Cambios:** `README.md` / `docs/...` — {{qué se documenta}}
  - **Commit:** `docs: {{descripción}}`

## Criterios de aceptación

- [ ] {{Criterio verificable y observable, p. ej. `GET /api/v1/ruta` devuelve 200 con ...}}
- [ ] {{Criterio de error o caso límite}}
- [ ] {{Criterio de la interfaz, p. ej. la pantalla X muestra ... (si hay frontend)}}
- [ ] `npm test` pasa en verde y `npm run build` compila en cada app afectada
- [ ] Cada tarea tiene su propio commit con el test y el código juntos, y la verificación de su grupo pasa en verde después de cada commit
- [ ] {{README/docs actualizados, si procede}}

## Dudas y decisiones

### Dudas para el usuario

> Preguntas que el usuario debe responder antes (o durante) la implementación.

- [ ] **D1.** {{Pregunta}}
  - **Respuesta:** _pendiente_

### Decisiones tomadas por el agente

> Decisiones que el agente ha tomado por su cuenta ante la falta de información. El usuario puede revertirlas.

- **A1.** {{Decisión}} — _Motivo:_ {{por qué}}
