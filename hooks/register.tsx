import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENE } from './scene'

// Variante "Matrix" del tema Clawds: lluvia de Clawds diminutos cayendo en columnas,
// con el naranja de Clawd. Oscuro: brasas naranjas sobre negro cálido. Claro: Clawds
// naranjas sobre papel crema. Da las dos mitades para que se vea bien en el modo que tenga la app.
const { theme, problems } = makeColors({
  label: 'Clawds Matrix',
  roles: { accent: '#D97757', danger: '#C0353F', success: '#4E7D3A', warning: '#B07A12', pro: '#7A5BA6' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#EFE8DC',
        'surface-1': '#F5F0E7',
        'surface-2': '#FBF8F2',
        'text-primary': '#211C17',
        'text-secondary': '#4B433A',
        'text-muted': '#6A6054',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0B0705',
        'surface-1': '#130D0A',
        'surface-2': '#19120E',
        'surface-3': '#1E1611',
        'text-primary': '#F7E9DF',
        'text-secondary': '#D9C0AF',
        'text-muted': '#B0947F',
      },
    },
  },
})

const SCENE_NAME = 'clawds-matrix'

// Sin tint: el vidrio toma el color de panel del modo que se esté mostrando.
const BASE: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: SCENE_NAME, glass: { blur: 12, opacity: 0.66 } },
}

// Títulos y filas de herramientas en monoespaciada, como terminal. El texto normal no se toca.
// `as`: las versiones que no conocen `style` lo rechazan al correr y se usa BASE.
const LOOK = {
  ...BASE,
  style: {
    Heading: { fontFamily: ['mono'] },
    ToolUse: { fontFamily: ['mono'] },
  },
} as ThemeSetArgs

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    try {
      let set
      try {
        set = await $.theme.set(LOOK)
      } catch {
        // Una versión que no acepta `style` rechaza todo: se pone sin él.
        set = await $.theme.set(BASE)
      }

      if (!set.isDrawn) {
        $.ui.status(set.reason)
      }
    } catch (error) {
      $.ui.toast(`Tema Clawds Matrix: ${String(error)}`)
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== SCENE_NAME) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)

    return <Svg source={SCENE} alt="Lluvia de Clawds naranjas diminutos cayendo en columnas, como código en una pantalla" isInteractive />
  })
}
