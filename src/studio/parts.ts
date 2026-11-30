/** As peças do ateliê: formas arredondadas e gorduchas, como brinquedos. */
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  type Material,
  Path,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mulberry32 } from '../lib/rng'
import { palette, paints } from '../styles/palette'
import { onPalette, PALETTE_BOARD, RACK_TOOLS, SHELF, TELA, WELLS, type RackToolId, type Vec } from './layout'
import type { Materials } from './materials'

/** Altura do chão, onde tudo se apoia. */
export const FLOOR = -4.62

function mesh(geometry: BufferGeometry, material: Material, position?: Vec, shadow = true) {
  const m = new Mesh(geometry, material)
  if (position) m.position.set(...position)
  m.castShadow = shadow
  m.receiveShadow = shadow
  return m
}

const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))

/** Sólido de revolução a partir de pares [raio, altura], de baixo para cima. */
const lathe = (profile: [number, number][], segments = 28) =>
  new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    segments,
  )

/** Uma peça de madeira roliça entre dois pontos, com as pontas arredondadas. */
function post(from: Vec, to: Vec, r0: number, r1: number, material: Material) {
  const a = new Vector3(...from)
  const b = new Vector3(...to)
  const length = a.distanceTo(b)
  const profile: [number, number][] = [[0, -length / 2]]
  for (let i = 1; i <= 6; i++) {
    const t = (i / 6) * (Math.PI / 2)
    profile.push([Math.sin(t) * r0, -length / 2 + r0 - Math.cos(t) * r0])
  }
  for (let i = 0; i <= 6; i++) {
    const t = (i / 6) * (Math.PI / 2)
    profile.push([Math.cos(t) * r1, length / 2 - r1 + Math.sin(t) * r1])
  }
  const m = mesh(lathe(profile, 24), material)
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.sub(a).normalize())
  return m
}

const knob = (m: Materials, at: Vec, r = 0.13) => {
  const k = mesh(new SphereGeometry(r, 24, 16), m.brass, at)
  k.scale.z = 0.7
  return k
}

const toWorld = (x: number, y: number): [number, number] => [(x - 500) / 100, (500 - y) / 100]

export function easel(m: Materials) {
  const g = new Group()
  const [cx, cy] = toWorld(TELA.x + TELA.w / 2, TELA.y + TELA.h / 2)
  const w = TELA.w / 100
  const h = TELA.h / 100
  const top = cy + h / 2
  const bottom = cy - h / 2

  // pernas em A e a perna de trás
  g.add(post([-3.22, FLOOR, 0.02], [-0.42, 4.55, -0.62], 0.25, 0.19, m.wood))
  g.add(post([3.22, FLOOR, 0.02], [0.42, 4.55, -0.62], 0.25, 0.19, m.wood))
  g.add(post([0.9, FLOOR, -3.2], [0, 3.7, -0.95], 0.2, 0.15, m.woodBack))
  g.add(post([0, top - 0.6, -0.62], [0, 4.88, -0.62], 0.24, 0.24, m.wood))
  g.add(knob(m, [0, 4.62, -0.34], 0.14))

  // a tela: um bloco de cantos macios, um pouco maior que a área de pintura, que fica sobre a face
  g.add(mesh(box(w + 0.3, h + 0.2, 0.56, 0.16), m.canvas, [cx, cy + 0.02, -0.3]))

  // garra de cima
  g.add(mesh(box(1.7, 0.42, 0.62, 0.16), m.woodAcross, [0, top + 0.1, -0.12]))
  g.add(knob(m, [0, top + 0.12, 0.24], 0.15))

  // calha onde a tela se apoia e a travessa de baixo
  g.add(mesh(box(8.3, 0.34, 1, 0.14), m.woodAcross, [0, bottom - 0.19, 0.02]))
  g.add(mesh(box(8.3, 0.2, 0.18, 0.08), m.woodLight, [0, bottom - 0.02, 0.45]))
  g.add(mesh(box(6.3, 0.3, 0.34, 0.12), m.woodAcross, [0, bottom - 0.82, -0.22]))
  g.add(knob(m, [0, bottom - 0.22, 0.56], 0.11))
  for (const x of [-2.28, 2.28]) g.add(knob(m, [x, bottom - 0.82, -0.02], 0.1))

  // prateleira dos instrumentos, presa às pernas
  g.add(mesh(box(5.3, 0.3, 1, 0.13), m.woodAcross, [0.12, SHELF.y - 0.15, SHELF.z]))
  for (const x of [-2.32, 2.55]) g.add(knob(m, [x, SHELF.y - 0.15, SHELF.z + 0.54], 0.09))
  for (const tool of RACK_TOOLS) {
    if (tool.id === 'eraser') continue
    const hole = mesh(new CylinderGeometry(0.15, 0.15, 0.03, 24), m.dark, [tool.x, SHELF.y + 0.004, SHELF.z], false)
    g.add(hole)
  }
  return g
}

/** Corpo de um pincel: cabo, virola e cerdas com a ponta molhada de tinta. */
function brushBody(m: Materials, handle: string, bristle: 'round' | 'flat' | 'mop') {
  const g = new Group()
  const tip = new Group()
  g.add(
    mesh(
      lathe([[0, 0], [0.07, 0.015], [0.092, 0.1], [0.122, 0.52], [0.1, 0.82], [0.078, 1]]),
      m.gloss(handle),
    ),
  )
  if (bristle === 'flat') {
    g.add(mesh(box(0.3, 0.26, 0.13, 0.05), m.metal, [0, 1.12, 0]))
    g.add(mesh(box(0.34, 0.3, 0.12, 0.05), m.hair, [0, 1.36, 0]))
    tip.add(mesh(box(0.35, 0.17, 0.135, 0.065), m.paint(palette.paints[0]), [0, 1.47, 0]))
  } else {
    g.add(mesh(new CylinderGeometry(0.098, 0.084, 0.26, 24), m.metal, [0, 1.12, 0]))
    if (bristle === 'round') {
      g.add(mesh(lathe([[0.086, 0], [0.135, 0.11], [0.12, 0.2]]), m.hair, [0, 1.25, 0]))
      tip.add(mesh(lathe([[0.124, 0.19], [0.1, 0.27], [0.052, 0.35], [0.012, 0.41], [0, 0.415]]), m.paint(palette.paints[0]), [0, 1.25, 0]))
    } else {
      g.add(mesh(lathe([[0.09, 0], [0.19, 0.1], [0.215, 0.2]]), m.hair, [0, 1.25, 0]))
      tip.add(mesh(lathe([[0.218, 0.19], [0.19, 0.28], [0.11, 0.34], [0, 0.36]]), m.paint(palette.paints[0]), [0, 1.25, 0]))
    }
  }
  g.add(tip)
  g.userData.tip = tip
  return g
}

/** Um instrumento em pé, com a base na origem. `userData.tip` recebe a cor escolhida. */
export function tool(m: Materials, id: RackToolId): Group {
  if (id === 'brush') return brushBody(m, paints.action, 'round')
  if (id === 'oil') return brushBody(m, paints.title, 'flat')
  if (id === 'watercolor') return brushBody(m, palette.ink, 'mop')
  const g = new Group()
  const tip = new Group()
  if (id === 'pencil') {
    const body = mesh(new CylinderGeometry(0.115, 0.115, 1.12, 6), m.gloss(paints.sun), [0, 0.56, 0])
    g.add(body)
    g.add(mesh(new CylinderGeometry(0.036, 0.115, 0.25, 6), m.hair, [0, 1.245, 0]))
    tip.add(mesh(new CylinderGeometry(0, 0.036, 0.09, 6), m.paint(palette.paints[0]), [0, 1.415, 0]))
    g.add(tip)
  } else {
    g.add(mesh(box(0.46, 0.66, 0.3, 0.12), m.gloss(paints.title), [0, 0.33, 0]))
    g.add(mesh(box(0.485, 0.34, 0.325, 0.04), m.white, [0, 0.26, 0]))
    g.add(mesh(box(0.49, 0.07, 0.33, 0.02), m.gloss(paints.fresh), [0, 0.28, 0]))
  }
  g.userData.tip = tip
  return g
}

/** Porção de tinta: uma gota achatada e irregular, bem brilhante. */
function blob(material: Material, rx: number, ry: number, rz: number, seed: number) {
  const geometry = new SphereGeometry(1, 40, 28)
  const rng = mulberry32(seed)
  const p1 = rng() * 6.28
  const p2 = rng() * 6.28
  const pos = geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const a = Math.atan2(y, x)
    const wobble = 1 + (1 - Math.abs(z)) * (0.13 * Math.sin(a * 3 + p1) + 0.08 * Math.sin(a * 5 + p2))
    pos.setXYZ(i, x * wobble * rx, y * wobble * ry, Math.max(-0.35, z) * rz)
  }
  geometry.computeVertexNormals()
  return mesh(geometry, material)
}

export function paletteBoard(m: Materials) {
  const g = new Group()
  const s = new Shape()
  s.moveTo(-1.45, -0.12)
  s.bezierCurveTo(-1.55, 0.72, -0.82, 1.16, 0.12, 1.12)
  s.bezierCurveTo(1.12, 1.08, 1.6, 0.56, 1.48, 0.05)
  s.bezierCurveTo(1.38, -0.4, 0.94, -0.28, 0.78, -0.62)
  s.bezierCurveTo(0.6, -1.06, 0.12, -1.16, -0.46, -1.04)
  s.bezierCurveTo(-1.1, -0.9, -1.4, -0.6, -1.45, -0.12)
  const hole = new Path()
  hole.absellipse(0.42, -0.5, 0.2, 0.24, 0, Math.PI * 2, true, -0.4)
  s.holes.push(hole)
  const board = new ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 5, curveSegments: 40 })
  board.translate(0, 0, -0.05)
  g.add(mesh(board, m.woodLight))

  const wells = WELLS.map((well, i) => {
    const w = blob(m.paint(well.color), 0.25, 0.23, 0.16, 11 + i * 3)
    w.position.set(well.local[0], well.local[1], 0.15)
    g.add(w)
    return w
  })
  // a mistura no meio da paleta
  const mix = blob(m.paint(palette.paints[0]), 0.46, 0.14, 0.05, 40)
  mix.position.set(-0.12, 0.02, 0.125)
  mix.rotation.z = 0.22
  g.add(mix)
  const mix2 = blob(m.paint(palette.paints[3]), 0.2, 0.1, 0.055, 41)
  mix2.position.set(0.3, 0.12, 0.13)
  g.add(mix2)

  g.position.set(...PALETTE_BOARD.position)
  g.rotation.set(PALETTE_BOARD.tilt, 0, PALETTE_BOARD.roll)
  return { group: g, wells }
}

/** Apoio macio atrás da paleta, para ela não parecer flutuar. */
export function paletteStand(m: Materials) {
  const [x, y, z] = onPalette(0.1, -0.95, -0.22)
  return post([x - 0.2, FLOOR + 0.04, z - 0.5], [x, y + 0.5, z - 0.12], 0.12, 0.1, m.woodBack)
}

export function jar(m: Materials) {
  const g = new Group()
  g.add(
    mesh(
      lathe([[0, 0], [0.5, 0], [0.64, 0.09], [0.7, 0.55], [0.62, 1.15], [0.62, 1.28], [0.68, 1.38], [0.62, 1.43], [0.54, 1.36], [0.54, 0.25], [0, 0.22]], 40),
      m.white,
    ),
  )
  const ring = (y: number, r: number, thick: number, color: string) => {
    const t = mesh(new TorusGeometry(r, thick, 12, 48), m.gloss(color), [0, y, 0])
    t.rotation.x = Math.PI / 2
    g.add(t)
  }
  ring(0.68, 0.695, 0.06, paints.action)
  ring(0.46, 0.685, 0.035, paints.sun)

  const sticks: [number, number, number, string, string, 'round' | 'flat' | 'mop'][] = [
    // inclinação em z, em x, escala, cabo, tinta, cerdas
    [0.34, 0.05, 1.28, paints.title, paints.sun, 'flat'],
    [0.08, -0.14, 1.52, paints.action, paints.title, 'round'],
    [-0.14, 0.02, 1.4, paints.fresh, paints.action, 'mop'],
    [-0.36, -0.08, 1.22, paints.sun, paints.fresh, 'round'],
    [0.2, 0.18, 1.1, palette.ink, paints.fresh, 'flat'],
  ]
  for (const [rz, rx, scale, handle, color, kind] of sticks) {
    const b = brushBody(m, handle, kind)
    ;(b.userData.tip as Group).traverse((o) => o instanceof Mesh && (o.material = m.paint(color)))
    b.scale.setScalar(scale)
    b.position.set(-rz * 0.9, 0.3, rx)
    b.rotation.set(rx, 0, rz)
    g.add(b)
  }
  g.position.set(3.72, FLOOR + 0.02, 0.75)
  g.scale.setScalar(0.9)
  return g
}

/** Um tubo deitado, com a ponta amassada, tampa e a tinta que escapa dele. */
export function tube(m: Materials, color: string, seed: number) {
  const g = new Group()
  const body = new CylinderGeometry(0.27, 0.27, 1.3, 36, 24)
  body.rotateZ(-Math.PI / 2) // deitado ao longo de x, com a tampa em +x
  const pos = body.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, (0.1 - pos.getX(i)) / 0.75))
    const flat = t * t * (3 - 2 * t)
    pos.setY(i, pos.getY(i) * (1 - 0.86 * flat))
    pos.setZ(i, pos.getZ(i) * (1 + 0.22 * flat))
  }
  body.computeVertexNormals()
  g.add(mesh(body, m.metal))
  g.add(mesh(box(0.14, 0.09, 0.69, 0.04), m.metal, [-0.69, 0, 0]))
  const label = new CylinderGeometry(0.276, 0.276, 0.5, 36, 1, true)
  label.rotateZ(-Math.PI / 2)
  g.add(mesh(label, m.paint(color), [0.28, 0, 0]))
  const neck = new CylinderGeometry(0.11, 0.2, 0.14, 24)
  neck.rotateZ(-Math.PI / 2)
  g.add(mesh(neck, m.metal, [0.72, 0, 0]))
  const cap = new CylinderGeometry(0.135, 0.135, 0.2, 10)
  cap.rotateZ(-Math.PI / 2)

  const rng = mulberry32(seed)
  const floor = -0.2
  const curve = new CatmullRomCurve3([
    new Vector3(0.8, 0, 0),
    new Vector3(1.04, -0.1, 0.02),
    new Vector3(1.28, floor, 0.06 + rng() * 0.18),
    new Vector3(1.55, floor, -0.12 - rng() * 0.1),
    new Vector3(1.86, floor, 0.1 + rng() * 0.2),
  ])
  const paint = new TubeGeometry(curve, 48, 0.1, 14)
  const line = mesh(paint, m.paint(color))
  const puddle = blob(m.paint(color), 0.24, 0.22, 0.12, seed + 3)
  puddle.rotation.x = -Math.PI / 2
  puddle.position.copy(curve.getPoint(1))
  const closed = mesh(cap, m.gloss(color), [0.86, 0, 0])
  g.add(line, puddle, closed)

  const total = paint.index!.count
  const ring = 14 * 6
  /** 0 = tubo fechado; 1 = tinta toda para fora */
  const squeeze = (k: number) => {
    line.visible = puddle.visible = k > 0.01
    closed.visible = k <= 0.01
    paint.setDrawRange(0, Math.floor((k * total) / ring) * ring)
    puddle.position.copy(curve.getPointAt(Math.min(1, Math.max(0.001, k))))
    puddle.scale.setScalar(0.35 + 0.65 * k)
  }
  squeeze(0)
  return { group: g, squeeze }
}

