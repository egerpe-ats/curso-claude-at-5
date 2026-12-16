#!/usr/bin/env bash
# Hook PreToolUse: pide confirmación al usuario antes de lanzar el script de
# seed (`npm run seed` o `node scripts/seed.js`), porque VACÍA la tabla
# `vendehumos` y vuelve a insertar los datos de ejemplo.
#
# Recibe el JSON del evento por stdin. Si el comando lanza el seed responde con
# `permissionDecision: "ask"` (Claude Code muestra la pregunta al usuario y solo
# ejecuta el comando si la acepta). En cualquier otro caso sale con 0 sin
# decidir nada.
#
# No depende de jq: el comando se extrae con sed.

entrada=$(cat)

comando=$(printf '%s' "$entrada" | sed -n 's/.*"command"[[:space:]]*:[[:space:]]*"\(\([^"\\]\|\\.\)*\)".*/\1/p' | head -n 1)

# npm/pnpm/yarn/bun [run|run-script] seed
patron_gestor='(^|[^A-Za-z0-9_-])(npm|pnpm|yarn|bun)[[:space:]]+(run(-script)?[[:space:]]+)?seed([^A-Za-z0-9_-]|$)'
# node [opciones] [ruta/]scripts/seed[.js] (en JSON las barras invertidas van duplicadas)
patron_node='(^|[^A-Za-z0-9_-])node[[:space:]]+([^;&|]*[[:space:]])?(\.[/\\]+)?scripts[/\\]+seed(\.js)?([^A-Za-z0-9_.-]|$)'

if [[ "$comando" =~ $patron_gestor ]] || [[ "$comando" =~ $patron_node ]]
then
  cat <<'JSON'
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "ask",
    "permissionDecisionReason": "Se va a lanzar el script de seed: VACÍA la tabla vendehumos (los registros que hayas creado se perderán) y vuelve a insertar los 20 de ejemplo. ¿Quieres continuar?"
  }
}
JSON
fi

exit 0
