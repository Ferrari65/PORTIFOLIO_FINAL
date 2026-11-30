/**
 * Paletas do site. A escolhida vira variáveis CSS e é usada por tudo o que é desenhado
 * por código: tintas, pinturas dos projetos, cavalete 3D e o balde de tinta.
 * `?cores=1…4` troca ao vivo para comparar; para fixar outra, mude DEFAULT_PALETTE.
 */
export interface Palette {
  name: string
  paper: string
  /** cartões, passe-partout e etiquetas */
  card: string
  ink: string
  /** texto secundário */
  soft: string
  /** botões, links e foco: contraste AA em texto pequeno */
  action: string
  /** títulos grandes (contraste AA para texto grande) */
  title: string
  /** títulos de trajetória e competências */
  sunInk: string
  freshInk: string
  /** tintas vivas: [ação, título, sol, frescor] */
  paints: [string, string, string, string]
  paintNames: [string, string, string, string]
  wood: string
}

export const palettes: Record<string, Palette> = {
  '1': {
    name: 'Doce vibrante',
    // papel envelhecido de desenho dos anos 1930: creme puxado para o sépia
    paper: '#f9eedb',
    card: '#fffaee',
    ink: '#1e1b3a',
    soft: '#55506e',
    action: '#6a45f0',
    title: '#e8394f',
    sunInk: '#8a5c00',
    freshInk: '#0b7266',
    paints: ['#7c5cff', '#ff5d6c', '#ffc53a', '#19c3b2'],
    paintNames: ['Violeta', 'Coral', 'Amarelo', 'Turquesa'],
    wood: '#e3a35c',
  },
  '2': {
    name: 'Pastel',
    paper: '#fdf9ff',
    card: '#ffffff',
    ink: '#2c2745',
    soft: '#5c5675',
    action: '#5d47b8',
    title: '#c0457a',
    sunInk: '#9a5a2c',
    freshInk: '#1f7a5f',
    paints: ['#a996f0', '#f59bb6', '#ffb38a', '#7fd8b6'],
    paintNames: ['Lavanda', 'Rosa', 'Pêssego', 'Menta'],
    wood: '#e6b381',
  },
  '3': {
    name: 'Rosa e vinho',
    paper: '#fff5f6',
    card: '#fffbfc',
    ink: '#35192a',
    soft: '#6b4a5c',
    action: '#7a2f66',
    title: '#c92f62',
    sunInk: '#8d5a0f',
    freshInk: '#6e2a5c',
    paints: ['#8a3573', '#e24a78', '#e9ae45', '#ff8c74'],
    paintNames: ['Ameixa', 'Rosa', 'Dourado', 'Coral'],
    wood: '#d99a66',
  },
  '4': {
    name: 'Oceano elétrico',
    paper: '#f4f6ff',
    card: '#fdfdff',
    ink: '#12163a',
    soft: '#4a4f73',
    action: '#2b4ae0',
    title: '#7a2fdc',
    sunInk: '#b0236b',
    freshInk: '#0a6f86',
    paints: ['#3156f5', '#8b3df0', '#ec3e8f', '#13b8d6'],
    paintNames: ['Azul', 'Violeta', 'Magenta', 'Ciano'],
    wood: '#dca46a',
  },
}

const DEFAULT_PALETTE = '1'

const asked = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('cores')
export const paletteId = asked && palettes[asked] ? asked : DEFAULT_PALETTE
export const palette = palettes[paletteId]

export function applyPalette() {
  const p = palette
  const vars: Record<string, string> = {
    '--paper': p.paper,
    '--card': p.card,
    '--graphite': p.ink,
    '--soft': p.soft,
    '--action': p.action,
    '--title': p.title,
    '--sun-ink': p.sunInk,
    '--fresh-ink': p.freshInk,
    '--paint-1': p.paints[0],
    '--paint-2': p.paints[1],
    '--sun': p.paints[2],
    '--fresh': p.paints[3],
    '--wood': p.wood,
  }
  for (const [name, value] of Object.entries(vars)) document.documentElement.style.setProperty(name, value)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.paper)
}

/** As quatro tintas vivas da paleta escolhida, pelo papel de cada uma. */
export const paints = { action: palette.paints[0], title: palette.paints[1], sun: palette.paints[2], fresh: palette.paints[3] }
