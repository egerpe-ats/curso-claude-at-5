---
name: implement-plan
description: Implementa un plan de plans/ (generado con plan-feature) tarea a tarea con TDD estricto, en una rama nueva sacada de development, marcando cada checkbox del plan y haciendo un commit por tarea. Después valida los criterios de aceptación. Úsala cuando el usuario pida implementar el plan que se le pasa.
argument-hint: <ruta o nombre del plan en plans/>
allowed-tools: Read, Glob, Grep, Edit, Write, Skill, AskUserQuestion, mcp__slack__slack_post_message, Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git branch:*), Bash(git rev-parse:*), Bash(git show-ref:*), Bash(git switch:*), Bash(git checkout:*), Bash(git add:*), Bash(git commit:*), Bash(npm test:*), Bash(npx vitest:*), Bash(ls:*)
---

# Implementar un plan

Implementa el plan que indique el usuario, tarea a tarea y con **TDD estricto**.

## Contexto

- Rama actual: !`git branch --show-current 2>/dev/null || echo "sin repositorio git"`
- Ramas locales: !`git branch --list 2>/dev/null || echo "sin repositorio git"`
- Estado del repositorio: !`git status --short 2>/dev/null || echo "sin repositorio git"`
- Planes disponibles: !`ls plans 2>/dev/null || echo "no hay carpeta plans/"`

## Plan indicado por el usuario

$ARGUMENTS

## 0. Nada sin plan

**Hasta que el usuario no indique qué plan implementar, no se toca nada**: ni ramas, ni archivos, ni commits.

- Si `$ARGUMENTS` está vacío, enséñale los planes disponibles y pregúntale con `AskUserQuestion` cuál quiere implementar. No sigas hasta que responda.
- Si lo que indica no coincide con ningún archivo de `plans/` (acepta la ruta completa, el nombre con o sin `.md`, o un fragmento que identifique un único plan), díselo y pregúntale de nuevo.
- Si el contexto dice "sin repositorio git", avisa al usuario y para.

## 1. Leer y preparar

1. Lee el plan completo, además de `CLAUDE.md` y la documentación de `docs/` que el plan mencione.
2. Extrae de los metadatos el **nombre de la rama** (fila `Rama git`). Si no aparece, pregunta al usuario; no lo inventes.
3. Revisa la sección **Dudas para el usuario**. Si hay alguna con la respuesta _pendiente_, pregúntaselas todas juntas con `AskUserQuestion` antes de empezar y anota las respuestas en el plan. Es la única pausa permitida antes de implementar.
4. Si `git status` muestra cambios sin commitear ajenos al plan, avisa al usuario y pregúntale cómo seguir (no los descartes ni los incluyas en los commits por tu cuenta).

## 2. Crear la rama

1. Comprueba si existe la rama `development` (`git show-ref --verify --quiet refs/heads/development`).
2. Si **no existe**, créala desde `main` o, si no hay `main`, desde `master` (`git branch development <base>`). Si no existe ninguna de las dos, avisa al usuario y para.
3. Si la rama del plan **ya existe**, cámbiate a ella y continúa por la primera tarea sin marcar (permite retomar un plan a medias). Si no, créala desde `development`: `git switch -c <rama-del-plan> development`.
4. Cambia el **Estado** de los metadatos del plan a `En curso`.

No hagas `git push` en ningún momento.

## 3. Implementar las tareas, de una en una

Recorre la **Lista de tareas** en orden, saltando las que ya estén marcadas `- [x]`. Para cada tarea:

### a) Rojo

- Escribe primero el test (o los tests) en `tests/` que describan el comportamiento de la tarea, siguiendo el estilo de los existentes (integración por HTTP con `tests/helpers/app_de_prueba.js` y BD `:memory:`).
- Ejecuta `npm test` y **comprueba que el test nuevo falla, y que falla por el motivo esperado** (no por un error de sintaxis o de import). Si pasa sin tocar código, el test no prueba nada nuevo: corrígelo.

### b) Verde

- Escribe el **código mínimo** para que el test pase, respetando las capas y convenciones de `CLAUDE.md` (controllers, services, repositories, models, middlewares, routes; snake_case; sin `;`; `const` en vez de `var`; Express 5; sentencias preparadas con `?`).
- Ejecuta `npm test`: debe pasar **toda** la suite, no solo el test nuevo.

### c) Refactor

- Limpia el código y los tests si hace falta, sin cambiar el comportamiento, y vuelve a ejecutar `npm test` en verde.

### Tareas sin código que probar

Si una tarea no admite un test propio (actualizar `README.md`/`docs`, añadir una dependencia, ejecutar `npm test`...), hazla directamente y deja la suite en verde. Si la tarea es solo "escribir tests" de algo ya implementado, los tests deben pasar y conviene comprobar que fallarían rompiendo temporalmente el código (y deshaciendo el cambio). Si en el plan una tarea de tests va después de la tarea de código que cubre, aplica TDD igualmente: escribe esos tests al empezar la tarea de código y haz las dos juntas, marcando ambas.

### d) Marcar y commitear

1. Marca la tarea en el plan: `- [ ]` → `- [x]`.
2. Haz un commit que incluya **el test, el código y el plan**, usando el slash command `commit` (herramienta `Skill`, skill `commit`) con este argumento:
   `Modo automático (implement-plan): NO preguntes al usuario por el mensaje, omite el paso 5 y haz el commit directamente. Tarea: <número y texto de la tarea>`
   Respeta el resto de sus reglas (Conventional Commits, `git add` de archivos concretos, nunca `vendehumos.db` ni secretos, línea `Co-Authored-By` si está configurada). **No preguntes al usuario por cada mensaje**: el desarrollo no debe bloquearse.
3. Pasa a la siguiente tarea.

### Si algo se atasca

Si una tarea no puede completarse (un test que no consigues poner en verde tras varios intentos razonables, una contradicción en el plan, una dependencia que no se puede instalar...), **para**, no la marques, deja la rama en un estado coherente y explica al usuario qué ha pasado y qué necesitas. No desactives ni borres tests para salir del paso.

## 4. Validar los criterios de aceptación

Con todas las tareas hechas, recorre los **Criterios de aceptación** uno a uno:

- Valida cada criterio con evidencia real: ejecutando `npm test`, revisando el test que lo cubre o comprobando el archivo correspondiente (README, docs...). Si un criterio no tiene test que lo cubra, añádelo (rojo → verde si destapa un fallo).
- Marca `- [x]` cada criterio a medida que lo validas. Si alguno no se cumple, corrígelo si está dentro del alcance del plan; si no, déjalo sin marcar y anota el motivo debajo.
- Cuando acabes, pon el **Estado** del plan en `Completado` (o `Pendiente de revisión` si queda algún criterio sin cumplir) y haz un último commit con el mismo procedimiento del paso 3d (tipo `docs` o `test`, según lo que incluya).

## 5. Avisar por Slack y resumen final

### a) Aviso a Slack

Cuando la implementación haya terminado (todas las tareas hechas y los criterios validados), **avisa al equipo por Slack** con la herramienta `mcp__slack__slack_post_message`, en el canal `curso-cc5` (`channel_id`: `C0CT545TW3T`). El mensaje, en español y breve, incluye: el nombre del plan, la rama, tareas completadas y número de commits, criterios de aceptación validados (y los que no se cumplen, si los hay), el resultado final de `npm test` y el estado final del plan (`Completado` o `Pendiente de revisión`). Ejemplo:
`✅ Implementación terminada: 20261215-42-filtrar-por-votos-minimos. Rama: 42-filtrar-por-votos-minimos. 6/6 tareas, 7 commits. Criterios: 5/5 validados. npm test: verde. Estado: Completado.`

Si el envío falla (herramienta no disponible, canal no encontrado...), no repitas el intento en bucle ni bloquees la skill: continúa y menciónalo en el resumen. Si la implementación se detiene antes de terminar (ver «Si algo se atasca»), no envíes este aviso de finalización.

### b) Resumen al usuario

Responde al usuario con un **resumen breve**:

- Rama creada (y si hubo que crear `development`).
- Tareas completadas y número de commits.
- Criterios de aceptación validados y, si los hay, los que no se cumplen y por qué.
- Resultado final de `npm test`.
- Decisiones relevantes o desviaciones respecto al plan.
- Si el aviso a Slack se envió correctamente.

## Restricciones

- No empieces sin un plan indicado por el usuario.
- No hagas `git push`, ni reescribas historial (`--amend`, `rebase`, `reset`), ni hagas merge a `development`/`main`.
- No uses `--no-verify` ni saltes hooks.
- El único mensaje a Slack es el aviso final del paso 5, en el canal `curso-cc5`. No publiques en ningún otro canal.
- No implementes nada fuera del alcance del plan; si ves algo necesario que no está, coméntalo en el resumen.
- Un commit por tarea (los tests de esa tarea, su código y el plan actualizado).
