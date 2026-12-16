---
description: Crea un commit siguiendo la especificación Conventional Commits
argument-hint: [pista opcional sobre el tipo, scope o contexto del cambio]
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git branch:*), Bash(git add:*), Bash(git commit:*), Bash(echo:*)
---

# Commit con Conventional Commits

Crea un commit de los cambios actuales siguiendo la especificación [Conventional Commits 1.0.0](https://www.conventionalcommits.org/es/v1.0.0/).

## Contexto

- Estado del repositorio: !`git status --short 2>/dev/null || echo "el repositorio no está inicializado"`
- Rama actual: !`git branch --show-current 2>/dev/null || echo "el repositorio no está inicializado"`
- Cambios en staging: !`git diff --cached 2>/dev/null || echo "el repositorio no está inicializado"`
- Cambios sin stagear: !`git diff 2>/dev/null || echo "el repositorio no está inicializado"`
- Últimos commits (para respetar el estilo del repo): !`git log --oneline -10 2>/dev/null || echo "el repositorio no está inicializado"`

## Pista del usuario

$ARGUMENTS

## Formato del mensaje

```
<tipo>[scope opcional][!]: <descripción>

[cuerpo opcional]

[pie(s) opcional(es)]
```

### Tipos permitidos

| Tipo       | Cuándo usarlo                                                      |
| ---------- | ------------------------------------------------------------------ |
| `feat`     | Nueva funcionalidad (SemVer MINOR)                                 |
| `fix`      | Corrección de un bug (SemVer PATCH)                                |
| `docs`     | Solo documentación (README, docs/...)                              |
| `style`    | Formato que no afecta al significado (espacios, comas, etc.)       |
| `refactor` | Cambio de código que ni arregla un bug ni añade funcionalidad      |
| `perf`     | Mejora de rendimiento                                              |
| `test`     | Añadir o corregir tests                                            |
| `build`    | Cambios en el sistema de build o dependencias (package.json, etc.) |
| `ci`       | Cambios en la configuración de CI                                  |
| `chore`    | Tareas de mantenimiento que no tocan src ni tests                  |
| `revert`   | Revierte un commit anterior                                        |

### Reglas

1. La **descripción** va en minúsculas, en imperativo, sin punto final y con un máximo de ~72 caracteres en la primera línea.
2. El **scope** es opcional y va entre paréntesis, con un sustantivo que describa la zona del código (por ejemplo `vendehumos`, `db`, `routes`, `services`, `readme`).
3. El **cuerpo** (opcional) va separado por una línea en blanco y explica el _qué_ y el _porqué_, no el _cómo_.
4. Un **BREAKING CHANGE** se indica con `!` tras el tipo/scope (`feat(api)!: ...`) y/o con un pie `BREAKING CHANGE: <descripción>`.
5. Los **pies** van tras otra línea en blanco (`Refs: #123`, `BREAKING CHANGE: ...`).
6. Redacta el mensaje en **español**, salvo que el historial reciente muestre claramente otro idioma. Los tipos (`feat`, `fix`...) siempre se escriben en inglés tal cual la especificación.
7. Un commit = un cambio lógico. Si los cambios mezclan propósitos distintos, propón dividirlos en varios commits y hazlos de uno en uno.

## Pasos

1. Revisa el contexto de arriba. Si aparece "el repositorio no está inicializado", sigue la restricción correspondiente (más abajo) y no continúes con los pasos siguientes. Si no hay cambios (ni staged ni unstaged), avisa al usuario y no hagas nada más.
2. Si no hay nada en staging, decide qué archivos corresponden al cambio y añádelos con `git add <archivos concretos>`. No uses `git add -A` ni `git add .`, y **nunca** añadas archivos con secretos (`.env`, credenciales) ni la base de datos `vendehumos.db`.
3. Analiza el diff y elige el tipo y scope que mejor describan el cambio. Si hay una pista en `$ARGUMENTS`, tenla en cuenta.
4. Redacta el mensaje conforme a las reglas anteriores.
5. Antes de hacer el commit, muestra el mensaje que has preparado al usuario, y preguntale con la tool `askUserQuestion` si le parece bien. Si te dice que no, entonces preparas otro mensaje y le vuelves a preguntar. Cuando acepte el que le muestras, entonces continua con los siguientes pasos.
6. Crea el commit con `git commit` (pasa el mensaje con varios `-m` o con un heredoc para respetar cuerpo y pies). Si hay una línea de atribución `Co-Authored-By` configurada para esta sesión, añádela como último pie.
7. Ejecuta `git status --short` para confirmar el resultado y muestra al usuario el mensaje de commit final.

## Restricciones

- No hagas `git push`, no cambies de rama ni reescribas historial (`--amend`, `rebase`, `reset`) salvo que el usuario lo pida expresamente.
- No uses `--no-verify` ni saltes hooks. Si un hook falla, arregla la causa y crea un commit nuevo.
- Si los comandos del contexto devuelven "el repositorio no está inicializado", no hay repositorio git: informa al usuario y decide con él cómo seguir (por ejemplo, preguntarle si quiere que ejecutes `git init`). No ejecutes `git init` por tu cuenta.

## Ejemplos

```
feat(vendehumos): añadir filtro por categoría en el listado
```

```
fix(db): evitar sembrar datos cuando la tabla ya tiene filas
```

```
refactor(services)!: renombrar obtener_todos a listar_vendehumos

BREAKING CHANGE: la función obtener_todos ya no existe, usa listar_vendehumos.
```

```
docs(readme): documentar los parámetros de paginación
```
