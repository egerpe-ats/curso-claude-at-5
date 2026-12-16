# {{titulo}}

## Metadatos

| Campo            | Valor                                                    |
| ---------------- | -------------------------------------------------------- |
| Plan             | `{{yyyyMMdd}}-{{num_issue}}-{{breve_descripcion}}`       |
| Rama git         | `{{num_issue}}-{{breve_descripcion}}`                    |
| Issue            | #{{num_issue}}                                           |
| Tipo             | {{feature / bugfix / refactor / docs / chore}}        |
| Fecha            | {{yyyy-MM-dd}}                                           |
| Estado           | Borrador                                                 |
| Estimación total | {{suma de las tareas, p. ej. ~60 min}}                   |

## Tarea

{{Descripción clara y breve de lo que hay que hacer: la funcionalidad a añadir o el bug a corregir. En un bug, incluye el comportamiento actual y el esperado.}}

## Contexto

{{Qué hay hoy en el código y por qué se hace este cambio. Indica los archivos, capas y documentación relevantes que has revisado, con rutas concretas (por ejemplo `src/services/...`). Menciona las convenciones del proyecto que afectan al cambio.}}

## Alcance

### Incluido

- {{Qué sí se va a hacer}}

### Fuera de alcance

- {{Qué no se va a hacer en este plan}}

## Lista de tareas

> **Flujo TDD.** Cada tarea agrupa su test y su código y se cierra con un commit propio:
>
> 1. **Rojo:** escribe el test y ejecuta `npm test` para comprobar que falla por el motivo esperado.
> 2. **Verde:** escribe el código mínimo para que pase.
> 3. **Refactor:** limpia el código si hace falta, con todos los tests en verde.
> 4. **Commit:** ejecuta `npm test` (todo en verde) y haz un commit con el test y el código juntos, siguiendo Conventional Commits.
>
> Cada tarea debe poder completarse en 5-10 minutos.

- [ ] **1. {{Título del incremento}}** _(~10 min)_
  - **Test (rojo):** `tests/{{archivo}}.test.js` — {{casos que deben fallar antes de escribir el código}}
  - **Código (verde):** `src/{{capa}}/{{archivo}}.js` — {{funciones y cambios por capa}}
  - **Commit:** `{{tipo}}({{ámbito}}): {{descripción}}`

- [ ] **2. {{Título del incremento}}** _(~5 min)_
  - **Test (rojo):** `tests/{{archivo}}.test.js` — {{casos}}
  - **Código (verde):** `src/{{capa}}/{{archivo}}.js` — {{cambios}}
  - **Commit:** `{{tipo}}({{ámbito}}): {{descripción}}`

- [ ] **3. Documentación** _(~5 min)_
  - **Test:** no aplica, porque solo cambia documentación. Ejecuta `npm test` para confirmar que todo sigue en verde.
  - **Cambios:** `README.md` — {{qué se documenta}}
  - **Commit:** `docs: {{descripción}}`

## Criterios de aceptación

- [ ] {{Criterio verificable y observable, p. ej. `GET /ruta` devuelve 200 con ...}}
- [ ] {{Criterio de error o caso límite}}
- [ ] `npm test` pasa en verde, incluidos los tests nuevos
- [ ] Cada tarea tiene su propio commit con el test y el código juntos, y `npm test` pasa en verde después de cada commit
- [ ] {{README/docs actualizados, si procede}}

## Dudas y decisiones

### Dudas para el usuario

> Preguntas que el usuario debe responder antes (o durante) la implementación.

- [ ] **D1.** {{Pregunta}}
  - **Respuesta:** _pendiente_

### Decisiones tomadas por el agente

> Decisiones que el agente ha tomado por su cuenta ante la falta de información. El usuario puede revertirlas.

- **A1.** {{Decisión}} — _Motivo:_ {{por qué}}
