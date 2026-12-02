// Genera hooks/scene.ts: lluvia de Clawds naranjas estilo "código cayendo".
// Uso: node scene/build.mjs            (desde la carpeta del mod)
//      node scene/build.mjs <carpeta>  también escribe vistas previas en esa carpeta:
//      matrix-oscuro.html, matrix-claro.html y matrix-quieto.html (como la dibuja
//      la app cuando congela el fondo).
//
// Diseño: cada Clawd es un "carácter" de 12 x 8.5 unidades, con 9 variantes (mira a
// un lado, duerme, levanta brazos, camina, falla de señal...). Una tira es una
// columna de Clawds cuya cabeza (abajo) brilla y cuya cola se desvanece. Para que
// la animación fluya, una tira son pocos trazos (cola en cuatro tramos y cabeza), cada
// columna del fondo la reutiliza con <use>, y no hay transparencias de grupo ni
// degradados. Tres capas (lejos, media, cerca) dan profundidad con el color.
// Si la app congela el fondo, cada columna se queda en una pose quieta que ya se
// ve como un cuadro de la lluvia: la pose va en style y la animación en clases.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

// Colores de la escena, con el naranja de Clawd. Oscuro: brasas naranjas sobre negro
// cálido, cabezas color crema. Claro: Clawds naranjas sobre papel crema, cabezas café.
// "gold" es la única columna distinta: una cabeza dorada.
const DARK = { bg: '#0B0705', trail: '#F08A62', head: '#FFE9DB', gold: '#F2C14E' }
const LIGHT = { bg: '#F4EFE6', trail: '#C9653F', head: '#3A1E12', gold: '#B07A12' }

const W = 1600
const H = 1000
const STEP = 9 // alto de un carácter (8.5) más un hueco mínimo: filas juntas, la cola no parpadea al pasar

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

// ---------- Los caracteres ----------
// Cada Clawd es una lista de trazos que no se enciman: el cuerpo con los brazos en un
// solo polígono, las piernas y los ojos, que son huecos (evenodd) para que el fondo se
// vea a través. Pocos trazos por Clawd = la app lo dibuja rápido y no lo congela.
const P = pts => `M${pts.map(([x, y]) => `${x} ${y}`).join('L')}z`
const rect = (x, y, w, h) => ({ x, y, d: `h${w}v${h}h${-w}z` })
// Cuerpo con brazos: a los lados, arriba (los dos) o saludando (el derecho arriba).
const torso = {
  side: [[2, 0], [10, 0], [10, 3], [12.2, 3], [12.2, 5], [10, 5], [10, 6], [2, 6], [2, 5], [-0.2, 5], [-0.2, 3], [2, 3]],
  up: [[0, -1.4], [2, -1.4], [2, 0], [10, 0], [10, -1.4], [12, -1.4], [12, 1.2], [10, 1.2], [10, 6], [2, 6], [2, 1.2], [0, 1.2]],
  wave: [[2, 0], [10, 0], [10, -1.4], [12, -1.4], [12, 1.2], [10, 1.2], [10, 6], [2, 6], [2, 5], [-0.2, 5], [-0.2, 3], [2, 3]],
  // falla de señal: la mitad de arriba corrida a la derecha
  glitch: [[3, 0], [11, 0], [11, 3], [12.2, 3], [12.2, 5], [10, 5], [10, 6], [2, 6], [2, 5], [-0.2, 5], [-0.2, 3], [3, 3]],
}
const legs = (a = 2.5, b = 2.5) => [rect(2.5, 6, 1, a), rect(4, 6, 1, b), rect(7, 6, 1, a), rect(8.5, 6, 1, b)]
const eyes = (dx = 0, w = 1, h = 1.6, y = 1.6) => [rect(4 + dx, y, w, h), rect(7 + dx, y, w, h)]

const GLYPHS = [
  { t: 'side', parts: [...eyes(), ...legs()] }, // normal
  { t: 'side', parts: [...eyes(-0.7), ...legs()] }, // mira a la izquierda
  { t: 'side', parts: [...eyes(0.7), ...legs()] }, // mira a la derecha
  { t: 'side', parts: [rect(3.7, 2.5, 1.6, 0.5), rect(6.7, 2.5, 1.6, 0.5), ...legs()] }, // dormido
  { t: 'up', parts: [...eyes(), ...legs()] }, // brazos arriba
  { t: 'wave', parts: [...eyes(0.4), ...legs()] }, // saluda
  { t: 'side', parts: [...eyes(), ...legs(2.5, 1.4)] }, // camina
  { t: 'side', parts: [...eyes(-0.2, 1.4, 2, 1.3), ...legs()] }, // sorprendido
  { t: 'glitch', parts: [rect(5, 1.6, 1, 1.4), rect(8, 1.6, 1, 1.4), ...legs()] }, // falla de señal
]
const glyphPath = (g, oy) => {
  const { t, parts } = GLYPHS[g]
  return P(torso[t].map(([x, y]) => [x, n1(y + oy)])) + parts.map(r => `M${r.x} ${n1(r.y + oy)}${r.d}`).join('')
}

// ---------- Las tiras ----------
// Para que la animación fluya, una tira son pocos trazos: la cola en cuatro tramos de
// opacidad creciente (fill-opacity sobre currentColor, que no obliga a dibujar aparte
// como opacity o un degradado) y la cabeza, sin fill: hereda el de la columna.
const BANDS = [0.2, 0.4, 0.65, 1]
const STRIPS = []
for (let s = 0; s < 10; s++) {
  const n = Math.floor(between(8, 25))
  const bands = BANDS.map(() => '')
  for (let i = 0; i < n - 1; i++) {
    const b = Math.min(BANDS.length - 1, Math.floor((i / (n - 1)) * BANDS.length))
    bands[b] += glyphPath(Math.floor(rnd() * GLYPHS.length), i * STEP)
  }
  const head = glyphPath(Math.floor(rnd() * GLYPHS.length), (n - 1) * STEP)
  const tail = bands.map((d, b) => (d ? `<path fill="currentColor" fill-opacity="${BANDS[b]}" d="${d}"/>` : '')).join('')
  STRIPS.push({ n, svg: `<g id="s${s}" fill-rule="evenodd">${tail}<path d="${head}"/></g>` })
}
const maxLen = Math.max(...STRIPS.map(s => s.n)) * STEP

// ---------- Las capas ----------
// k: escala; cols: cuántas columnas; dur: segundos que tarda una columna en cruzar.
const LAYERS = [
  { id: 'f', k: 0.9, cols: 38, pitch: 15, opacity: 0.32, dur: [30, 44] },
  { id: 'm', k: 1.35, cols: 40, pitch: 15, opacity: 0.58, dur: [22, 32] },
  { id: 'n', k: 2, cols: 16, pitch: 16, opacity: 0.9, dur: [20, 28] },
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
    svg: `<g class="${L.id}" transform="scale(${L.k})">${cols.join('')}</g>`,
  }
})

// La profundidad de cada capa va ya mezclada en sus colores (en vez de opacity en el
// grupo, que obliga a dibujar la capa entera aparte en cada cuadro).
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const mix = (a, b, t) => `#${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`
// Luminancia relativa (WCAG). La app retiene cuadros cuando zonas grandes del fondo
// cambian de claro a oscuro más de 3 veces por segundo, y cada fila de Clawds que pasa
// es uno de esos cambios. Por eso la cola queda a menos de MAX_SWING de luminancia del
// fondo (no cuenta como parpadeo) y sólo las cabezas, pequeñas y pocas, brillan.
const MAX_SWING = 0.2
const lum = c => hex(c).map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
const quiet = (bg, color) => {
  let t = 1
  while (t > 0 && Math.abs(lum(mix(bg, color, t)) - lum(bg)) > MAX_SWING) t -= 0.01
  return mix(bg, color, t)
}
const vars = c =>
  [`--bg:${c.bg}`, `--o:${mix(c.bg, c.gold, 0.9)}`, ...LAYERS.flatMap(L => [`--t${L.id}:${quiet(c.bg, mix(c.bg, c.trail, L.opacity))}`, `--h${L.id}:${mix(c.bg, c.head, L.opacity)}`])].join(';')
const css = (
  `svg{${vars(DARK)}}` +
  `@media (prefers-color-scheme:light){svg{${vars(LIGHT)}}}` +
  `.bg{fill:var(--bg)}` +
  LAYERS.map(L => `.${L.id} .c{color:var(--t${L.id});fill:var(--h${L.id})}`).join('') +
  `.c.o{fill:var(--o)}` +
  layerSvg.map(l => l.css).join('') +
  `@media (prefers-reduced-motion:reduce){*{animation:none!important}}`
).replace(/\s*([{}:;,])\s*/g, '$1')

const defs =
  `<defs>` +
  STRIPS.map(s => s.svg).join('') +
  `</defs>`

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><style>${css}</style>` +
  defs +
  `<rect class="bg" width="${W}" height="${H}"/>` +
  layerSvg.map(l => l.svg).join('') +
  `</svg>`

if (svg.length > 70000) {
  throw new Error(`La escena mide ${svg.length} caracteres; para que la app la dibuje conviene menos de 70000.`)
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
