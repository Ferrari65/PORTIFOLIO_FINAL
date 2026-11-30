/** Peças comuns das maquetes: formas gordinhas, materiais de brinquedo e a base redonda. */
import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { shade } from '../../lib/color'
import { contactShadow, lights } from '../light'
import { createMaterials, type Materials } from '../materials'

export type V = [number, number, number]

export interface Model {
  scene: Scene
  camera: PerspectiveCamera
  /** o que gira com o ponteiro */
  root: Group
  /** um quadro da animação: segundos desde o começo e o passo */
  tick?: (t: number, dt: number) => void
  /** avisos da página (progresso da leitura, música tocando, destaque) */
  signal?: (name: string, value: number) => void
}

let shared: Materials | null = null
export const materials = () => (shared ??= createMaterials())

const glossy = new Map<string, MeshPhysicalMaterial>()
const mattes = new Map<string, MeshStandardMaterial>()

export function gloss(color: string) {
  let m = glossy.get(color)
  if (!m) glossy.set(color, (m = new MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15 })))
  return m
}
export function matte(color: string) {
  let m = mattes.get(color)
  if (!m) mattes.set(color, (m = new MeshStandardMaterial({ color, roughness: 0.72 })))
  return m
}
export const glass = (color: string, opacity: number) =>
  new MeshPhysicalMaterial({ color, roughness: 0.08, transparent: true, opacity, clearcoat: 1, depthWrite: false })

export function mesh(geometry: BufferGeometry, material: Material, at: V = [0, 0, 0], parent?: { add: (m: Mesh) => unknown }) {
  const m = new Mesh(geometry, material)
  m.position.set(...at)
  m.castShadow = m.receiveShadow = true
  parent?.add(m)
  return m
}

export const roundedGeo = (w: number, h: number, d: number, r: number) =>
  new RoundedBoxGeometry(w, h, d, 4, Math.max(0.005, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002)))
export const boxGeo = (w: number, h: number, d: number) => new BoxGeometry(w, h, d)
export const cylGeo = (top: number, bottom: number, h: number, segments = 32) => new CylinderGeometry(top, bottom, h, segments)
export const ballGeo = (r: number, w = 28, h = 20) => new SphereGeometry(r, w, h)
export const ringGeo = (r: number, tube: number) => new TorusGeometry(r, tube, 12, 48)
export const latheGeo = (profile: [number, number][], segments = 36) =>
  new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    segments,
  )

/** Base redonda do cenário, com o topo em y = 0. */
export function base(root: Group, color: string, radius = 2.45) {
  mesh(
    latheGeo(
      [
        [0, -0.55],
        [radius - 0.18, -0.55],
        [radius - 0.04, -0.47],
        [radius, -0.3],
        [radius, -0.14],
        [radius - 0.05, -0.04],
        [radius - 0.14, 0],
        [0, 0],
      ],
      64,
    ),
    gloss(color),
    [0, 0, 0],
    root,
  )
  mesh(cylGeo(radius * 0.99, radius * 0.99, 0.05, 64), matte(shade(color, -0.22)), [0, -0.5, 0], root)
}

/** Sombra macia sob a maquete inteira. */
export function floorShadow(scene: Scene, y: number, w: number, d: number, opacity = 0.28) {
  const shade_ = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false, opacity }))
  shade_.rotation.x = -Math.PI / 2
  shade_.position.y = y
  scene.add(shade_)
}

/** Cena, câmera olhando um pouco de cima e o grupo que gira. */
export function stageSet(options: { eye?: V; target?: V; fov?: number; reach?: number } = {}) {
  const { eye = [0, 5.2, 12], target = [0, 0.75, 0], fov = 26, reach = 5 } = options
  const scene = new Scene()
  lights(scene, 1024, reach)
  const camera = new PerspectiveCamera(fov, 1, 1, 60)
  camera.position.set(...eye)
  camera.lookAt(...target)
  const root = new Group()
  scene.add(root)
  return { scene, camera, root }
}

/** Textura com texto, para lombadas, medalha e etiquetas. */
export function textTexture(text: string, options: { w: number; h: number; size: number; color: string; background?: string; weight?: number; font?: string }) {
  const { w, h, size, color, background, weight = 700 } = options
  const font = options.font ?? (getComputedStyle(document.documentElement).getPropertyValue('--font-display') || 'sans-serif')
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  if (background) {
    g.fillStyle = background
    g.fillRect(0, 0, w, h)
  }
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  let px = size
  do g.font = `${weight} ${px}px ${font}`
  while (g.measureText(text).width > w * 0.9 && --px > 8)
  g.fillText(text, w / 2, h / 2 + px * 0.05)
  const texture = new CanvasTexture(c)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
