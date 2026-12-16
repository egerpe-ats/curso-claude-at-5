---
name: plan-feature
description: Genera un plan de implementación en Markdown (carpeta plans/) para una nueva funcionalidad, un bug u otro cambio, a partir de una plantilla. Úsala cuando el usuario pida planificar, diseñar o preparar el trabajo de una feature, fix o issue antes de implementarlo.
argument-hint: <num_issue> <descripción de la funcionalidad o bug>
allowed-tools: Read, Glob, Grep, Write, mcp__slack__slack_post_message, Bash(date:*), Bash(git branch:*), Bash(git status:*), Bash(ls:*)
---

# Plan de implementación

Genera un plan de implementación para el trabajo descrito por el usuario y guárdalo como archivo Markdown en `plans/`. **Esta skill solo planifica: no implementes código, no crees la rama ni hagas commits.**

## Contexto

- Fecha de hoy (`yyyyMMdd`): !`date +%Y%m%d`
- Rama actual: !`git branch --show-current 2>/dev/null || echo "sin repositorio git"`

## Petición del usuario

$ARGUMENTS

## Pasos

### 1. Entender la petición

- Identifica el **número de issue** y la **descripción** del trabajo en `$ARGUMENTS`. Averigua también si es una funcionalidad nueva, un bug, un refactor, etc.
- Si falta el número de issue, pregúntaselo al usuario con `AskUserQuestion` antes de seguir. No lo inventes.
- Si la descripción es demasiado ambigua para planificar, pregunta lo imprescindible; el resto de incertidumbres van a la sección de dudas del plan (paso 4).

### 2. Investigar el código

Antes de escribir el plan, lee lo necesario para que sea concreto y realista:

- `CLAUDE.md` (arquitectura, capas y convenciones del proyecto) y `README.md`.
- La documentación de `docs/` que aplique (por ejemplo, `docs/api/api-pagination.md` si el plan toca paginación).
- El código afectado: rutas, controllers, services, repositories, models, middlewares y los tests existentes en `tests/`.
- En un bug, localiza la causa probable y descríbela en el contexto.

Los planes deben respetar las convenciones de `CLAUDE.md`: el código nuevo se reparte por capas (controllers, services, repositories, models, middlewares, routes), funciones en snake_case, sin `;`, `const` en lugar de `var`, Express 5, tests de integración con Vitest, y actualizar `README.md` si se añaden endpoints.

### 3. Calcular el nombre del plan

Formato: `<yyyyMMdd>-<num_issue>-<breve_descripcion>`

- `yyyyMMdd`: la fecha de hoy del contexto.
- `num_issue`: solo el número, sin `#`.
- `breve_descripcion`: 2-5 palabras en español, en minúsculas, sin tildes ni ñ (`ñ` → `n`), sin signos y unidas con guiones (`-`).

Ejemplo: `20261215-42-filtrar-por-votos-minimos`

La **rama de git** es el nombre del plan **sin la fecha**: `<num_issue>-<breve_descripcion>` (en el ejemplo, `42-filtrar-por-votos-minimos`). Debe aparecer en los metadatos del plan.

El archivo se guarda en `plans/<nombre_del_plan>.md`, en la raíz del proyecto (crea la carpeta si no existe). Si ya existe un plan con ese nombre, no lo sobrescribas: pregunta al usuario si quiere actualizarlo o usar otra descripción.

### 4. Redactar el plan desde la plantilla

Lee `assets/template.md` (junto a este `SKILL.md`, en `.claude/skills/plan-feature/assets/template.md`) y rellénala respetando su estructura y sus secciones, sin quitar ninguna:

1. **Metadatos**: nombre del plan, rama git, issue, tipo, fecha, estado (`Borrador`) y estimación total.
2. **Tarea**: qué hay que hacer. En un bug, comportamiento actual y esperado.
3. **Contexto**: estado actual del código y motivo del cambio, con rutas de archivos concretas.
4. **Alcance**: qué entra y qué queda fuera.
5. **Lista de tareas**: como checkboxes `- [ ]`, en el orden en que deben implementarse. El proyecto trabaja con **TDD** y hace **un commit por tarea**:
   - Cada tarea es un incremento pequeño que agrupa **su test y su código**. No separes los tests en tareas propias.
   - Cada tarea tiene tres apartados:
     - **Test (rojo):** archivo de test y casos concretos que deben fallar antes de escribir el código.
     - **Código (verde):** archivos y funciones por capa (según `CLAUDE.md`) que hacen pasar el test.
     - **Commit:** mensaje propuesto en formato Conventional Commits. Incluye el test y el código juntos y se hace con `npm test` en verde.
   - Cada tarea debe poder hacerse en **5-10 minutos** (test incluido); si es mayor, divídela. Indica una estimación.
   - Ordena las tareas para que el proyecto quede en verde después de cada commit. Si un cambio rompe tests existentes (por ejemplo, proteger una ruta), adapta esos tests en la misma tarea o en una tarea previa de preparación.
   - Las tareas que no cambian comportamiento (documentación, preparación solo de tests) indican "no aplica" en el test y explican por qué. Aun así llevan su propio commit.
   - Incluye la tarea de actualizar `README.md`/`docs` cuando proceda.
6. **Criterios de aceptación**: como checkboxes `- [ ]`, verificables y observables (códigos HTTP, cuerpos de respuesta, casos de error, tests en verde). Incluye siempre uno que exija un commit por tarea con test y código juntos y `npm test` en verde tras cada commit.
7. **Dudas y decisiones**:
   - _Dudas para el usuario_: preguntas que debe contestar él, como checkboxes con la línea `Respuesta: pendiente`. Si no hay ninguna, escribe "Ninguna".
   - _Decisiones tomadas por el agente_: todo lo que hayas resuelto por tu cuenta ante la falta de información, con su motivo. Si no hay ninguna, escribe "Ninguna".

Elimina del resultado todos los marcadores `{{...}}` y las notas de la plantilla que sean solo instrucciones; no dejes texto de relleno.

### 5. Guardar, avisar por Slack y resumir

1. Guarda el plan con `Write` en `plans/<nombre_del_plan>.md`.
2. **Avisa al equipo por Slack** con la herramienta `mcp__slack__slack_post_message`, en el canal `curso-cc5` (`channel_id`: `C0CT545TW3T`). El mensaje, en español y breve, indica que el plan está listo e incluye: el nombre del plan, la ruta (`plans/<nombre_del_plan>.md`), la rama sugerida, el número de tareas con la estimación total y cuántas dudas quedan pendientes. No pegues el plan entero. Ejemplo:
   `📝 Plan listo: 20261215-42-filtrar-por-votos-minimos (plans/20261215-42-filtrar-por-votos-minimos.md). Rama sugerida: 42-filtrar-por-votos-minimos. 6 tareas, ~45 min. Dudas pendientes: 2.`
   Si el envío falla (herramienta no disponible, canal no encontrado...), no repitas el intento en bucle ni bloquees la skill: continúa y menciona el fallo en tu respuesta al usuario.
3. Responde al usuario con: la ruta del plan, el nombre de la rama sugerida, el número de tareas con la estimación total y las **dudas pendientes** que debe contestar. Indícale que, cuando las responda, puede pedirte que actualices el plan, y confirma si el aviso a Slack se envió.

## Restricciones

- Solo se crea o modifica el archivo del plan en `plans/`. No toques código fuente, tests ni documentación del proyecto.
- El único mensaje a Slack es el aviso final del paso 5, en el canal `curso-cc5`. No publiques en ningún otro canal.
- No crees la rama ni hagas commit del plan salvo que el usuario lo pida.
- No inventes el número de issue ni marques ninguna casilla como completada: todas las tareas y criterios empiezan en `- [ ]`.
- Redacta el plan en español.
