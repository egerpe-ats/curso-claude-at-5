---
name: implement-plan
description: Implementa una issue de GitHub a partir de su plan (el comentario de la issue generado con plan-feature), tarea a tarea con TDD estricto y usando git worktrees (uno de integración y, si el plan es paralelo, uno por subagente). Si la issue no tiene plan no implementa nada. Al terminar deja la PR lista para revisar. Úsala cuando el usuario pida implementar una issue.
argument-hint: <num_issue>
allowed-tools: Read, Glob, Grep, Edit, Write, Agent, AskUserQuestion, mcp__slack__slack_post_message, Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git branch:*), Bash(git rev-parse:*), Bash(git show-ref:*), Bash(git ls-remote:*), Bash(git worktree:*), Bash(git merge:*), Bash(git add:*), Bash(git commit:*), Bash(git push:*), Bash(git -C:*), Bash(npm install:*), Bash(npm test:*), Bash(npm run build:*), Bash(npx vitest:*), Bash(ls:*), Bash(gh auth status:*), Bash(gh repo view:*), Bash(gh issue view:*), Bash(gh issue comment:*), Bash(gh pr create:*), Bash(gh pr list:*), Bash(gh pr view:*), Bash(gh api repos/*)
---

# Implementar una issue

Implementa la issue que indique el usuario a partir de su **plan**, tarea a tarea y con **TDD estricto**, trabajando en **git worktrees**, y deja la **PR lista para revisar**.

## Contexto

- Rama actual: !`git branch --show-current 2>/dev/null || echo "sin repositorio git"`
- Raíz del repositorio: !`git rev-parse --show-toplevel 2>/dev/null || echo "sin repositorio git"`
- Ramas locales: !`git branch --list 2>/dev/null || echo "sin repositorio git"`
- Worktrees existentes: !`git worktree list 2>/dev/null || echo "sin repositorio git"`
- Estado del repositorio: !`git status --short 2>/dev/null || echo "sin repositorio git"`

## Issue indicada por el usuario

$ARGUMENTS

## 0. Nada sin issue y nada sin plan

**Hasta que no haya una issue indicada y con plan, no se toca nada**: ni ramas, ni worktrees, ni archivos, ni commits.

1. Extrae el número de issue de `$ARGUMENTS` (`42`, `#42` o la URL). Si está vacío, pídeselo al usuario con `AskUserQuestion` y no sigas hasta que responda. No elijas tú una issue ni la busques por tu cuenta.
2. Si el contexto dice "sin repositorio git", avisa al usuario y para.
3. Comprueba `gh auth status` y `gh repo view --json nameWithOwner`. Si falla, para y explica qué falta; no intentes autenticarte tú.
4. Lee la issue: `gh issue view <num> --json number,title,body,labels,state,url,comments`. Si no existe, díselo y para. Si está cerrada, avísale y pregunta si sigue adelante.
5. **Busca el plan** entre los comentarios de la issue: el que empieza por el marcador `<!-- resttek-plan:<nombre_del_plan> -->`. Si hay varios, usa el más reciente.
6. **Si la issue no tiene plan, NO implementes nada.** No improvises uno ni empieces "por lo evidente". Indica al usuario que la issue #<num> no tiene plan y que debe generarlo primero con la skill `plan-feature <num>`, y termina ahí.
7. El plan del **comentario es la fuente de verdad** (es lo que se ha publicado y revisado). Un archivo local en `plans/` con el mismo nombre solo es una copia, que puede estar desactualizada: si difieren, usa el comentario y dilo en el resumen.

## 1. Leer y preparar

1. Lee el plan completo (el comentario), además de `CLAUDE.md` y la documentación de `docs/` que el plan mencione.
2. Extrae de los metadatos: el **nombre del plan**, la **rama** (fila `Rama git`) y el tipo de **Ejecución** (`Secuencial` o `Paralela por aplicaciones`). Si falta la rama, pregunta al usuario; no la inventes.
3. Revisa **Dudas para el usuario**. Si alguna tiene la respuesta _pendiente_, pregúntaselas todas juntas con `AskUserQuestion` antes de empezar y anota las respuestas en el plan. Es la única pausa permitida antes de implementar.
4. Si `git status` muestra cambios sin commitear en el checkout principal, no pasa nada por ellos (el trabajo se hace en worktrees aparte) pero no los toques, ni los descartes ni los incluyas en ningún commit.
5. Si el plan está `Completado`, o la rama ya tiene una PR abierta (`gh pr list --head <rama> --state open`), avisa al usuario y pregunta cómo seguir.

## 2. Crear la rama y los worktrees

Todo el trabajo ocurre en worktrees, **separados del checkout principal**, dentro de `<raíz del repo>/.claude/worktrees/` (a partir de aquí, `<carpeta>`). Crea la carpeta si no existe y usa siempre rutas absolutas. Esa ruta debe estar en el `.gitignore` del checkout principal (`.claude/worktrees/`); si no lo está, avisa al usuario en el resumen en lugar de commitear ese cambio por tu cuenta.

### a) Rama base

1. Comprueba si existe `development` (`git show-ref --verify --quiet refs/heads/development`).
2. Si **no existe**, créala desde `main` o, si no hay `main`, desde `master` (`git branch development <base>`). Si no existe ninguna de las dos, avisa al usuario y para.

### b) Worktree de integración

Es donde se reúne todo el trabajo, se actualiza el plan y se prepara la PR.

- Si la rama del plan **no existe**: `git worktree add <carpeta>/<rama> -b <rama> development`.
- Si la rama **ya existe** (se retoma un plan a medias): si ya tiene worktree (`git worktree list`), reutilízalo; si no, `git worktree add <carpeta>/<rama> <rama>`. Continúa por la primera tarea sin marcar.
- En el worktree de integración escribe el plan en `plans/<nombre_del_plan>.md` (a partir del comentario, o la versión ya existente en la rama si se retoma) y cambia el **Estado** a `En curso`.
- Ejecuta `npm install` en el worktree (cada worktree necesita sus propios `node_modules`).

### c) Worktrees de subagentes (solo si la Ejecución es paralela)

Si el plan tiene **varios grupos de aplicaciones**, crea **un worktree y una rama por cada grupo**, todos partiendo de la rama de integración, para que cada subagente trabaje de forma independiente de los demás:

```bash
git worktree add <carpeta>/<rama>-<grupo> -b <rama>-<grupo> <rama>
```

Con `<grupo>` = `api`, `web-admin`, `web-empleados`, `web-clientes`, `web-shared`, `docs`. Ejecuta `npm install` en cada uno.

Si el plan es **secuencial** (una sola aplicación), no crees worktrees de subagentes: se trabaja directamente en el worktree de integración.

No hagas `git push` de nada hasta el paso 6.

## 3. Implementar las tareas

Reglas comunes, tanto en secuencial como en paralelo:

- **Un commit por tarea**, con su test, su código y la verificación del grupo en verde.
- Los commits se hacen con `git -C <worktree> add <archivos concretos>` y `git -C <worktree> commit`, siguiendo **Conventional Commits** y usando el mensaje propuesto en el plan (ajústalo si hace falta). No uses la skill/slash command `commit` en los worktrees: lee el estado del checkout principal, no del worktree. Nunca añadas `resttek.db`, `.env` ni secretos. Termina el mensaje con la línea `Co-Authored-By` que esté configurada para el repositorio (si la hay). No preguntes al usuario por cada mensaje: el desarrollo no debe bloquearse.
- **Todos los comandos se ejecutan dentro del worktree correspondiente** (rutas absolutas, `git -C <worktree>`, `npm ... -w`/`--prefix` desde esa carpeta). Nunca edites archivos del checkout principal ni de otro worktree.
- Verificación por paquete: `api` → `npm test -w @resttek/api`; frontends → `npm run build -w @resttek/<paquete>` (no hay tests de frontend configurados); documentación → la verificación del grupo.

### Flujo de cada tarea (TDD)

1. **Rojo:** escribe primero el test que describa el comportamiento de la tarea, siguiendo el estilo de los existentes. Ejecútalo y **comprueba que falla por el motivo esperado** (no por un error de sintaxis o de import). Si pasa sin tocar código, el test no prueba nada nuevo: corrígelo. En un frontend, la comprobación "roja" es la que indica el plan (build que no compila, test unitario puntual si el plan lo pide...).
2. **Verde:** escribe el **código mínimo** para que pase, respetando la arquitectura y convenciones de `CLAUDE.md` (identifica antes qué estilo aplica en la API; en frontends, el patrón de cada app). Pasa **toda** la verificación del grupo, no solo lo nuevo.
3. **Refactor:** limpia sin cambiar el comportamiento y repite la verificación en verde.
4. **Commit** de la tarea.

Tareas sin código que probar (documentación, dependencias...): hazlas directamente y deja la verificación en verde. Si una tarea es solo "escribir tests" de algo ya implementado, los tests deben pasar y conviene comprobar que fallarían rompiendo temporalmente el código (y deshaciendo el cambio).

### a) Plan secuencial

Recorre la lista de tareas en orden en el worktree de integración, saltando las marcadas `- [x]`. Tras cada tarea, marca `- [ ]` → `- [x]` en el plan y haz que **el mismo commit** incluya test, código y el plan actualizado.

### b) Plan paralelo, con subagentes

1. Respeta las dependencias de los grupos (campo **Depende de**). Primero los grupos sin dependencias, **todos a la vez**; los que dependen de otros, cuando estos estén integrados (paso 4). Como norma: `web-shared` antes de las apps que lo consumen y `docs` el último.
2. Lanza **un subagente por grupo en el mismo mensaje** con la herramienta `Agent` (`general-purpose`) para que corran en paralelo. Cada prompt es autocontenido e incluye: la ruta absoluta de **su worktree** y su rama; el texto completo de **su grupo** de tareas; el **Contrato entre aplicaciones**; la sección de Contexto del plan; las reglas comunes y el flujo TDD de este paso 3; y estas restricciones:
   - Trabaja **solo** en su worktree y **solo** en los archivos de su paquete.
   - **No toques el archivo del plan** (lo marca el orquestador al integrar: así no hay conflictos).
   - No hagas `git push`, ni merge, ni rebase, ni `--amend`, ni toques otras ramas.
   - Un commit por tarea; si se atasca, para sin marcar nada y devuelve qué ha pasado.
   - Al terminar devuelve un informe breve: tareas completadas (con su hash de commit), resultado de la verificación, desviaciones del plan y problemas.
3. Espera a que acaben todos los subagentes del tramo. No des por buena su palabra: en el paso 4 verificas tú el resultado.

### Si algo se atasca

Si una tarea no puede completarse (un test que no consigues poner en verde tras varios intentos razonables, una contradicción en el plan, una dependencia que no se puede instalar...), **para**, no la marques, deja las ramas en un estado coherente y explica al usuario qué ha pasado y qué necesitas. En modo paralelo, deja que terminen los demás subagentes e integra lo que esté completo y verde. No desactives ni borres tests para salir del paso, y no abras la PR.

## 4. Integrar (solo en plan paralelo)

Con los subagentes de un tramo terminados, en el **worktree de integración**:

1. Para cada grupo, en orden de dependencias: `git -C <integración> merge --no-ff <rama>-<grupo> -m "merge: <grupo> (#<num>)"`. Como los grupos tocan paquetes distintos, no debería haber conflictos. Si los hay, resuélvelos solo si son triviales y evidentes; si no, para y explica al usuario.
2. Tras cada merge, ejecuta la verificación completa en el worktree de integración (`npm test` y el `npm run build -w ...` de cada app integrada). Si falla, corrígelo con un commit propio (rojo → verde si destapa un fallo de contrato entre apps) o para y explica.
3. Marca en el plan las tareas del grupo como `- [x]` y haz un commit en la integración con el plan actualizado.
4. Cuando un grupo ya integrado sea dependencia de otro pendiente, crea/actualiza el worktree del segundo desde la rama de integración (`git -C <worktree> merge <rama>`) antes de lanzar su subagente.
5. Al terminar todos los grupos, elimina los worktrees y ramas de subagentes, ya integrados: `git worktree remove <carpeta>/<rama>-<grupo>` y `git branch -d <rama>-<grupo>`. No uses `-D` ni `--force`: si Git se niega, es que hay trabajo sin integrar y hay que mirarlo.

## 5. Validar los criterios de aceptación

Con todas las tareas hechas, en el worktree de integración, recorre los **Criterios de aceptación** uno a uno:

- Valida cada criterio con evidencia real: ejecutando `npm test` y los builds, revisando el test que lo cubre o comprobando el archivo correspondiente (README, docs...). Si un criterio no tiene test que lo cubra, añádelo (rojo → verde si destapa un fallo).
- Marca `- [x]` cada criterio a medida que lo validas. Si alguno no se cumple, corrígelo si está dentro del alcance del plan; si no, déjalo sin marcar y anota el motivo debajo.
- Cuando acabes, pon el **Estado** del plan en `Completado` (o `Pendiente de revisión` si queda algún criterio sin cumplir) y haz un último commit en la integración (tipo `docs` o `test`, según lo que incluya).
- Sincroniza el plan final con la issue: edita el comentario del plan con `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id_comentario> -F body=@<ruta del plan>` (el `<id_comentario>` sale de `gh api repos/{owner}/{repo}/issues/<num>/comments`), para que la issue muestre las casillas marcadas.

## 6. Dejar la PR lista para revisar

Solo si todas las tareas están hechas y la verificación completa está en verde.

1. **Base de la PR**: `development`. Comprueba si existe en el remoto (`git ls-remote --exit-code --heads origin development`). Si no existe, pregunta al usuario con `AskUserQuestion` si quiere publicarla (`git push origin development`, creada desde `main`) o abrir la PR contra `main`. No la publiques sin su respuesta.
2. Publica **solo la rama del plan**: `git -C <integración> push -u origin <rama>`. Nunca hagas push a `main` ni a `development` (salvo la publicación de `development` aprobada arriba), ni con `--force`.
3. Redacta el cuerpo de la PR en un archivo temporal **fuera del repo** (el directorio scratchpad de la sesión) y pásalo con `--body-file`. Debe contener, en español:
   - **Resumen** de lo que cambia y por qué.
   - `Closes #<num>` para que la issue se cierre al fusionar.
   - **Cambios por aplicación** (una viñeta por grupo, con sus tareas).
   - **Criterios de aceptación** del plan con su estado y la evidencia.
   - **Cómo probarlo**: comandos y pasos manuales si los hay.
   - **Resultado de la verificación**: `npm test` y builds de cada app.
   - Desviaciones respecto al plan o decisiones relevantes, y lo que se ha dejado fuera de alcance.
   - Como última línea: `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
4. Crea la PR **lista para revisar, no en borrador**: `gh pr create --base <base> --head <rama> --title "<título>" --body-file "<archivo>"`. Título en Conventional Commits o el de la issue, menos de ~70 caracteres. Copia las etiquetas existentes de la issue con `--label` (solo las que existan). No añadas revisores ni asignados salvo que el usuario lo pida.
5. Comprueba con `gh pr view <url> --json url,state,isDraft,baseRefName,headRefName` que existe, está abierta y `isDraft` es `false`.
6. **No fusiones la PR** ni la marques para auto-merge.

## 7. Avisar por Slack y resumen final

### a) Aviso a Slack

Cuando la PR esté creada, **avisa al equipo por Slack** con `mcp__slack__slack_post_message`, en el canal `curso-cc5` (`channel_id`: `C0CT545TW3T`). El mensaje, en español y breve, incluye: la issue, el nombre del plan, la rama, tareas completadas y número de commits, criterios validados (y los que no se cumplen, si los hay), el resultado final de la verificación, el estado del plan y la URL de la PR. Ejemplo:
`✅ PR lista para revisar (issue #42, plan 20261215-42-filtrar-por-votos-minimos). Rama: 42-filtrar-por-votos-minimos. 6/6 tareas, 7 commits. Criterios: 5/5. npm test: verde. Estado: Completado. PR: <url>`

Si el envío falla, no repitas el intento en bucle ni bloquees la skill: continúa y menciónalo en el resumen. Si la implementación se detiene antes de terminar, no envíes este aviso.

### b) Resumen al usuario

Responde con un **resumen breve**:

- URL de la PR y su base (y si hubo que crear/publicar `development`).
- Modo de ejecución (secuencial o paralelo, con qué grupos) y ruta del worktree de integración (en `.claude/worktrees/`), indicando que puede borrarse tras fusionar la PR con `git worktree remove <ruta>`.
- Tareas completadas y número de commits.
- Criterios de aceptación validados y, si los hay, los que no se cumplen y por qué.
- Resultado final de `npm test` y de los builds.
- Decisiones relevantes o desviaciones respecto al plan, y diferencias entre el comentario de la issue y la copia local, si las hubo.
- Si el aviso a Slack se envió correctamente.

## Restricciones

- No empieces sin una issue indicada por el usuario **y** con un plan publicado en ella. Sin plan, no se implementa nada: díselo al usuario y para.
- Todo el trabajo se hace en worktrees; no modifiques el checkout principal ni cambies su rama.
- `git push` solo de la rama del plan (y de `development` si el usuario lo aprueba). No reescribas historial (`--amend`, `rebase`, `reset`), no uses `--force`, no hagas merge a `development`/`main` ni fusiones la PR. Los merges permitidos son solo los de las ramas de subagentes a la rama de integración.
- No uses `--no-verify` ni saltes hooks.
- El único mensaje a Slack es el aviso final del paso 7, en el canal `curso-cc5`. No publiques en ningún otro canal.
- En GitHub, solo: leer la issue, editar el comentario del plan, y crear la PR. No edites el cuerpo ni las etiquetas de la issue, ni la cierres a mano.
- No implementes nada fuera del alcance del plan; si ves algo necesario que no está, coméntalo en el resumen.
- Un commit por tarea (su test, su código y, en secuencial, el plan actualizado).
