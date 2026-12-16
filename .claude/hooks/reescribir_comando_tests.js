// Hook PreToolUse (Bash): detecta cuándo se ejecutan los tests y reescribe el
// comando para que su salida pase por `filtrar_salida_tests.js`, de modo que al
// agente solo le lleguen los bloques de error y el resumen, no el detalle de los
// tests que han pasado. Así se ahorran tokens.
//
// Por qué un PreToolUse y no un PostToolUse: cuando los tests fallan el comando
// sale con código distinto de 0 y Claude Code dispara PostToolUseFailure, que solo
// puede AÑADIR contexto (no reemplazar la salida original). Reescribiendo el
// comando antes de ejecutarlo se filtra igual en ambos casos.
//
// El comando reescrito conserva el código de salida original (pipefail), así que
// Claude sigue viendo "Exit code 1" cuando hay fallos.
//
// Si se quiere la salida completa basta con poner TESTS_SIN_FILTRO=1 delante del
// comando, por ejemplo: `TESTS_SIN_FILTRO=1 npm test`.
//
// Recibe el JSON del evento por stdin. Si el comando no lanza tests sale con 0
// sin decidir nada.

const path = require('node:path')

const RUTA_FILTRO = path.join(__dirname, 'filtrar_salida_tests.js').replace(/\\/g, '/')

// npm|pnpm|yarn|bun [run|run-script] test|t   (también test:unit, test:ci...)
const PATRON_GESTOR = /(^|[\s;&|(])(npm|pnpm|yarn|bun)\s+(run(-script)?\s+)?(test|t)(:[\w:-]+)?(\s|$|[;&|)])/
// vitest directo: `vitest run`, `npx vitest`, `pnpm exec vitest`...
const PATRON_VITEST = /(^|[\s;&|(/\\])vitest(\s|$|[;&|)])/
// Ejecuciones en modo watch: la salida es continua y no se puede filtrar
const PATRON_WATCH = /(^|\s)(--watch|-w)(\s|$)/
const PATRON_SIN_FILTRO = /(^|[\s;&|(])TESTS_SIN_FILTRO=/
const PATRON_YA_FILTRADO = /filtrar_salida_tests\.js/

function lanza_tests(comando) {
  return PATRON_GESTOR.test(comando) || PATRON_VITEST.test(comando)
}

// Si el usuario (o Claude) ya encadena la salida a otro comando (`npm test | tail`)
// o la redirige a un fichero, no se toca: ya la está tratando él.
function tiene_tuberia_o_redireccion(comando) {
  return /(^|[^|])\|([^|]|$)/.test(comando) || /(^|\s)\d*>{1,2}\s*[^&\s]/.test(comando)
}

function debe_filtrarse(comando) {
  return (
    lanza_tests(comando) &&
    !PATRON_WATCH.test(comando) &&
    !PATRON_SIN_FILTRO.test(comando) &&
    !PATRON_YA_FILTRADO.test(comando) &&
    !tiene_tuberia_o_redireccion(comando)
  )
}

// Subshell con pipefail para que el código de salida sea el del comando original
// y no el del filtro. El `\n` antes de `}` evita problemas si el comando termina
// en comentario o en `&`.
function envolver_comando(comando) {
  return `( set -o pipefail; {\n${comando}\n} 2>&1 | node '${RUTA_FILTRO}' )`
}

function main() {
  const trozos = []
  process.stdin.on('data', (trozo) => trozos.push(trozo))
  process.stdin.on('end', () => {
    let evento
    try {
      evento = JSON.parse(Buffer.concat(trozos).toString('utf8'))
    } catch {
      process.exit(0)
    }

    const comando = evento?.tool_input?.command
    if (evento?.tool_name !== 'Bash' || typeof comando !== 'string' || !debe_filtrarse(comando)) {
      process.exit(0)
    }

    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          updatedInput: { ...evento.tool_input, command: envolver_comando(comando) },
          additionalContext:
            'La salida de los tests está filtrada por un hook: solo ves los bloques de error y el resumen. Si necesitas la salida completa, ejecuta el comando con TESTS_SIN_FILTRO=1 por delante.'
        }
      })
    )
  })
}

if (require.main === module) {
  main()
}

module.exports = { debe_filtrarse, envolver_comando }
