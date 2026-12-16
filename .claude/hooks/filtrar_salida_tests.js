// Filtro de la salida de Vitest: de todo lo que imprime una ejecución de tests
// se queda solo con lo que le sirve al agente:
//
//   - los bloques de error (tests y suites que fallan, errores no controlados),
//   - el resumen final (Test Files / Tests / Duration).
//
// Se descartan la cabecera, las líneas de los tests que pasan y el stdout de
// los tests, que es lo que más tokens gasta y no aporta nada cuando todo va bien.
//
// Lo usa el hook `reescribir_comando_tests.js`, que encadena la salida del
// comando de tests a este script por stdin. Es a prueba de fallos: si la salida
// no tiene el formato de Vitest (por ejemplo, un error de Node antes de arrancar)
// se imprime tal cual, sin tocarla.

const MARCA_ANSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/g
// Separador con título de Vitest: "⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯"
const SEPARADOR_CON_TITULO = /^\s*⎯+\s+\S.*\S\s+⎯+\s*$/
const INICIO_RESUMEN = /^\s*Test Files\s/

function quitar_ansi(texto) {
  return texto.replace(MARCA_ANSI, '')
}

function filtrar_salida_tests(salida) {
  const lineas = salida.split('\n')
  const limpias = lineas.map(quitar_ansi)

  const indice_resumen = limpias.findIndex((linea) => INICIO_RESUMEN.test(linea))
  if (indice_resumen === -1) {
    return salida
  }

  const indice_errores = limpias.findIndex((linea, i) => i < indice_resumen && SEPARADOR_CON_TITULO.test(linea))
  const resumen = lineas.slice(indice_resumen).join('\n').trimEnd()

  if (indice_errores === -1) {
    return `Todos los tests han pasado.\n${resumen}\n`
  }

  const errores = lineas.slice(indice_errores, indice_resumen).join('\n').trim()
  return `${errores}\n\n${resumen}\n`
}

function main() {
  const trozos = []
  process.stdin.on('data', (trozo) => trozos.push(trozo))
  process.stdin.on('end', () => {
    process.stdout.write(filtrar_salida_tests(Buffer.concat(trozos).toString('utf8')))
  })
}

if (require.main === module) {
  main()
}

module.exports = { filtrar_salida_tests }
