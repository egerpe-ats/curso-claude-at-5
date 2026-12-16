// Graba en vídeo el uso del formulario de platos de web-admin SOLO con el teclado.
// Uso: node record-dish-form.mjs <carpeta-salida>
// Requiere la API en :3000 y web-admin en :4200 (npm run dev:api / dev:admin) y el seed cargado.
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'http://localhost:4200'
const OUT_DIR = path.resolve(process.argv[2] ?? './videos')
const DISH_NAME = 'Tosta de tomate y aceite'
const VIEWPORT = { width: 1280, height: 860 }
const STEP = 650 // pausa entre teclas para que el vídeo se pueda seguir

fs.mkdirSync(OUT_DIR, { recursive: true })

const failures = []
function check(cond, msg) {
  console.log(`${cond ? '✔' : '✘'} ${msg}`)
  if (!cond) failures.push(msg)
}

// Indicador de teclas pulsadas y rótulo del paso actual. Son aria-hidden y no capturan el puntero:
// solo sirven para que quien vea el vídeo sepa qué tecla se está pulsando.
const overlayScript = () => {
  const NAMES = {
    Tab: 'Tab', Enter: 'Enter ⏎', ' ': 'Espacio', ArrowDown: '↓', ArrowUp: '↑',
    ArrowLeft: '←', ArrowRight: '→', Backspace: '⌫', Escape: 'Esc'
  }
  function setup() {
    if (document.getElementById('__kbd')) return
    const style = document.createElement('style')
    style.textContent = `
      #__kbd, #__caption { position: fixed; z-index: 99999; pointer-events: none; font-family: Inter, system-ui, sans-serif; }
      #__kbd { right: 24px; bottom: 24px; padding: 10px 18px; border-radius: 10px; background: #fff; color: #111;
               font-size: 22px; font-weight: 700; box-shadow: 0 6px 24px rgba(0,0,0,.5); opacity: 0; transition: opacity .15s; }
      #__kbd.show { opacity: 1; }
      #__caption { right: 16px; top: 96px; width: 262px; padding: 12px 16px;
                   border-radius: 10px; background: rgba(250, 204, 21, .95); color: #111; font-size: 17px; font-weight: 600;
                   text-align: left; line-height: 1.4; box-shadow: 0 6px 24px rgba(0,0,0,.5); }
      #__caption.top { top: 16px; right: auto; left: 50%; transform: translateX(-50%); width: auto; max-width: 760px; text-align: center; }
      #__caption:empty { display: none; }`
    document.head.appendChild(style)
    for (const id of ['__kbd', '__caption']) {
      const el = document.createElement('div')
      el.id = id
      el.setAttribute('aria-hidden', 'true')
      document.body.appendChild(el)
    }
    window.__caption = (text, pos) => {
      const el = document.getElementById('__caption')
      el.textContent = text
      el.classList.toggle('top', pos === 'top')
    }
    let typed = '', timer
    window.addEventListener('keydown', e => {
      const kbd = document.getElementById('__kbd')
      let label
      if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey) {
        typed = (kbd.dataset.typing === '1' ? typed : '') + e.key
        kbd.dataset.typing = '1'
        label = `⌨ ${typed}`
      } else {
        kbd.dataset.typing = '0'
        if (['Shift', 'Control'].includes(e.key)) return
        const base = NAMES[e.key] ?? e.key.toUpperCase()
        label = (e.ctrlKey ? 'Ctrl + ' : '') + (e.shiftKey ? 'Shift + ' : '') + base
      }
      kbd.textContent = label
      kbd.classList.add('show')
      clearTimeout(timer)
      timer = setTimeout(() => { kbd.classList.remove('show'); kbd.dataset.typing = '0' }, 1400)
    }, true)
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup)
  else setup()
}

const browser = await chromium.launch()

// 1) Login fuera de la grabación (no forma parte del formulario a evaluar)
const loginCtx = await browser.newContext({ viewport: VIEWPORT })
const loginPage = await loginCtx.newPage()
await loginPage.goto(`${BASE}/login`)
await loginPage.locator('input[type="email"]').fill('admin@resttek.com')
await loginPage.locator('input[type="password"]').fill('admin@resttek.com')
await loginPage.keyboard.press('Enter')
await loginPage.waitForURL(u => !u.pathname.startsWith('/login'))
const storageState = await loginCtx.storageState()
await loginCtx.close()

// 2) Contexto grabado
const ctx = await browser.newContext({
  viewport: VIEWPORT,
  storageState,
  recordVideo: { dir: OUT_DIR, size: VIEWPORT }
})
await ctx.addInitScript(overlayScript)
const page = await ctx.newPage()

const wait = (ms = STEP) => page.waitForTimeout(ms)
const caption = async (text, pos) => { await page.evaluate(([t, p]) => window.__caption?.(t, p), [text, pos]); await wait(400) }
const press = async (key, times = 1) => { for (let i = 0; i < times; i++) { await page.keyboard.press(key); await wait() } }
const type = async text => { await page.keyboard.type(text, { delay: 90 }); await wait() }
const focused = () => page.evaluate(() => {
  const el = document.activeElement
  return { id: el?.id ?? '', tag: el?.tagName ?? '', text: (el?.getAttribute('aria-label') ?? el?.textContent ?? '').trim() }
})

await page.goto(`${BASE}/restaurants/rest-1/dishes/new`)
await page.getByRole('heading', { level: 1, name: 'Nuevo plato' }).waitFor()
await page.waitForFunction(() => document.querySelectorAll('#new-ingredient option').length > 1)
check(await page.title() === 'Nuevo plato · RestTek', 'El título de la pestaña identifica la página')
await wait(800)

// --- Paso 1: navegación por los campos ---
await caption('1. Navegación con Tab: enlace de salto → formulario')
await press('Tab')
check((await focused()).text === 'Saltar al contenido principal', 'El primer Tab muestra el enlace "Saltar al contenido principal"')
await wait(500)
await press('Enter')
check((await focused()).id === 'main-content', 'Enter en el enlace de salto lleva el foco al contenido principal')

const expectedOrder = [
  ['', 'Volver a la lista de platos'],
  ['dish-name'], ['dish-price'], ['dish-category'], ['dish-available'], ['dish-description'],
  ['new-ingredient'], ['new-ingredient-qty'], ['', 'Añadir ingrediente'],
  ['', 'Cancelar'], ['', 'Guardar plato']
]
await caption('1. Tab recorre los campos en orden lógico, con el foco siempre visible')
const order = []
for (const [id, text] of expectedOrder) {
  await press('Tab')
  const f = await focused()
  order.push(f.id || f.text)
  check(id ? f.id === id : f.text.includes(text), `Orden de tabulación: ${id || text}`)
}

await caption('1. Shift + Tab recorre el formulario hacia atrás')
await press('Shift+Tab', 2)
check((await focused()).text.includes('Añadir ingrediente'), 'Shift+Tab retrocede en el orden inverso')
await press('Tab', 2)
check((await focused()).text.includes('Guardar plato'), 'Foco de vuelta en "Guardar plato"')

// --- Paso 2: enviar vacío ---
await caption('2. Enter en "Guardar plato" con el formulario vacío')
await press('Enter')
await page.locator('.error-summary').waitFor()
await wait(400)
check((await focused()).id === 'dish-name', 'Tras el envío fallido el foco va al primer campo con error')
check(await page.locator('.error-summary li').count() === 2, 'El resumen enumera 2 errores (nombre y precio)')
check(await page.locator('#dish-name').getAttribute('aria-invalid') === 'true', 'El nombre queda marcado con aria-invalid')
check((await page.locator('#dish-price').getAttribute('aria-describedby'))?.includes('dish-price-error'), 'El error de precio está asociado al campo con aria-describedby')
await caption('2. Se muestran los errores: resumen arriba y mensaje junto a cada campo')
await wait(2600)

// --- Paso 3: añadir dos ingredientes y quitar uno ---
await caption('3. Añadir ingredientes: elegir con las flechas y escribir la cantidad')
await press('Tab', 5)
check((await focused()).id === 'new-ingredient', 'Foco en el selector de ingrediente')
await press('ArrowDown') // Tomate
await press('Tab')
await press('Control+a')
await type('0.3')
await caption('3. Enter en la cantidad añade el ingrediente (no envía el formulario)')
await press('Enter')
check(await page.locator('.ingredient-chip').count() === 1, 'Primer ingrediente añadido con Enter')
check((await focused()).id === 'new-ingredient', 'El foco vuelve al selector para añadir otro')
check(await page.locator('.error-summary li').count() === 2, 'Enter en la cantidad no ha enviado el formulario')

await caption('3. Segundo ingrediente, añadido con Espacio sobre el botón')
await press('ArrowDown', 2) // Queso mozzarella
await press('Tab')
await press('Control+a')
await type('0.2')
await press('Tab')
check((await focused()).text.includes('Añadir ingrediente'), 'Foco en "Añadir ingrediente"')
await press(' ')
check(await page.locator('.ingredient-chip').count() === 2, 'Segundo ingrediente añadido con Espacio')
check((await focused()).id === 'new-ingredient', 'El foco vuelve al selector tras pulsar el botón')
await wait(800)

await caption('3. Tab hasta "Eliminar Tomate" y Enter para quitarlo')
await press('Tab', 3)
const removeFocus = await focused()
check(removeFocus.text.startsWith('Eliminar Tomate'), `Foco en el botón con nombre accesible "${removeFocus.text}"`)
await press('Enter')
await wait(400)
check(await page.locator('.ingredient-chip').count() === 1, 'Ingrediente eliminado')
const afterRemove = await focused()
check(afterRemove.text.startsWith('Eliminar Queso mozzarella'), 'El foco pasa al ingrediente siguiente y no se pierde')
const live = await page.locator('[aria-live="polite"]').textContent()
check(live.includes('eliminado'), `Anuncio para lectores de pantalla: "${live.trim()}"`)
await wait(1200)

// --- Paso 4: rellenar y crear ---
await caption('4. Shift + Tab hasta el nombre y rellenar el resto de campos')
await press('Shift+Tab', 8)
check((await focused()).id === 'dish-name', 'Shift+Tab hasta el campo nombre')
await type(DISH_NAME)
check(await page.locator('#dish-name-error').count() === 0, 'El error del nombre desaparece al corregirlo')
await press('Tab')
await type('8.50')
await press('Tab')
await press('ArrowUp') // Principal → Entrante
check(await page.locator('#dish-category').inputValue() === 'entrante', 'Categoría "Entrante" elegida con las flechas')
await press('Tab') // Disponible: Sí
await press('Tab')
await type('Pan tostado con tomate rallado y aceite de oliva virgen extra.')
check(await page.locator('.error-summary').count() === 0, 'Sin errores pendientes')

await caption('4. Tab hasta "Guardar plato" y Enter para crear el plato')
await press('Tab', 6)
check((await focused()).text.includes('Guardar plato'), 'Foco en "Guardar plato"')
await press('Enter')

// --- Paso 5: resultado ---
await page.waitForURL('**/restaurants/rest-1/dishes')
const row = page.getByRole('row', { name: new RegExp(DISH_NAME) }).last()
await row.waitFor()
await row.evaluate(el => el.scrollIntoView({ block: 'center' }))
await row.evaluate(el => { el.style.outline = '3px solid #facc15'; el.style.outlineOffset = '-3px' })
await caption(`5. Plato "${DISH_NAME}" creado y visible en la lista`, 'top')
check(await row.isVisible(), 'El plato creado aparece en la lista')
check(await page.title() === 'Platos · RestTek', 'El título cambia a "Platos · RestTek"')
await wait(3500)

const video = page.video()
await ctx.close()
await browser.close()

const finalPath = path.join(OUT_DIR, 'formulario-platos-solo-teclado.webm')
fs.renameSync(await video.path(), finalPath)
console.log(`\nVídeo: ${finalPath}`)
console.log(failures.length ? `\n${failures.length} comprobaciones fallidas` : '\nTodas las comprobaciones pasan')
process.exit(failures.length ? 1 : 0)
