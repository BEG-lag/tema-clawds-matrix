// Genera hooks/scene.ts: lluvia de Clawds naranjas estilo "código cayendo".
// Uso: node scene/build.mjs            (desde la carpeta del mod)
//      node scene/build.mjs <carpeta>  también escribe vistas previas en esa carpeta:
//      matrix-oscuro.html, matrix-claro.html y matrix-quieto.html (como la dibuja
//      la app cuando congela el fondo).
//
// Diseño: cada Clawd es un "carácter" de 12 x 8.5 unidades, con 9 variantes (mira a
// un lado, duerme, levanta brazos, camina, falla de señal...). Una tira es una
// columna de Clawds cuya cabeza (abajo) brilla y cuya cola se desvanece. Cada
// columna del fondo reutiliza una tira con <use>, así caben cientos de Clawds en
// poco texto. Tres capas (lejos, media, cerca) dan profundidad.
// Si la app congela el fondo, cada columna se queda en una pose quieta que ya se
// ve como un cuadro de la lluvia: la pose va en style y la animación en clases.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

// Colores de la escena, con el naranja de Clawd. Oscuro: brasas naranjas sobre negro
// cálido, cabezas color crema. Claro: Clawds naranjas sobre papel crema, cabezas café.
// "gold" es la única columna distinta: una cabeza dorada.
const DARK = { bg: '#0B0705', trail: '#F08A62', head: '#FFE9DB', gold: '#F2C14E', scan: '#170E0A' }
const LIGHT = { bg: '#F4EFE6', trail: '#C9653F', head: '#3A1E12', gold: '#B07A12', scan: '#EAE2D4' }

const W = 1600
const H = 1000
const STEP = 11 // alto de un carácter más su espacio

// ---------- Generador pseudoaleatorio con semilla (misma escena cada vez) ----------
let seed = 20261202
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = list => list[Math.floor(rnd() * list.length)]
const between = (a, b) => a + rnd() * (b - a)
const shuffle = list => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
const n1 = v => Number(v.toFixed(1))

// ---------- Los caracteres: Clawds de un solo trazo ----------
// Rectángulos que no se enciman; los ojos son huecos (evenodd), así el fondo se ve a través.
const R = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`
const body = R(2, 0, 8, 6)
const armL = R(-0.2, 3, 2.2, 2)
const armR = R(10, 3, 2.2, 2)
const armLup = R(0, -1.4, 2, 2.6)
const armRup = R(10, -1.4, 2, 2.6)
const legs = (a = 2.5, b = 2.5) => R(2.5, 6, 1, a) + R(4, 6, 1, b) + R(7, 6, 1, a) + R(8.5, 6, 1, b)
const eyes = (dx = 0, w = 1, h = 1.6, y = 1.6) => R(4 + dx, y, w, h) + R(7 + dx, y, w, h)

const GLYPHS = [
  body + eyes() + armL + armR + legs(), // normal
  body + eyes(-0.7) + armL + armR + legs(), // mira a la izquierda
  body + eyes(0.7) + armL + armR + legs(), // mira a la derecha
  body + R(3.7, 2.5, 1.6, 0.5) + R(6.7, 2.5, 1.6, 0.5) + armL + armR + legs(), // dormido
  body + eyes() + armLup + armRup + legs(), // brazos arriba
  body + eyes(0.4) + armL + armRup + legs(), // saluda
  body + eyes() + armL + armR + legs(2.5, 1.4), // camina
  body + eyes(-0.2, 1.4, 2, 1.3) + armL + armR + legs(), // sorprendido
  // falla de señal: la mitad de arriba corrida a la derecha
  R(3, 0, 8, 3) + R(5, 1.6, 1, 1.4) + R(8, 1.6, 1, 1.4) + R(2, 3, 8, 3) + armL + R(10, 3, 2.2, 2) + legs(),
]

// ---------- Las tiras ----------
// Arriba la cola, abajo la cabeza. La cola lleva fill="currentColor" (naranja); la cabeza
// no lleva fill y hereda el de la columna (crema, o dorado en la columna especial).
const STRIPS = []
for (let s = 0; s < 14; s++) {
  const n = Math.floor(between(8, 27))
  let inner = ''
  for (let i = 0; i < n; i++) {
    const g = pick(GLYPHS.map((_, k) => k))
    const y = i * STEP
    if (i === n - 1) {
      inner += `<use href="#g${g}" y="${y}"/>`
    } else {
      const op = n1(Math.max(0.08, ((i + 1) / n) ** 1.5))
      inner += `<use href="#g${g}" y="${y}" fill="currentColor" opacity="${op}"/>`
    }
  }
  STRIPS.push({ n, svg: `<g id="s${s}">${inner}</g>` })
}
const maxLen = Math.max(...STRIPS.map(s => s.n)) * STEP

// ---------- Las capas ----------
// k: escala; cols: cuántas columnas; dur: segundos que tarda una columna en cruzar.
const LAYERS = [
  { id: 'f', k: 0.9, cols: 84, pitch: 15, opacity: 0.32, dur: [26, 40] },
  { id: 'm', k: 1.35, cols: 50, pitch: 15, opacity: 0.58, dur: [16, 26] },
  { id: 'n', k: 2, cols: 18, pitch: 16, opacity: 0.9, dur: [10, 16] },
]

let total = 0
const layerSvg = LAYERS.map((L, li) => {
  const localW = W / L.k
  const localH = H / L.k
  const from = -maxLen
  const to = Math.ceil(localH + 20)
  const slots = shuffle([...Array(Math.floor(localW / L.pitch)).keys()]).slice(0, L.cols)
  const cols = slots.map((slot, ci) => {
    const si = Math.floor(rnd() * STRIPS.length)
    const strip = STRIPS[si]
    const len = strip.n * STEP
    total += strip.n
    // Pose quieta: la cabeza en algún punto de la pantalla.
    const headY = between(0.08, 1) * localH
    const y = Math.round(headY - len)
    const dur = Math.round(between(...L.dur))
    const progress = (y - from) / (to - from)
    const delay = -Math.round(progress * dur * 10) / 10
    // Una sola columna de la capa cercana lleva la cabeza dorada.
    const gold = li === 2 && ci === 4
    return `<use href="#s${si}" x="${slot * L.pitch + 1}" class="c${gold ? ' o' : ''}" style="transform:translateY(${y}px);animation-duration:${dur}s;animation-delay:${delay}s"/>`
  })
  const keyframes = `@keyframes ${L.id}{from{transform:translateY(${from}px)}to{transform:translateY(${to}px)}}`
  return {
    css: `.${L.id} .c{animation:${L.id} 20s linear infinite}${keyframes}`,
    svg: `<g class="${L.id}" transform="scale(${L.k})" opacity="${L.opacity}">${cols.join('')}</g>`,
  }
})

const vars = c => `--bg:${c.bg};--t:${c.trail};--h:${c.head};--o:${c.gold};--sc:${c.scan}`
const css = (
  `svg{${vars(DARK)}}` +
  `@media (prefers-color-scheme:light){svg{${vars(LIGHT)}}}` +
  `.bg{fill:var(--bg)}.scan{fill:var(--sc)}` +
  `.c{color:var(--t);fill:var(--h)}.c.o{fill:var(--o)}` +
  layerSvg.map(l => l.css).join('') +
  `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`
).replace(/\s*([{}:;,])\s*/g, '$1')

const defs =
  `<defs>` +
  `<pattern id="sl" width="8" height="4" patternUnits="userSpaceOnUse"><rect class="scan" width="8" height="1.2"/></pattern>` +
  GLYPHS.map((d, i) => `<path id="g${i}" fill-rule="evenodd" d="${d}"/>`).join('') +
  STRIPS.map(s => s.svg).join('') +
  `</defs>`

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><style>${css}</style>` +
  defs +
  `<rect class="bg" width="${W}" height="${H}"/>` +
  layerSvg.map(l => l.svg).join('') +
  `<rect width="${W}" height="${H}" fill="url(#sl)" opacity=".5"/>` +
  `</svg>`

if (svg.length > 55000) {
  throw new Error(`La escena mide ${svg.length} caracteres; para que la app la dibuje conviene menos de 55000.`)
}

writeFileSync(
  join(here, '..', 'hooks', 'scene.ts'),
  `// Generado por scene/build.mjs. No lo edites a mano: cambia build.mjs y vuelve a correrlo.\nexport const SCENE = ${JSON.stringify(svg)}\n`,
)
const columns = LAYERS.reduce((a, L) => a + L.cols, 0)
console.log(`scene.ts: ${svg.length} caracteres, ${columns} columnas, ${total} Clawds en pantalla`)

const previewDir = process.argv[2]
if (previewDir) {
  const frozen = svg.replace('</style>', `</style><style>svg{${vars(DARK)}}</style>`).replace('</style>', '</style><style>*{animation:none!important;transition:none!important}</style>')
  // Para ver el modo claro en la vista previa se fijan sus colores en la raíz.
  const light = svg.replace('</style>', `</style><style>svg{${vars(LIGHT)}}</style>`)
  const page = (title, source, bg) =>
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>html,body{margin:0;height:100%;background:${bg}}svg{display:block;width:100vw;height:100vh}</style>${source}`
  const dark = svg.replace('</style>', `</style><style>svg{${vars(DARK)}}</style>`)
  writeFileSync(join(previewDir, 'matrix-oscuro.html'), page('Clawds Matrix oscuro', dark, DARK.bg))
  writeFileSync(join(previewDir, 'matrix-claro.html'), page('Clawds Matrix claro', light, LIGHT.bg))
  writeFileSync(join(previewDir, 'matrix-quieto.html'), page('Clawds Matrix quieto', frozen, DARK.bg))
  console.log(`vistas previas en ${previewDir}`)
}
