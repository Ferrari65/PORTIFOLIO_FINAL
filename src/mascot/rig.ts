/**
 * Guache, o gato pintor, em 3D com cara de desenho animado dos anos 1930: sombreamento em
 * faixas chapadas (toon) e contorno de nanquim em volta de tudo. Pelo laranja, focinho creme, olhos grandes cor de
 * turquesa, orelhas que mexem, rabo que ondula, avental manchado de tinta, boina violeta e um
 * pincel na pata. Braços, pernas e rabo são tubos macios refeitos a cada quadro.
 *
 * As medidas estão em "pixels do gato" (escala 1); `root` aplica a escala da tela. O eixo y
 * sobe, ao contrário da página; a origem é a pata que segura a corda do traço de progresso.
 */
import {
  BufferAttribute,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  LineCurve3,
  type Material,
  DataTexture,
  Mesh,
  MeshToonMaterial,
  NearestFilter,
  OrthographicCamera,
  RedFormat,
  Scene,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js'
import { createRenderer, lights } from '../studio/light'

export type Mouth = 'happy' | 'open' | 'oh' | 'sleep' | 'worried'

type P = [number, number]
/** O que o Pingo.tsx decide a cada quadro. Pixels do gato, y para baixo, como na página. */
export interface PoseInput {
  angle: number
  sx: number
  sy: number
  yaw: number
  /** `knee` é o ponto de controle do tubo (a curva passa pelo joelho) */
  legs: [{ hip: P; knee: P; foot: P; tilt: number }, { hip: P; knee: P; foot: P; tilt: number }]
  /** inclinação do tronco sobre o quadril, em graus (o corpo de baixo fica parado) */
  lean: number
  /** a cabeça sobre o pescoço: inclinação (graus), aceno e giro (-1 a 1) e deslocamento */
  head: { tilt: number; nod: number; yaw: number; dx: number; dy: number }
  /** respiração, de -1 a 1 */
  breath: number
  /** o rabo inteiro, calculado com mola lá fora */
  tail: { base: P; ctrl: P; end: P }
  /** a outra pata, quando ela sai do lugar (tapa, aceno com as duas) */
  handR?: P
  /** pupilas dilatadas (0 normal, 1 caçando) */
  dilate: number
  earTwitch: [number, number]
  earFlop: number
  /** giro extra em torno de si (pirueta), em radianos */
  spin: number
  /** a pata livre, que segura o pincel */
  hand: P
  /** a outra pata: na corda, solta ao lado do corpo ou no volante */
  grip: 'rope' | 'down' | 'wheel'
  brush: number
  brushColor: string
  mouth: Mouth
  lids: number
  pupils: P
  brows: number
  /** orelhas: 0 relaxadas, 1 em pé de susto, -1 baixas */
  ears: number
  /** tempo, para o rabo ondular */
  time: number
  beret: { visible: boolean; dx: number; dy: number; rot: number }
  hideLegs: boolean
  car: { visible: boolean; bounce: number; rot: number; wheel: number }
  bucket: { visible: boolean; x: number; y: number; scale: number; squash: number; rot: number }
}

// medidas do corpo, a partir da pata na corda
export const CAT = {
  head: [-4, 33] as P,
  torso: [-3, 61] as P,
  shoulderL: [-14, 52] as P,
  shoulderR: [8, 50] as P,
  hipL: [-9, 71] as P,
  hipR: [3, 71] as P,
  tail: [-13, 70] as P,
  /** o quadril (pivô do tronco) e o pescoço (pivô da cabeça) */
  hip: [-3, 70] as P,
  neck: [-3, 47] as P,
  /** a altura dos pés no chão e o comprimento da coxa (igual ao da canela) */
  foot: 88,
  leg: 10,
  /** do alto da pata até a sola, para pôr os pés no chão */
  height: 92,
}
/** giros em torno do meio do corpo; achatamentos a partir dos pés */
const CENTER: P = [-3, 55]

const FUR = '#f08a2c'
const FUR_DARK = '#c9611a'
const CREAM = '#fff4e2'

/** três faixas de luz chapada, como tinta de desenho animado: sombra, meio-tom e luz */
const TONES = (() => {
  const t = new DataTexture(new Uint8Array([105, 185, 255]), 3, 1, RedFormat)
  t.minFilter = t.magFilter = NearestFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
})()
type Extra = { transparent?: boolean; opacity?: number; side?: typeof DoubleSide; outline?: boolean }
/** material de desenho animado; `outline: false` tira o contorno de nanquim (detalhes pequenos) */
const toon = (color: string, extra: Extra = {}) => {
  const { outline = true, ...rest } = extra
  const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined))
  const m = new MeshToonMaterial({ color, gradientMap: TONES, ...defined })
  if (!outline) m.userData.outlineParameters = { visible: false }
  return m
}
const velvet = (color: string, extra: Extra = {}) => toon(color, extra)
const glossy = (color: string, extra: Extra & Record<string, unknown> = {}) =>
  toon(color, { transparent: extra.transparent, opacity: extra.opacity, side: extra.side, outline: extra.outline })

const mesh = (geometry: ConstructorParameters<typeof Mesh>[0], material: Material, parent: Group, at: [number, number, number] = [0, 0, 0]) => {
  const m = new Mesh(geometry, material)
  m.position.set(...at)
  parent.add(m)
  return m
}
const ball = (r = 1, w = 32, h = 24) => new SphereGeometry(r, w, h)
/** de coordenadas da página (y para baixo) para a cena */
const at = (p: P, z = 0): [number, number, number] => [p[0], -p[1], z]

/** Um tubo macio cujo caminho muda a cada quadro (curva quadrática no plano xy). */
function hose(radius: number, material: Material, parent: Group, z = 0, taper = 0.12) {
  const SEG = 16
  const RAD = 12
  const geometry = new TubeGeometry(new LineCurve3(new Vector3(0, 0, 0), new Vector3(0, 1, 0)), SEG, radius, RAD, false)
  mesh(geometry, material, parent)
  const pos = geometry.getAttribute('position') as BufferAttribute
  const nor = geometry.getAttribute('normal') as BufferAttribute
  return (a: P, c: P, b: P, endScale = 1) => {
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG
      const u = 1 - t
      const px = u * u * a[0] + 2 * u * t * c[0] + t * t * b[0]
      const py = -(u * u * a[1] + 2 * u * t * c[1] + t * t * b[1])
      let tx = 2 * u * (c[0] - a[0]) + 2 * t * (b[0] - c[0])
      let ty = -(2 * u * (c[1] - a[1]) + 2 * t * (b[1] - c[1]))
      const len = Math.hypot(tx, ty) || 1
      tx /= len
      ty /= len
      const r = radius * (1 - Math.sin(Math.PI * t) * taper) * lerp(1, endScale, t)
      for (let j = 0; j <= RAD; j++) {
        const v = (j / RAD) * Math.PI * 2
        const nx = Math.cos(v) * ty
        const ny = -Math.cos(v) * tx
        const nz = Math.sin(v)
        const k = i * (RAD + 1) + j
        pos.setXYZ(k, px + nx * r, py + ny * r, z + nz * r)
        nor.setXYZ(k, nx, ny, nz)
      }
    }
    pos.needsUpdate = true
    nor.needsUpdate = true
    geometry.computeBoundingSphere()
  }
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** @param top fração do quadro acima da pata (o gato e o balde ficam quase todos abaixo dela) */
export function createRig(canvas: HTMLCanvasElement, box: number, S: number, top = 0.3) {
  const renderer = createRenderer(canvas)
  renderer.shadowMap.enabled = false
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(box, box, false)
  const scene = new Scene()
  lights(scene, 0)
  const camera = new OrthographicCamera(-box / 2, box / 2, box * top, -box * (1 - top), 1, 2000)
  camera.position.set(0, 0, 800)
  camera.lookAt(0, 0, 0)

  const root = new Group()
  root.scale.setScalar(S)
  scene.add(root)

  // ---------- materiais ----------
  const fur = velvet(FUR)
  const furDark = velvet(FUR_DARK)
  const cream = velvet(CREAM)
  const pink = velvet('#ff9fb0', { outline: false })
  const ink = glossy('#1b1433', { outline: false })
  const eyeWhite = glossy('#ffffff', { roughness: 0.1 })
  const iris = glossy('#19c3b2', { outline: false })
  const glintWhite = glossy('#ffffff', { outline: false })
  const mouthInk = glossy('#3a1420', { outline: false })
  const tongue = glossy('#ff6f86', { outline: false })
  const violet = glossy('#6a48e8', { roughness: 0.4, clearcoat: 0.4 })
  const apron = toon('#fbf6ec')
  const wood = toon('#d39a5b')
  const metal = toon('#c9cedb')
  const bristle = glossy('#e8394f', { roughness: 0.16 })
  const soft = (m: MeshToonMaterial) => {
    m.side = DoubleSide
    return m
  }

  // ---------- o gato ----------
  // root → spin (gira no meio do corpo) → squash (achata a partir dos pés) → char → turn
  const spin = new Group()
  spin.position.set(...at(CENTER))
  root.add(spin)
  const unspin = new Group()
  unspin.position.set(-CENTER[0], CENTER[1], 0)
  spin.add(unspin)
  const squash = new Group()
  squash.position.set(0, -CAT.foot, 0)
  unspin.add(squash)
  const char = new Group()
  char.position.set(0, CAT.foot, 0)
  squash.add(char)
  const turn = new Group()
  char.add(turn)
  // o tronco inclina sobre o quadril; a cabeça, sobre o pescoço
  const hipPivot = new Group()
  hipPivot.position.set(...at(CAT.hip))
  turn.add(hipPivot)
  const upper = new Group()
  upper.position.set(-CAT.hip[0], CAT.hip[1], 0)
  hipPivot.add(upper)
  const neck = new Group()
  neck.position.set(...at(CAT.neck))
  upper.add(neck)

  // rabo (atrás de tudo), com a ponta creme
  const tailG = new Group()
  turn.add(tailG)
  const tailFn = hose(3, soft(velvet(FUR)), tailG, -6, 0)
  const tailTip = mesh(ball(3.4), cream, tailG)

  // pernas e patas
  const legsG = new Group()
  turn.add(legsG)
  const legFns = [hose(3.1, soft(velvet(FUR)), legsG, -1, 0.08), hose(3.1, soft(velvet(FUR)), legsG, 1, 0.08)]
  const feet = [0, 1].map(() => {
    const g = new Group()
    const pad = mesh(ball(1, 20, 14), cream, g, [1.8, -0.6, 0])
    pad.scale.set(5.6, 3.6, 5.2)
    legsG.add(g)
    return g
  })

  // tronco com avental manchado de tinta
  const torso = mesh(ball(1, 32, 24), fur, upper, at(CAT.torso))
  torso.scale.set(12.5, 15.5, 11.5)
  const apronMesh = mesh(ball(1, 32, 24), apron, upper, at([CAT.torso[0], CAT.torso[1] + 1.5], 6.5))
  apronMesh.scale.set(10.2, 12.4, 5.6)
  const splats: [number, number, string, number][] = [
    [-6, 56, '#6a48e8', 2.2],
    [1.5, 60, '#e8394f', 1.7],
    [-4, 66, '#19c3b2', 2],
    [2.5, 67, '#ffc53a', 1.4],
    [-8, 63, '#ffc53a', 1.1],
  ]
  for (const [x, y, color, r] of splats) {
    const s = mesh(ball(1, 16, 10), glossy(color, { outline: false }), upper, at([x, y], 11.6))
    s.scale.set(r, r * 0.9, 0.7)
  }
  // a alça do avental no pescoço
  const strap = mesh(new TorusGeometry(7, 0.9, 6, 24, Math.PI), apron, upper, at([-3, 49], 5))
  strap.rotation.x = -0.3

  // cabeça, presa ao pescoço
  const head = new Group()
  const HEAD_AT: [number, number] = [CAT.head[0] - CAT.neck[0], -(CAT.head[1] - CAT.neck[1])]
  head.position.set(HEAD_AT[0], HEAD_AT[1], 0)
  neck.add(head)
  const skull = mesh(ball(1, 40, 30), fur, head)
  skull.scale.set(19, 16.5, 16)
  // listras de gato malhado na testa
  for (const [x, rz] of [
    [-4.5, 0.25],
    [0, 0],
    [4.5, -0.25],
  ]) {
    const st = mesh(new CapsuleGeometry(1.2, 4.2, 4, 8), furDark, head, [x, 11.5, 10.6])
    st.rotation.set(-0.75, 0, rz)
  }
  // bochechas peludas do lado
  for (const side of [-1, 1]) {
    const tuft = mesh(new ConeGeometry(3.4, 7, 12), fur, head, [side * 18.4, -4, 4])
    tuft.rotation.z = side * -1.9
  }
  // orelhas, com pivô na base para mexer
  const ears = [-1, 1].map((side) => {
    const pivot = new Group()
    pivot.position.set(side * 10.5, 11.5, 0)
    head.add(pivot)
    const outer = mesh(new ConeGeometry(7.4, 13, 24), fur, pivot, [0, 6, 0])
    outer.scale.z = 0.7
    const inner = mesh(new ConeGeometry(4.6, 9, 20), pink, pivot, [0, 5, 2.6])
    inner.scale.z = 0.4
    return { pivot, side }
  })
  // focinho, nariz e queixo
  const muzzle = new Group()
  muzzle.position.set(0, -6, 12.5)
  head.add(muzzle)
  for (const side of [-1, 1]) {
    const m = mesh(ball(1, 24, 16), cream, muzzle, [side * 4.2, 0, 0])
    m.scale.set(5.4, 4.4, 3.6)
  }
  const chin = mesh(ball(1, 20, 14), cream, muzzle, [0, -3.6, -0.6])
  chin.scale.set(3.6, 2.6, 2.6)
  const nose = mesh(ball(1, 20, 14), glossy('#ff7d96', { outline: false }), muzzle, [0, 2.4, 3.4])
  nose.scale.set(2.5, 1.7, 1.5)
  // bigodes
  for (const side of [-1, 1])
    for (const [dy, rz] of [
      [0.6, 0.12],
      [-1.2, -0.05],
      [-3, -0.22],
    ]) {
      const w = mesh(new CylinderGeometry(0.28, 0.12, 13, 5), ink, muzzle, [side * 12, dy, 1.4])
      w.rotation.z = Math.PI / 2 + side * rz
    }
  // olhos
  const lidPivots: Group[] = []
  const pupils: Group[] = []
  const pupilMeshes: Mesh[] = []
  for (const side of [-1, 1]) {
    const eye = new Group()
    eye.position.set(side * 7.2, 1.6, 11.6)
    eye.rotation.y = side * 0.24
    head.add(eye)
    const white = mesh(ball(1, 32, 24), eyeWhite, eye)
    white.scale.set(5.6, 6.6, 4.2)
    const lidPivot = new Group()
    lidPivot.scale.set(5.6, 6.6, 4.2)
    eye.add(lidPivot)
    mesh(new SphereGeometry(1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), fur, lidPivot)
    lidPivots.push(lidPivot)
    const look = new Group()
    eye.add(look)
    const ir = mesh(ball(1, 24, 16), iris, look, [0, -0.4, 3.1])
    ir.scale.set(3.6, 4.4, 1.5)
    const pu = mesh(ball(1, 20, 14), ink, look, [0, -0.4, 4.1])
    pu.scale.set(1.5, 3.4, 0.8)
    pupilMeshes.push(pu)
    const glint = mesh(ball(1, 12, 8), glintWhite, look, [1.3, 1.4, 4.7])
    glint.scale.set(1.1, 1.3, 0.5)
    pupils.push(look)
  }
  const brows = [-1, 1].map((side) => {
    const b = mesh(new CapsuleGeometry(0.9, 4.4, 4, 8), furDark, head, [side * 7.4, 9.6, 12.4])
    b.rotation.z = Math.PI / 2 + side * 0.22
    return b
  })
  for (const side of [-1, 1]) {
    const c = mesh(ball(1, 16, 12), toon('#ff7d96', { transparent: true, opacity: 0.55, outline: false }), head, [side * 12, -5.5, 11])
    c.scale.set(3, 1.9, 1.2)
    c.rotation.y = side * 0.6
  }
  // bocas de gato: o "w" sob o nariz
  const mouths = {} as Record<Mouth, Group>
  const mouthAt = new Group()
  mouthAt.position.set(0, -8.6, 15.4)
  mouthAt.rotation.x = -0.35
  head.add(mouthAt)
  const curve = (r: number, x: number, y: number, flip: boolean, g: Group) => {
    const t = mesh(new TorusGeometry(r, 0.62, 8, 20, Math.PI), mouthInk, g, [x, y, 0])
    t.rotation.z = flip ? 0 : Math.PI
  }
  mouths.happy = new Group()
  curve(2.1, -2.1, 0.6, false, mouths.happy)
  curve(2.1, 2.1, 0.6, false, mouths.happy)
  mouths.sleep = new Group()
  curve(1.4, -1.4, 0.4, false, mouths.sleep)
  curve(1.4, 1.4, 0.4, false, mouths.sleep)
  mouths.worried = new Group()
  curve(2.6, 0, -2.2, true, mouths.worried)
  mouths.open = new Group()
  const hole = mesh(ball(), mouthInk, mouths.open, [0, -1.2, 0])
  hole.scale.set(3.8, 3.4, 1.4)
  const tg = mesh(ball(), tongue, mouths.open, [0, -2.6, 0.7])
  tg.scale.set(2.4, 1.4, 0.9)
  mouths.oh = new Group()
  const o = mesh(ball(), mouthInk, mouths.oh, [0, -1, 0])
  o.scale.set(1.8, 2.4, 1.2)
  Object.values(mouths).forEach((m) => mouthAt.add(m))

  // boina violeta, num pivô para cair do céu e ser tirada no cumprimento
  const beret = new Group()
  beret.position.set(5, 12, 0)
  head.add(beret)
  const beretTilt = new Group()
  beretTilt.rotation.set(0.3, 0, -0.38)
  beret.add(beretTilt)
  const cap = mesh(ball(1, 32, 16), violet, beretTilt, [0, 4, 0])
  cap.scale.set(12.5, 4.6, 11.5)
  const band = mesh(new TorusGeometry(9.6, 1.1, 8, 32), glossy('#4f33c4', { roughness: 0.4 }), beretTilt, [0, 2.2, 0])
  band.rotation.x = Math.PI / 2
  mesh(new CylinderGeometry(0.7, 1.2, 3.6, 10), glossy('#4f33c4'), beretTilt, [0.6, 9.4, 0])

  // braços: a pata livre segura o pincel; a outra, a corda
  const armL = hose(2.8, soft(velvet(FUR)), upper, 5, 0.1)
  const armR = hose(2.8, soft(velvet(FUR)), upper, -4, 0.1)
  const paw = () => {
    const g = new Group()
    const p = mesh(ball(1, 24, 16), cream, g)
    p.scale.set(4.6, 4.4, 4.2)
    for (const x of [-2.2, 0, 2.2]) mesh(ball(0.9, 10, 8), pink, g, [x, 1.8, 3.4])
    return g
  }
  const pawL = paw()
  upper.add(pawL)
  const pawR = paw()
  upper.add(pawR)
  const brushG = new Group()
  pawL.add(brushG)
  mesh(new CylinderGeometry(1.4, 1.9, 24, 14), wood, brushG, [0, 12, -1])
  mesh(new CylinderGeometry(2.5, 2.3, 6, 16), metal, brushG, [0, 26, -1])
  const tip = mesh(ball(1, 20, 14), bristle, brushG, [0, 32.5, -1])
  tip.scale.set(3, 5.8, 3)

  // ---------- o calhambeque ----------
  const car = new Group()
  car.position.set(4, -104, 0)
  root.add(car)
  const carBody = new Group()
  car.add(carBody)
  const rb = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, r)
  const carRed = glossy('#e8394f')
  const carDark = glossy('#b8263b')
  const cream2 = glossy('#fffdf6', { roughness: 0.26 })
  const sun = glossy('#ffc53a')
  mesh(rb(124, 18, 40, 6), carRed, carBody, [2, 26, 0])
  mesh(rb(56, 26, 42, 8), carRed, carBody, [-8, 36, 0])
  mesh(rb(48, 4, 40, 2), carDark, carBody, [-8, 49, 0])
  mesh(rb(40, 20, 34, 6), carRed, carBody, [46, 40, 0])
  mesh(rb(6, 22, 30, 2), cream2, carBody, [66, 38, 0])
  mesh(new CylinderGeometry(4.6, 4.6, 4, 20), sun, carBody, [66, 52, 14]).rotation.z = Math.PI / 2
  mesh(rb(14, 34, 38, 6), carDark, carBody, [-42, 46, 0])
  for (const x of [-38, 40]) {
    const f = mesh(new TorusGeometry(17, 4.4, 10, 28, Math.PI), carDark, carBody, [x, 15, 19])
    f.scale.z = 0.6
  }
  mesh(rb(118, 3, 1.2, 1), cream2, carBody, [2, 30, 20.6])
  const steer = mesh(new TorusGeometry(6.4, 1.2, 8, 24), ink, carBody, [24, 56, 12])
  steer.rotation.set(0.2, -1.1, 0)
  mesh(new CylinderGeometry(0.9, 0.9, 14, 8), ink, carBody, [28, 49, 10]).rotation.z = -0.6
  const wheels: Group[] = []
  for (const x of [-38, 40])
    for (const z of [20, -20]) {
      const w = new Group()
      w.position.set(x, 15, z)
      car.add(w)
      mesh(new TorusGeometry(11.2, 3.9, 12, 32), ink, w)
      const rim = mesh(new CylinderGeometry(8.4, 8.4, 2.4, 24), cream2, w)
      rim.rotation.x = Math.PI / 2
      for (let i = 0; i < 4; i++) mesh(rb(1.8, 15, 1.4, 0.5), ink, w, [0, 0, 1.4]).rotation.z = (i * Math.PI) / 4
      mesh(ball(3.4), sun, w, [0, 0, 1.6])
      wheels.push(w)
    }

  // ---------- o balde de tinta de onde ele salta ----------
  const bucket = new Group()
  root.add(bucket)
  const bucketBody = new Group()
  bucket.add(bucketBody)
  bucketBody.rotation.x = 0.32
  const tin = toon('#dfe3ec', { side: DoubleSide })
  const wall = new LatheGeometry(
    [
      [19, 0],
      [20, 2],
      [23.5, 46],
      [24, 48],
    ].map(([r, y]) => new Vector2(r, y)),
    48,
  )
  mesh(wall, tin, bucketBody)
  mesh(new CylinderGeometry(19, 19, 1, 40), tin, bucketBody, [0, 0.5, 0])
  mesh(new TorusGeometry(24, 1.4, 10, 48), metal, bucketBody, [0, 48, 0]).rotation.x = Math.PI / 2
  mesh(new TorusGeometry(21, 1.1, 10, 48), metal, bucketBody, [0, 10, 0]).rotation.x = Math.PI / 2
  // a tinta violeta lá dentro, de onde o gato sai
  mesh(new CylinderGeometry(23, 23, 1, 40), glossy('#6a48e8', { roughness: 0.12 }), bucketBody, [0, 42, 0])
  // escorridos de tinta pela borda
  for (const [a, len] of [
    [0.3, 16],
    [-0.5, 10],
    [1.1, 22],
    [-1.2, 13],
  ]) {
    const d = mesh(new CapsuleGeometry(2.2, len, 6, 12), glossy('#6a48e8', { roughness: 0.12 }), bucketBody, [Math.sin(a) * 23.8, 48 - len / 2, Math.cos(a) * 23.8])
    d.rotation.y = a
  }
  // a alça
  const handle = mesh(new TorusGeometry(24, 1, 8, 32, Math.PI), metal, bucketBody, [0, 46, 0])
  handle.rotation.set(0, 0, 0.1)
  // compila os shaders já, com tudo à vista, para a primeira cena não engasgar
  renderer.compile(scene, camera)
  // o contorno de nanquim: cada malha é redesenhada por trás, inchada, em tinta escura
  const outline = new OutlineEffect(renderer, { defaultThickness: 0.0065, defaultColor: [0.118, 0.106, 0.227], defaultAlpha: 1 })
  outline.render(scene, camera)
  bucket.visible = false

  const D = Math.PI / 180
  return {
    pose(p: PoseInput) {
      spin.rotation.z = -p.angle * D
      squash.scale.set(p.sx, p.sy, p.sx)
      turn.rotation.y = p.yaw * 0.5 + p.spin
      turn.rotation.x = 0.06
      hipPivot.rotation.z = -p.lean * D
      neck.rotation.z = -p.head.tilt * D
      neck.position.set(CAT.neck[0] + p.head.dx, -CAT.neck[1] - p.head.dy, 0)
      head.rotation.y = p.head.yaw * 0.45
      head.rotation.x = p.head.nod * 0.35
      torso.scale.set(12.5 * (1 + p.breath * 0.012), 15.5 * (1 + p.breath * 0.03), 11.5 * (1 + p.breath * 0.02))
      pupilMeshes.forEach((m) => m.scale.set(1.5 + p.dilate * 1.5, 3.4 + p.dilate * 0.5, 0.8))

      // pernas
      legsG.visible = !p.hideLegs
      p.legs.forEach((l, i) => {
        legFns[i](l.hip, l.knee, l.foot)
        feet[i].position.set(...at(l.foot, i ? 1 : -1))
        feet[i].rotation.z = (-l.tilt * Math.PI) / 180
        feet[i].scale.x = i ? -1 : 1
        feet[i].visible = !p.hideLegs
      })

      // rabo
      tailFn(p.tail.base, p.tail.ctrl, p.tail.end, 0.9)
      tailTip.position.set(...at(p.tail.end, -6))
      tailG.visible = !p.hideLegs

      // pata livre com o pincel
      const sl = CAT.shoulderL
      armL(sl, [(sl[0] + p.hand[0]) / 2 - 4, (sl[1] + p.hand[1]) / 2 + 3], p.hand)
      pawL.position.set(...at(p.hand, 6))
      brushG.rotation.z = (-p.brush * Math.PI) / 180
      bristle.color.set(p.brushColor)

      // a outra pata
      const sr = CAT.shoulderR
      const target: P = p.handR ?? (p.grip === 'rope' ? [1, 3] : p.grip === 'wheel' ? [21, 54] : [15, 68])
      const bend: P = p.grip === 'rope' ? [16, 28] : [(sr[0] + target[0]) / 2 + 5, (sr[1] + target[1]) / 2 + 2]
      armR(sr, bend, target)
      pawR.position.set(...at(target, p.grip === 'rope' ? -2 : 4))

      // rosto
      lidPivots.forEach((l) => (l.rotation.x = -0.85 + p.lids * 2.45))
      pupils.forEach((g) => g.position.set(p.pupils[0] * 0.9, -p.pupils[1] * 0.8, 0))
      brows.forEach((b) => (b.position.y = 9.6 + p.brows))
      ;(Object.keys(mouths) as Mouth[]).forEach((k) => (mouths[k].visible = k === p.mouth))
      ears.forEach(({ pivot, side }, i) => {
        pivot.rotation.z = side * (-0.32 - p.ears * 0.22 - p.earTwitch[i] * 0.35) + p.earFlop * side
        pivot.rotation.x = -p.earTwitch[i] * 0.4
        pivot.scale.y = 1 + Math.max(0, p.ears) * 0.12
      })

      beret.visible = p.beret.visible
      beret.position.set(5 + p.beret.dx, 12 - p.beret.dy, 0)
      beret.rotation.z = (-p.beret.rot * Math.PI) / 180

      car.visible = p.car.visible
      carBody.position.y = p.car.bounce
      carBody.rotation.z = (-p.car.rot * Math.PI) / 180
      wheels.forEach((wh) => (wh.rotation.z = -p.car.wheel))

      bucket.visible = p.bucket.visible
      if (p.bucket.visible) {
        bucket.position.set(p.bucket.x, -p.bucket.y, 0)
        bucket.scale.set(p.bucket.scale * (1 + p.bucket.squash * 0.18), p.bucket.scale * (1 - p.bucket.squash * 0.18), p.bucket.scale * (1 + p.bucket.squash * 0.18))
        bucket.rotation.z = (-p.bucket.rot * Math.PI) / 180
      }
    },
    render() {
      outline.render(scene, camera)
    },
    dispose() {
      renderer.dispose()
      scene.traverse((obj) => {
        if (obj instanceof Mesh) {
          obj.geometry.dispose()
          ;(Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m: Material) => m.dispose())
        }
      })
    },
  }
}

export type Rig = ReturnType<typeof createRig>
