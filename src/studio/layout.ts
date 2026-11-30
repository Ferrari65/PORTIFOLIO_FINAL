/**
 * Geometria do ateliê, num quadrado de 1000×1000. O mesmo arquivo posiciona o cenário 3D e os
 * botões que ficam por cima dele.
 *
 * No 3D, 100 unidades do quadrado = 1 unidade de mundo, com o centro na origem e a face da tela
 * no plano z = 0. A câmera olha reto (sem inclinar) e é deslocada com "lente de arquitetura":
 * assim a tela continua um retângulo exato mesmo vista um pouco de cima.
 */
import { palette } from '../styles/palette'

/** Área pintável da tela. Proporção 2000×1300, como o documento do motor de pintura. */
export const TELA = { x: 135, y: 150, w: 730, h: 474.5 }

export const CAMERA = { fov: 22, lift: 3.6 }
export const CAMERA_DISTANCE = 5 / Math.tan((CAMERA.fov * Math.PI) / 360)

export type Vec = [number, number, number]

/** Ponto do mundo → posição no quadrado (0–1000), com a câmera em repouso. */
export function project([x, y, z]: Vec): [number, number] {
  const t = CAMERA_DISTANCE / (CAMERA_DISTANCE - z)
  const px = x * t
  const py = CAMERA.lift + (y - CAMERA.lift) * t
  return [500 + px * 100, 500 - py * 100]
}

export type RackToolId = 'brush' | 'oil' | 'watercolor' | 'pencil' | 'eraser'

/** Prateleira dos instrumentos (topo da tábua) e onde cada um fica em pé. */
export const SHELF = { y: -3.42, z: 0.3 }
export const RACK_TOOLS: { id: RackToolId; x: number; height: number }[] = [
  { id: 'brush', x: -0.86, height: 1.66 },
  { id: 'oil', x: -0.32, height: 1.56 },
  { id: 'watercolor', x: 0.22, height: 1.6 },
  { id: 'pencil', x: 0.76, height: 1.46 },
  { id: 'eraser', x: 1.36, height: 0.66 },
]

/** Paleta apoiada à frente da perna esquerda. */
export const PALETTE_BOARD = { position: [-2.72, -2.94, 1.05] as Vec, tilt: -0.32, roll: 0.14 }

/** Ponto no plano da paleta → mundo (mesma ordem de rotação do Three.js: primeiro z, depois x). */
export function onPalette(x: number, y: number, z = 0.14): Vec {
  const { position, tilt, roll } = PALETTE_BOARD
  const x1 = x * Math.cos(roll) - y * Math.sin(roll)
  const y1 = x * Math.sin(roll) + y * Math.cos(roll)
  const y2 = y1 * Math.cos(tilt) - z * Math.sin(tilt)
  const z2 = y1 * Math.sin(tilt) + z * Math.cos(tilt)
  return [position[0] + x1, position[1] + y2, position[2] + z2]
}

const [action, title, sun, fresh] = palette.paints
const [actionName, titleName, sunName, freshName] = palette.paintNames
export const WHITE = '#fbf7ef'

/** Porções de tinta na paleta: cada uma é também um botão. */
export const WELLS = (
  [
    [actionName, action, -1.02, -0.06],
    [titleName, title, -0.74, 0.5],
    [sunName, sun, -0.2, 0.72],
    [freshName, fresh, 0.4, 0.68],
    ['Branco', WHITE, 0.92, 0.36],
    ['Grafite', palette.ink, -0.8, -0.58],
  ] as [string, string, number, number][]
).map(([name, color, px, py]) => {
  const [x, y] = project(onPalette(px, py, 0.2))
  return { name, color, local: [px, py] as [number, number], x, y }
})

/** Botão de um instrumento da prateleira, em coordenadas do quadrado. */
export function toolBox(tool: (typeof RACK_TOOLS)[number]) {
  const [x, top] = project([tool.x, SHELF.y + tool.height, SHELF.z])
  const [, bottom] = project([tool.x, SHELF.y, SHELF.z + 0.45])
  return { x, top, bottom, width: 52 }
}

/** Posição das camadas de tinta que o scroll anima, no 2D, atrás do cenário. */
export const percent = (v: number) => `${v / 10}%`
