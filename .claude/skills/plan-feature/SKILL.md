---
name: plan-feature
description: Genera un plan de implementación en Markdown para una issue de GitHub (se busca con gh), lo guarda en plans/ y lo publica como comentario de la issue. Si el plan afecta a varias aplicaciones, agrupa las tareas por aplicación para poder implementarlas en paralelo con subagentes. Úsala cuando el usuario pida planificar, diseñar o preparar el trabajo de una issue antes de implementarla.
argument-hint: <num_issue>
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, mcp__slack__slack_post_message, Bash(date:*), Bash(git branch:*), Bash(git status:*), Bash(git remote:*), Bash(ls:*), Bash(gh auth status:*), Bash(gh repo view:*), Bash(gh issue view:*), Bash(gh issue comment:*), Bash(gh api repos/*)
---

# Plan de implementación

Genera el plan de implementación de **una issue de GitHub**, guárdalo como Markdown en `plans/` y súbelo como **comentario de esa issue**. **Esta skill solo planifica: no implementes código, no crees ramas ni worktrees y no hagas commits.**

## Contexto

- Fecha de hoy (`yyyyMMdd`): !`date +%Y%m%d`
- Rama actual: !`git branch --show-current 2>/dev/null || echo "sin repositorio git"`
- Remoto: !`git remote get-url origin 2>/dev/null || echo "sin remoto origin"`

## Issue indicada por el usuario

$ARGUMENTS

## Pasos

### 1. Obtener la issue con `gh`

La issue la **indica el usuario**: no la elijas ni la busques tú por tu cuenta.

1. Extrae el número de issue de `$ARGUMENTS` (acepta `42`, `#42` o la URL de la issue). Si no hay ninguno, pregúntaselo con `AskUserQuestion` y no sigas hasta que responda. No lo inventes. Cualquier texto adicional que acompañe al número es contexto extra del usuario.
2. Comprueba que `gh` funciona: `gh auth status` y `gh repo view --json nameWithOwner`. Si falla (sin autenticar, sin remoto...), para y explica qué falta. No intentes autenticarte tú.
3. Lee la issue: `gh issue view <num> --json number,title,body,labels,state,url,comments`.
   - Si no existe, díselo al usuario y para.
   - Si está cerrada, avísale y pregunta si quiere planificarla igualmente.
4. De la issue sacas: título y cuerpo (la descripción del trabajo), el tipo (etiquetas `bug`, `feature`, `enhancement`, `documentation`, `question`) y las aplicaciones afectadas (etiquetas `proyecto:api`, `proyecto:web-admin`, `proyecto:web-empleados`, `proyecto:web-clientes`). Las etiquetas son una pista: confirma las aplicaciones afectadas investigando el código (paso 2).
5. Revisa también los comentarios de la issue: pueden aclarar el alcance o contener decisiones del equipo.
6. **Plan previo**: busca entre los comentarios uno cuyo cuerpo empiece por el marcador `<!-- resttek-plan:`. Si existe, no crees un segundo comentario: avisa al usuario y pregúntale si quiere reemplazar el plan existente (en ese caso, se editará ese mismo comentario en el paso 5). Si no quiere, para.
7. Si la descripción de la issue es demasiado ambigua para planificar, pregunta lo imprescindible; el resto de incertidumbres van a la sección de dudas del plan.

### 2. Investigar el código

Antes de escribir el plan, lee lo necesario para que sea concreto y realista:

- `CLAUDE.md` (arquitectura, estilos y convenciones) y `README.md`.
- La documentación de `docs/` que aplique (`docs/arquitectura/`, `docs/dominio/`). Consúltala antes de tocar el dominio.
- El código afectado en cada paquete: en la API, **identifica antes qué estilo aplica** (hexagonal + DDD en `contexts/employee/`, por capas en `restaurant`, `dish`, `ingredient` y `order`); en los frontends, qué patrón sigue la app (Store en `web-admin` y `web-empleados`; `core/` + `.subscribe()` en `web-clientes`; `web-shared` si toca auth, interceptores o `base.css`). Lee también los tests existentes.
- En un bug, localiza la causa probable y descríbela en el contexto.

Los planes deben respetar las convenciones de `CLAUDE.md`, y cada tarea debe indicar rutas reales de `packages/<paquete>/...`.

### 3. Decidir los grupos de aplicaciones

Determina qué paquetes toca el trabajo: `api`, `web-admin`, `web-empleados`, `web-clientes` y `web-shared`.

- **Una sola aplicación**: una única sección de tareas. No hace falta ningún grupo especial.
- **Varias aplicaciones**: agrupa las tareas **por aplicación**, con una sección por cada una, para que luego cada grupo pueda implementarse en paralelo por un subagente en su propio worktree. Para que eso funcione:
  - Cada grupo es **autocontenido**: sus tareas solo tocan archivos de su paquete y pueden implementarse, probarse y commitearse sin esperar a las de otro grupo. Dos grupos nunca deben editar el mismo archivo.
  - Define en la sección **Contrato entre aplicaciones** lo que une los grupos (endpoints, métodos, cuerpos de petición/respuesta, códigos HTTP, modelos TypeScript compartidos) con el suficiente detalle para que el frontend pueda trabajar contra el contrato sin que la API esté terminada (por ejemplo, con la respuesta esperada de cada endpoint).
  - Si hay cambios en `web-shared` de los que dependen varias apps, ponlos en un grupo propio **«Compartido (web-shared)»** que se implementa **antes** de los grupos que lo consumen. Indica la dependencia en el campo **Depende de** del grupo.
  - Cada grupo lleva su campo **Depende de** (`ninguno` o el grupo del que depende) y su **Verificación** (comando para comprobarlo). Un grupo sin dependencias puede ir en paralelo con los demás.
  - Verificación por paquete: `api` → `npm test -w @resttek/api`; frontends → `npm run build -w @resttek/<paquete>` (no hay tests de frontend configurados, así que la «prueba» de una tarea de frontend es que el build compile; si el cambio es lógica pura y se puede probar sin montar un test runner nuevo, dilo en las decisiones, no añadas tooling por tu cuenta).

### 4. Calcular el nombre del plan

Formato: `<yyyyMMdd>-<num_issue>-<breve_descripcion>`

- `yyyyMMdd`: la fecha de hoy del contexto.
- `num_issue`: solo el número, sin `#`.
- `breve_descripcion`: 2-5 palabras en español sacadas del título de la issue, en minúsculas, sin tildes ni ñ (`ñ` → `n`), sin signos y unidas con guiones (`-`).

Ejemplo: `20261215-42-filtrar-por-votos-minimos`

La **rama de git** es el nombre del plan **sin la fecha**: `<num_issue>-<breve_descripcion>` (en el ejemplo, `42-filtrar-por-votos-minimos`). Debe aparecer en los metadatos del plan.

El archivo se guarda en `plans/<nombre_del_plan>.md`, en la raíz del proyecto (crea la carpeta si no existe). Si ya existe un plan **local** con ese nombre, no lo sobrescribas: pregunta al usuario si quiere actualizarlo o usar otra descripción.

### 5. Redactar el plan desde la plantilla

Lee `assets/template.md` (junto a este `SKILL.md`, en `.claude/skills/plan-feature/assets/template.md`) y rellénala respetando su estructura y sus secciones. Las secciones de grupos de aplicaciones y de contrato solo se mantienen si el plan afecta a varias aplicaciones (la plantilla explica cómo).

1. **Marcador** (primera línea del archivo): `<!-- resttek-plan:<nombre_del_plan> -->`. Es lo que permite a `implement-plan` reconocer este comentario como el plan de la issue. No lo quites ni lo cambies.
2. **Metadatos**: nombre del plan, rama git, issue (con su URL), tipo, aplicaciones afectadas, fecha, estado (`Borrador`) y estimación total.
3. **Tarea**: qué hay que hacer, según la issue. En un bug, comportamiento actual y esperado.
4. **Contexto**: estado actual del código y motivo del cambio, con rutas de archivos concretas.
5. **Alcance**: qué entra y qué queda fuera.
6. **Contrato entre aplicaciones** (solo si hay varias).
7. **Lista de tareas**, como checkboxes `- [ ]`, en el orden en que deben implementarse y, si hay varias aplicaciones, agrupadas por aplicación. El proyecto trabaja con **TDD** y hace **un commit por tarea**:
   - Cada tarea es un incremento pequeño que agrupa **su test y su código**. No separes los tests en tareas propias.
   - Cada tarea tiene tres apartados:
     - **Test (rojo):** archivo de test y casos concretos que deben fallar antes de escribir el código (en frontends, la comprobación que debe fallar o el build que debe romperse).
     - **Código (verde):** archivos y funciones por capa (según `CLAUDE.md`) que hacen pasar el test.
     - **Commit:** mensaje propuesto en formato Conventional Commits (con el ámbito de la aplicación, p. ej. `feat(api): ...`). Incluye el test y el código juntos y se hace con la verificación del grupo en verde.
   - Cada tarea debe poder hacerse en **5-10 minutos** (test incluido); si es mayor, divídela. Indica una estimación.
   - Numera las tareas por grupo con un prefijo (`API-1`, `ADM-1`, `EMP-1`, `CLI-1`, `SHR-1`); en un plan de una sola aplicación basta con numerarlas `1, 2, 3...`.
   - Ordena las tareas para que el proyecto quede en verde después de cada commit. Si un cambio rompe tests existentes (por ejemplo, proteger una ruta), adapta esos tests en la misma tarea o en una tarea previa de preparación.
   - Las tareas que no cambian comportamiento (documentación, preparación solo de tests) indican "no aplica" en el test y explican por qué. Aun así llevan su propio commit.
   - Incluye la tarea de actualizar `README.md`/`docs` cuando proceda. Va en el grupo más cercano a lo que documenta, o en un grupo **«Documentación»** final si toca varios paquetes (se implementa después de los demás).
8. **Criterios de aceptación**: como checkboxes `- [ ]`, verificables y observables (códigos HTTP, cuerpos de respuesta, comportamiento en pantalla, casos de error, tests en verde y builds correctos). Incluye siempre uno que exija un commit por tarea con test y código juntos y la verificación en verde tras cada commit.
9. **Dudas y decisiones**:
   - _Dudas para el usuario_: preguntas que debe contestar él, como checkboxes con la línea `Respuesta: pendiente`. Si no hay ninguna, escribe "Ninguna".
   - _Decisiones tomadas por el agente_: todo lo que hayas resuelto por tu cuenta ante la falta de información, con su motivo. Si no hay ninguna, escribe "Ninguna".

Elimina del resultado todos los marcadores `{{...}}` y las notas de la plantilla que sean solo instrucciones; no dejes texto de relleno.

### 6. Guardar, subir a la issue, avisar por Slack y resumir

1. Guarda el plan con `Write` en `plans/<nombre_del_plan>.md`.
2. **Sube el plan a la issue como comentario**, con el contenido íntegro del archivo (incluido el marcador de la primera línea). Usa siempre `--body-file`, para evitar problemas de comillas y saltos de línea en Windows:
   - Comentario nuevo: `gh issue comment <num> --body-file plans/<nombre_del_plan>.md`
   - Reemplazar un plan previo (acordado en el paso 1.6): edita ese mismo comentario con `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id_comentario> -F body=@plans/<nombre_del_plan>.md`. Obtén `<id_comentario>` con `gh api repos/{owner}/{repo}/issues/<num>/comments` (el que empieza por el marcador).
   - Comprueba el resultado releyendo la issue (`gh issue view <num> --json comments`) y guarda la URL del comentario. Si la subida falla, **dilo claramente**: el plan solo existe en local y `implement-plan` no podrá usarlo hasta que se suba. No lo des por subido.
3. **Avisa al equipo por Slack** con la herramienta `mcp__slack__slack_post_message`, en el canal `curso-cc5` (`channel_id`: `C0CT545TW3T`). El mensaje, en español y breve, indica que el plan está listo e incluye: el número de issue, el nombre del plan, la rama sugerida, las aplicaciones afectadas, el número de tareas con la estimación total, cuántas dudas quedan pendientes y el enlace al comentario de la issue. No pegues el plan entero. Ejemplo:
   `📝 Plan listo para la issue #42: 20261215-42-filtrar-por-votos-minimos. Rama sugerida: 42-filtrar-por-votos-minimos. Apps: api, web-admin. 6 tareas, ~45 min. Dudas pendientes: 2. Plan: <url del comentario>`
   Si el envío falla (herramienta no disponible, canal no encontrado...), no repitas el intento en bucle ni bloquees la skill: continúa y menciona el fallo en tu respuesta al usuario.
4. Responde al usuario con: la ruta local del plan, la URL del comentario en la issue, el nombre de la rama sugerida, las aplicaciones afectadas (y si el plan permite implementarse en paralelo), el número de tareas con la estimación total y las **dudas pendientes** que debe contestar. Indícale que, cuando las responda, puede pedirte que actualices el plan (se actualizará también el comentario de la issue), y confirma si el aviso a Slack se envió.

## Restricciones

- Solo se crea o modifica el archivo del plan en `plans/`. No toques código fuente, tests ni documentación del proyecto.
- En GitHub solo se hace **lectura de la issue** y **un comentario con el plan** (nuevo, o la edición del comentario del plan previo). No edites el cuerpo de la issue, ni sus etiquetas, ni la cierres, ni crees otras issues.
- El único mensaje a Slack es el aviso final del paso 6, en el canal `curso-cc5`. No publiques en ningún otro canal.
- No crees la rama, ni worktrees, ni hagas commit del plan salvo que el usuario lo pida.
- No inventes el número de issue ni marques ninguna casilla como completada: todas las tareas y criterios empiezan en `- [ ]`.
- Redacta el plan en español.
