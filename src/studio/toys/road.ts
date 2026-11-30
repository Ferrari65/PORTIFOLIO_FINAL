/**
 * A estrada da Trajetória: a pincelada amarela em três dimensões. Um carrinho a percorre
 * conforme a rolagem, a câmera vai junto e cada marco tem a sua ilha.
 * Sinais: `at` (marco atual, contínuo, de 0 a 4) e `overview` (a estrada inteira, parada).
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
} from 'three'
import { shade } from '../../lib/color'
import { paints, palette } from '../../styles/palette'
import { ballGeo, base, cylGeo, gloss, latheGeo, matte, mesh, type Model, ringGeo, roundedGeo, stageSet, textTexture, type V } from './kit'

const WHITE = '#fdfbff'
const GREEN = '#3fae5e'
const SILVER = '#dfe3ee'
const TAU = Math.PI * 2
const { action: violet, title: coral, sun, fresh: teal } = paints
const colors = [violet, coral, sun, teal]

type Tick = (t: number) => void

const STOPS = [0, 1, 2, 3, 4].map((i) => new Vector3(i % 2 ? 1.9 : -1.9, 0, -i * 11))

/** Uma fita plana ao longo da curva, deslocada `side` para o lado. */
function ribbon(curve: CatmullRomCurve3, width: number, y: number, from = 0, to = 1, steps = 240) {
  const position: number[] = []
  const index: number[] = []
  const p = new Vector3()
  const tangent = new Vector3()
  for (let i = 0; i <= steps; i++) {
    const u = from + ((to - from) * i) / steps
    curve.getPoint(u, p)
    curve.getTangent(u, tangent)
    const nx = -tangent.z
    const nz = tangent.x
    const len = Math.hypot(nx, nz) || 1
    for (const side of [-1, 1]) position.push(p.x + ((nx / len) * side * width) / 2, y, p.z + ((nz / len) * side * width) / 2)
    if (i) {
      const a = (i - 1) * 2
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const flat = (color: string) => new MeshStandardMaterial({ color, roughness: 0.55, side: DoubleSide })

function tree(parent: Group, at: V, color: string, s = 1) {
  const g = new Group()
  mesh(cylGeo(0.07, 0.1, 0.5), matte(palette.wood), [0, 0.25, 0], g)
  mesh(ballGeo(0.34), gloss(color), [0, 0.7, 0], g)
  mesh(ballGeo(0.22), gloss(color), [0.14, 0.98, 0], g)
  g.position.set(...at)
  g.scale.setScalar(s)
  parent.add(g)
}

function sign(parent: Group, text: string, at: V, w: number, background: string, color: string) {
  const h = w * 0.24
  mesh(roundedGeo(w + 0.1, h + 0.1, 0.08, 0.04), gloss(background), at, parent)
  const label = textTexture(text, { w: 512, h: 123, size: 84, color })
  mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: label, transparent: true, toneMapped: false }), [at[0], at[1], at[2] + 0.046], parent).castShadow = false
}

/** Usina: galpão, chaminés fumegando e o canavial. */
function mill(g: Group): Tick {
  base(g, teal, 2.3)
  mesh(roundedGeo(1.9, 1, 1.2, 0.08), gloss(WHITE), [-0.25, 0.5, -0.4], g)
  for (let i = 0; i < 3; i++) {
    const roof = mesh(roundedGeo(0.62, 0.34, 1.22, 0.05), gloss(coral), [-0.88 + i * 0.63, 1.05, -0.4], g)
    roof.rotation.z = 0.28
  }
  for (const x of [-0.68, -0.25, 0.18]) mesh(roundedGeo(0.26, 0.34, 0.06, 0.03), gloss(violet), [x, 0.55, 0.22], g)
  const puffs: Mesh[] = []
  for (const [i, x] of [0.95, 1.4].entries()) {
    const h = 2 - i * 0.35
    mesh(cylGeo(0.16, 0.2, h), gloss(coral), [x, h / 2, -0.7], g)
    mesh(cylGeo(0.19, 0.19, 0.16), gloss(WHITE), [x, h - 0.2, -0.7], g)
    for (let n = 0; n < 3; n++) puffs.push(mesh(ballGeo(0.2), matte(WHITE), [x, h, -0.7], g))
  }
  for (let i = 0; i < 18; i++) {
    const x = -1.5 + (i % 6) * 0.42 + (i % 2) * 0.08
    const z = 0.65 + Math.floor(i / 6) * 0.38
    if (Math.hypot(x, z) > 2) continue
    const h = 0.55 + ((i * 7) % 5) * 0.07
    mesh(cylGeo(0.035, 0.045, h, 8), matte(GREEN), [x, h / 2, z], g)
    for (const side of [-1, 1]) mesh(ballGeo(0.11, 12, 8), matte(shade(GREEN, 0.2)), [x + side * 0.1, h + 0.02, z], g).scale.set(1.3, 0.28, 0.5)
  }
  return (t) =>
    puffs.forEach((p, n) => {
      const chimney = Math.floor(n / 3)
      const k = (t * 0.28 + (n % 3) / 3) % 1
      p.position.set((chimney ? 1.4 : 0.95) + k * 0.5, 2 - chimney * 0.35 + 0.1 + k * 1.1, -0.7)
      p.scale.setScalar(Math.sin(k * Math.PI) * 0.9 + 0.05)
    })
}

/** Faculdade: colunas, frontão e o capelo flutuando. */
function college(g: Group): Tick {
  base(g, violet, 2.3)
  for (const [w, y, d] of [[2.7, 0.08, 1.7], [2.4, 0.22, 1.45]] as const) mesh(roundedGeo(w, 0.16, d, 0.05), gloss(WHITE), [0, y, -0.2], g)
  mesh(roundedGeo(2, 1.2, 0.7, 0.04), gloss(sun), [0, 0.9, -0.5], g)
  for (const x of [-0.9, -0.3, 0.3, 0.9]) mesh(cylGeo(0.11, 0.13, 1.2), gloss(WHITE), [x, 0.9, 0.3], g)
  mesh(roundedGeo(2.4, 0.34, 1.35, 0.05), gloss(WHITE), [0, 1.67, -0.15], g)
  const pediment = mesh(cylGeo(1.3, 1.3, 1.3, 3), gloss(coral), [0, 2.14, -0.15], g)
  pediment.rotation.x = -Math.PI / 2
  pediment.scale.z = 0.45
  sign(g, 'UNINTER', [0, 1.67, 0.55], 1.3, violet, WHITE)
  const cap = new Group()
  const ink = gloss(palette.ink)
  mesh(cylGeo(0.28, 0.32, 0.24), ink, [0, 0, 0], cap)
  mesh(roundedGeo(0.9, 0.07, 0.9, 0.03), ink, [0, 0.14, 0], cap).rotation.y = Math.PI / 4
  mesh(roundedGeo(0.04, 0.42, 0.04, 0.015), gloss(sun), [0.46, -0.04, 0], cap)
  mesh(ballGeo(0.09), gloss(sun), [0.46, -0.27, 0], cap)
  g.add(cap)
  tree(g, [-1.65, 0, 0.7], teal)
  tree(g, [1.65, 0, 0.7], teal, 0.85)
  return (t) => {
    cap.position.set(0, 3.15 + Math.sin(t * 1.6) * 0.14, 0)
    cap.rotation.set(0.28, t * 0.5, 0.1)
  }
}

/** Prêmio: o pódio, a medalha de prata girando sobre o segundo lugar e confetes. */
function podium(g: Group): Tick {
  base(g, coral, 2.3)
  for (const [x, h, color, place] of [[0, 1.2, sun, '1º'], [-0.9, 0.9, WHITE, '2º'], [0.9, 0.6, violet, '3º']] as const) {
    mesh(roundedGeo(0.86, h, 0.9, 0.07), gloss(color), [x, h / 2, 0], g)
    const label = textTexture(place, { w: 128, h: 128, size: 84, color: color === violet ? WHITE : palette.ink })
    mesh(new PlaneGeometry(0.5, 0.5), new MeshBasicMaterial({ map: label, transparent: true, toneMapped: false }), [x, h / 2, 0.456], g).castShadow = false
  }
  const medal = new Group()
  const metal = new MeshStandardMaterial({ color: SILVER, metalness: 0.45, roughness: 0.22 })
  mesh(cylGeo(0.5, 0.5, 0.12, 40), metal, [0, 0, 0], medal).rotation.x = Math.PI / 2
  for (const z of [-0.07, 0.07]) mesh(ringGeo(0.4, 0.04), metal, [0, 0, z], medal)
  const two = textTexture('2º', { w: 256, h: 256, size: 150, color: palette.ink })
  for (const side of [-1, 1]) {
    const face = mesh(new PlaneGeometry(0.6, 0.6), new MeshBasicMaterial({ map: two, transparent: true, toneMapped: false }), [0, 0, side * 0.065], medal)
    face.rotation.y = side < 0 ? Math.PI : 0
    face.castShadow = false
    mesh(roundedGeo(0.2, 0.75, 0.06, 0.03), gloss(side < 0 ? violet : teal), [side * 0.2, 0.68, 0], medal).rotation.z = -side * 0.35
  }
  g.add(medal)
  const confetti = Array.from({ length: 26 }, (_, i) => mesh(roundedGeo(0.1, 0.17, 0.02, 0.008), gloss(colors[i % 4]), [0, 0, 0], g))
  return (t) => {
    medal.position.set(-0.9, 1.75 + Math.sin(t * 1.8) * 0.1, 0.1)
    medal.rotation.y = Math.sin(t * 0.9) * 0.7
    confetti.forEach((c, i) => {
      const k = (t * 0.16 + i * 0.137) % 1
      const a = i * 2.4
      c.position.set(Math.cos(a) * (0.5 + (i % 5) * 0.32), 3.4 - k * 3.3, Math.sin(a) * 1.1)
      c.rotation.set(t * 2 + i, t * 1.4 + i * 2, i)
    })
  }
}

/** Formação complementar: livros empilhados, a nuvem, o escudo e a engrenagem. */
function courses(g: Group): Tick {
  base(g, sun, 2.3)
  const spines = [violet, coral, teal, WHITE, violet]
  spines.forEach((color, i) => {
    const w = 1.7 - i * 0.12
    const book = new Group()
    mesh(roundedGeo(w, 0.26, 1.1 - i * 0.05, 0.05), gloss(color), [0, 0, 0], book)
    mesh(roundedGeo(w - 0.06, 0.16, 0.1, 0.02), matte('#fff6e2'), [0.04, 0, 0.51 - i * 0.025], book)
    book.position.set((i % 2 ? 0.08 : -0.06), 0.14 + i * 0.27, 0)
    book.rotation.y = (i % 2 ? 1 : -1) * 0.12
    g.add(book)
  })

  const cloud = new Group()
  for (const [x, y, r] of [[0, 0, 0.36], [-0.36, -0.08, 0.26], [0.38, -0.06, 0.28], [0.12, 0.18, 0.26]]) mesh(ballGeo(r), gloss(WHITE), [x, y, 0], cloud)
  const shield = new Group()
  mesh(latheGeo([[0, -0.46], [0.26, -0.24], [0.38, 0.12], [0.4, 0.36], [0, 0.42]], 6), gloss(teal), [0, 0, 0], shield).scale.z = 0.4
  mesh(ballGeo(0.1), gloss(WHITE), [0, 0.08, 0.17], shield)
  mesh(roundedGeo(0.07, 0.2, 0.06, 0.025), gloss(WHITE), [0, -0.08, 0.17], shield)
  const gear = new Group()
  mesh(ringGeo(0.3, 0.12), gloss(coral), [0, 0, 0], gear)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU
    mesh(roundedGeo(0.17, 0.17, 0.2, 0.04), gloss(coral), [Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0], gear).rotation.z = a
  }
  g.add(cloud, shield, gear)
  return (t) => {
    cloud.position.set(-1.2, 2.35 + Math.sin(t * 1.3) * 0.12, 0)
    shield.position.set(1.35, 1.7 + Math.sin(t * 1.5 + 2) * 0.12, 0.3)
    shield.rotation.y = Math.sin(t * 0.8) * 0.5
    gear.position.set(0.35, 2.55 + Math.sin(t * 1.1 + 4) * 0.1, -0.3)
    gear.rotation.z = t * 0.6
  }
}

/** Estudos atuais: o globo com marcador e um satélite em órbita. */
function studies(g: Group): Tick {
  base(g, teal, 2.3)
  mesh(latheGeo([[0, 0], [0.62, 0], [0.5, 0.16], [0.16, 0.3], [0.13, 0.62], [0, 0.62]], 32), gloss(violet), [0, 0, 0], g)
  const globe = new Group()
  mesh(ballGeo(1, 40, 28), gloss('#4f8df7'), [0, 0, 0], globe)
  for (const [lat, lon, r] of [[0.5, 0, 0.42], [0.15, 0.45, 0.34], [-0.45, 0.9, 0.36], [0.3, 2.5, 0.46], [-0.2, 2.9, 0.3], [0.7, 4.1, 0.3], [-0.5, 4.6, 0.42], [0, 5.3, 0.28]]) {
    const at = new Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon))
    const land = mesh(ballGeo(r), matte(GREEN), [0, 0, 0], globe)
    land.position.copy(at).multiplyScalar(0.94)
    land.lookAt(at.multiplyScalar(2))
    land.scale.z = 0.3
  }
  const pin = new Group()
  mesh(ballGeo(0.2), gloss(coral), [0, 0.36, 0], pin)
  mesh(cylGeo(0.12, 0, 0.32), gloss(coral), [0, 0.13, 0], pin)
  mesh(ballGeo(0.07), gloss(WHITE), [0, 0.38, 0.17], pin)
  pin.position.set(0, 0.98, 0.15)
  pin.rotation.x = 0.15
  globe.position.y = 1.65
  g.add(globe)
  const marker = new Group()
  marker.add(pin)
  marker.position.y = 1.65
  g.add(marker)
  const satellite = new Group()
  mesh(roundedGeo(0.28, 0.24, 0.24, 0.05), gloss(WHITE), [0, 0, 0], satellite)
  for (const side of [-1, 1]) mesh(roundedGeo(0.42, 0.2, 0.03, 0.01), gloss(violet), [side * 0.38, 0, 0], satellite)
  g.add(satellite)
  tree(g, [-1.6, 0, 0.6], coral, 0.8)
  tree(g, [1.55, 0, 0.7], sun, 0.7)
  return (t) => {
    globe.rotation.y = t * 0.35
    marker.position.y = 1.65 + Math.abs(Math.sin(t * 2.4)) * 0.12
    const a = t * 0.8
    satellite.position.set(Math.cos(a) * 1.65, 1.9 + Math.sin(a) * 0.5, Math.sin(a) * 1.2)
    satellite.rotation.set(0.3, -a, 0.2)
  }
}

const BRISTLES = 150
const JOINTS = 7
const SIDES = 4

/**
 * Cerdas de verdade: cada fio sai da virola, curva-se e arrasta a ponta no chão. A ponta é uma
 * mola que fica para trás quando o cabo anda, e cada fio tem a sua rigidez, então eles se
 * abrem, se atrasam e balançam em vez de se moverem em bloco.
 */
function bristles() {
  const position = new Float32Array(BRISTLES * JOINTS * SIDES * 3)
  const color = new Float32Array(position.length)
  const index: number[] = []
  const dark = new Color('#6b4128')
  const paint = new Color(sun)
  const mix = new Color()
  const strands = Array.from({ length: BRISTLES }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / BRISTLES)
    const angle = i * 2.399963
    return { x: Math.cos(angle) * r, z: Math.sin(angle) * r, stiff: 38 + ((i * 37) % 60), damp: 6 + ((i * 13) % 5), tip: new Vector3(), speed: new Vector3(), set: false }
  })
  for (let s = 0; s < BRISTLES; s++)
    for (let j = 0; j < JOINTS; j++) {
      // castanho perto da virola, encharcado de tinta na ponta
      mix.copy(dark).lerp(paint, Math.min(1, Math.max(0, (j / (JOINTS - 1) - 0.35) * 2.2 + ((s * 17) % 10) / 40)))
      for (let k = 0; k < SIDES; k++) {
        mix.toArray(color, (s * JOINTS * SIDES + j * SIDES + k) * 3)
        if (j === JOINTS - 1) continue
        const a = s * JOINTS * SIDES + j * SIDES + k
        const b = s * JOINTS * SIDES + j * SIDES + ((k + 1) % SIDES)
        index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES)
      }
    }
  const geometry = new BufferGeometry()
  const attribute = new Float32BufferAttribute(position, 3)
  geometry.setAttribute('position', attribute)
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3))
  geometry.setIndex(index)
  const hair = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: DoubleSide }))
  hair.frustumCulled = false
  hair.castShadow = true

  const root = new Vector3()
  const rest = new Vector3()
  const mid = new Vector3()
  const p = new Vector3()
  const data = attribute.array as Float32Array

  /** `grip` é onde está a virola; `axis`, para onde o cabo aponta */
  function update(grip: Vector3, axis: Vector3, dt: number) {
    for (let s = 0; s < BRISTLES; s++) {
      const hairline = strands[s]
      root.set(grip.x + hairline.x * 0.27, grip.y, grip.z + hairline.z * 0.27)
      // em repouso, o fio desce até o chão, abrindo um pouco
      rest.set(grip.x - axis.x * 0.75 + hairline.x * 0.42, 0.02, grip.z - axis.z * 0.75 + hairline.z * 0.42)
      // um salto grande (menu, recarga) não deve arrastar os fios pela estrada toda
      if (!hairline.set || !dt || hairline.tip.distanceToSquared(rest) > 9) {
        hairline.tip.copy(rest)
        hairline.speed.set(0, 0, 0)
        hairline.set = true
      } else {
        // dois meios passos mantêm a mola estável em telas lentas
        for (let n = 0; n < 2; n++) {
          const h = dt / 2
          hairline.speed.x += ((rest.x - hairline.tip.x) * hairline.stiff - hairline.speed.x * hairline.damp) * h
          hairline.speed.z += ((rest.z - hairline.tip.z) * hairline.stiff - hairline.speed.z * hairline.damp) * h
          hairline.tip.x += hairline.speed.x * h
          hairline.tip.z += hairline.speed.z * h
        }
        // o fio não estica sem limite
        const dx = hairline.tip.x - rest.x
        const dz = hairline.tip.z - rest.z
        const far = Math.hypot(dx, dz)
        if (far > 0.85) {
          hairline.tip.x = rest.x + (dx / far) * 0.85
          hairline.tip.z = rest.z + (dz / far) * 0.85
        }
      }
      mid.set((root.x + rest.x) / 2 + hairline.x * 0.16, grip.y * 0.34, (root.z + rest.z) / 2 + hairline.z * 0.16)
      for (let j = 0; j < JOINTS; j++) {
        const t = j / (JOINTS - 1)
        const u = 1 - t
        p.set(
          u * u * root.x + 2 * u * t * mid.x + t * t * hairline.tip.x,
          u * u * root.y + 2 * u * t * mid.y + t * t * hairline.tip.y,
          u * u * root.z + 2 * u * t * mid.z + t * t * hairline.tip.z,
        )
        const w = 0.03 * (1 - t * 0.72)
        for (let k = 0; k < SIDES; k++) {
          const at = (s * JOINTS * SIDES + j * SIDES + k) * 3
          data[at] = p.x + (k === 0 ? w : k === 2 ? -w : 0)
          data[at + 1] = p.y
          data[at + 2] = p.z + (k === 1 ? w : k === 3 ? -w : 0)
        }
      }
    }
    attribute.needsUpdate = true
    geometry.computeVertexNormals()
  }
  return { mesh: hair, update }
}

/** Virola e cabo; as cerdas são calculadas à parte, no espaço da cena. */
function paintbrush() {
  const g = new Group()
  mesh(cylGeo(0.29, 0.31, 0.46, 28), new MeshStandardMaterial({ color: SILVER, metalness: 0.5, roughness: 0.25 }), [0, 0.2, 0], g)
  for (const y of [0.07, 0.33]) mesh(ringGeo(0.31, 0.025), matte('#a6abbd'), [0, y, 0], g).rotation.x = Math.PI / 2
  mesh(latheGeo([[0, 0], [0.24, 0], [0.14, 0.7], [0.2, 1.6], [0.12, 1.95], [0, 2.02]], 28), gloss(coral), [0, 0.42, 0], g)
  mesh(ringGeo(0.19, 0.05), gloss(WHITE), [0, 1.8, 0], g).rotation.x = Math.PI / 2
  return g
}

/** Respingos e borrões que ficam na estrada e na beirada depois que o pincel passa. */
function mess(world: Group, curve: CatmullRomCurve3, steps: number) {
  const disc = new CircleGeometry(1, 14)
  const tones = [flat(sun), flat(shade(sun, -0.22)), flat(shade(sun, 0.35)), flat(coral), flat(violet), flat(teal)]
  const noise = (n: number) => {
    const v = Math.sin(n * 91.7) * 43758.5453
    return v - Math.floor(v)
  }
  const p = new Vector3()
  const t = new Vector3()
  return Array.from({ length: 520 }, (_, i) => {
    const u = noise(i)
    curve.getPoint(u, p)
    curve.getTangent(u, t)
    const side = noise(i + 1) < 0.5 ? -1 : 1
    // quase tudo transborda pouco; alguns pingos voam longe
    const off = side * (0.72 + noise(i + 2) ** 3 * 1.7)
    const len = Math.hypot(t.x, t.z) || 1
    const m = new Mesh(disc, tones[i % 17 === 0 ? 3 + (i % 3) : i % 3])
    const r = 0.025 + noise(i + 3) ** 2 * 0.17
    m.position.set(p.x + (-t.z / len) * off, -0.026 + noise(i + 4) * 0.004, p.z + (t.x / len) * off)
    m.rotation.set(-Math.PI / 2, 0, Math.atan2(-t.z, t.x))
    m.scale.set(r * (1 + noise(i + 5) * 1.8), r, 1)
    m.receiveShadow = true
    world.add(m)
    return { mesh: m, at: u * steps }
  })
}

const backOut = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2

export function road(): Model {
  const { scene, camera } = stageSet({ fov: 34, reach: 9 })
  scene.fog = new Fog(palette.paper, 21, 42)
  const key = scene.children.find((o): o is DirectionalLight => o instanceof DirectionalLight && o.castShadow)!
  scene.add(key.target)
  const world = new Group()
  scene.add(world)

  const first = STOPS[0]
  const last = STOPS[STOPS.length - 1]
  const curve = new CatmullRomCurve3(STOPS, false, 'centripetal')
  // a estrada passa um pouco do primeiro e do último marco
  const long = new CatmullRomCurve3(
    [new Vector3(1.2, 0, first.z + 8), ...STOPS, new Vector3(-1.4, 0, last.z - 12), new Vector3(1.4, 0, last.z - 24), new Vector3(-1.4, 0, last.z - 36)],
    false,
    'centripetal',
  )
  const STEPS = 480
  mesh(ribbon(long, 2.1, -0.08, 0, 1, STEPS), flat(shade(sun, 0.55)), [0, 0, 0], world)
  mesh(ribbon(long, 1.9, -0.07, 0, 1, STEPS), flat(shade(sun, 0.86)), [0, 0, 0], world)
  const wetEdge = mesh(ribbon(long, 2.1, -0.058, 0, 1, STEPS), flat(shade(sun, -0.2)), [0, 0, 0], world)
  const wetFill = mesh(ribbon(long, 1.82, -0.045, 0, 1, STEPS), flat(sun), [0, 0, 0], world)
  const dashes = Array.from({ length: 100 }, (_, i) => ({ u: i / 100, mesh: mesh(ribbon(long, 0.09, -0.032, i / 100, i / 100 + 0.0048, 4), flat(WHITE), [0, 0, 0], world) }))
  const streaks = [-0.7, -0.46, -0.2, 0.18, 0.52, 0.76].map((off, i) => {
    const line = ribbon(long, i % 2 ? 0.05 : 0.09, -0.038 + i * 0.0004, 0, 1, STEPS)
    const at = line.getAttribute('position')
    const normal = new Vector3()
    for (let v = 0; v < at.count; v++) {
      long.getTangent(Math.floor(v / 2) / STEPS, normal)
      const wobble = off + Math.sin((v / 2) * 0.09 + i * 2) * 0.05
      const len = Math.hypot(normal.x, normal.z) || 1
      at.setXYZ(v, at.getX(v) + (-normal.z / len) * wobble, at.getY(v), at.getZ(v) + (normal.x / len) * wobble)
    }
    return mesh(line, flat(shade(sun, i % 2 ? -0.14 : 0.3)), [0, 0, 0], world)
  })
  const splats = mess(world, long, STEPS)
  const samples = Array.from({ length: STEPS + 1 }, (_, i) => long.getPoint(i / STEPS))
  /** pinta a estrada até o ponto mais próximo de onde o pincel está */
  const paintUpTo = (p: Vector3) => {
    let best = 0
    for (let i = 1; i <= STEPS; i++) if (samples[i].distanceToSquared(p) < samples[best].distanceToSquared(p)) best = i
    wetEdge.geometry.setDrawRange(0, best * 6)
    wetFill.geometry.setDrawRange(0, best * 6)
    for (const line of streaks) line.geometry.setDrawRange(0, best * 6)
    for (const drop of splats) drop.mesh.visible = drop.at < best
    for (const d of dashes) d.mesh.visible = d.u * STEPS < best - 5
  }

  const builders = [mill, college, podium, courses, studies]
  const places = builders.map((build, i) => {
    const island = new Group()
    // as ilhas ficam sempre à direita da estrada: a esquerda é do texto
    island.position.set(STOPS[i].x + 3.6, 0, STOPS[i].z - 1.2)
    island.rotation.y = -0.3
    const tick = build(island)
    world.add(island)
    return { island, tick, shown: i ? 0 : 1 }
  })

  // arbustos e árvores do lado de dentro, para dar a sensação de caminho
  for (let i = 0; i < 34; i++) {
    const u = (i + 0.5) / 34
    const p = long.getPoint(u)
    const side = i % 2 ? 1 : -1
    const x = p.x + side * (1.8 + ((i * 5) % 4) * 0.35)
    if (places.some((s) => Math.hypot(s.island.position.x - x, s.island.position.z - p.z) < 3)) continue
    tree(world, [x, -0.1, p.z], [teal, GREEN, violet, coral][i % 4], 0.5 + ((i * 3) % 5) * 0.09)
  }

  const handle = paintbrush()
  const hair = bristles()
  const drops = Array.from({ length: 9 }, (_, i) => mesh(ballGeo(0.05 + (i % 3) * 0.025, 12, 8), gloss(sun), [0, 0, 0], world))
  world.add(handle, hair.mesh)
  const grip = new Vector3()
  const axis = new Vector3()
  const up = new Vector3(0, 1, 0)
  let sweep = 0

  // o ponteiro não gira a estrada: só desloca de leve a câmera
  const root = new Group()
  let want = 0
  let at = 0
  let overview = false
  const point = new Vector3()
  const tangent = new Vector3()
  const focus = new Vector3()

  function frame() {
    const a = camera.aspect
    const wide = a > 1
    const u = at / (STOPS.length - 1)
    curve.getPoint(u, point)
    if (overview) {
      focus.set(1, 0, (first.z + last.z) / 2 + 4)
      const far = wide ? 1.2 : 1.7
      camera.position.set(17 * far, 30 * far, focus.z + 26 * far)
      scene.fog = null
    } else {
      // a câmera olha entre o carrinho e a ilha
      focus.set(point.x + 1.9, 0.9, point.z - 1)
      const far = wide ? 1 : Math.min(1.6, 0.95 / a + 0.1)
      camera.position.set(focus.x + root.rotation.y * 2.4, 0.9 + 7.4 * far - root.rotation.x * 3, focus.z + 12.4 * far)
    }
    camera.lookAt(focus)
    // abre espaço para o texto: à esquerda em telas largas, embaixo nas estreitas
    if (overview) camera.clearViewOffset()
    else camera.setViewOffset(a, 1, wide ? -0.14 * a : 0, wide ? 0 : 0.14, a, 1)
    camera.far = overview ? 140 : 60
    camera.updateProjectionMatrix()
    key.position.set(focus.x - 7, 9, focus.z + 12)
    key.target.position.copy(focus)
  }

  return {
    scene,
    camera,
    root,
    signal(name, value) {
      if (name === 'at') want = value
      if (name === 'overview') overview = value > 0
    },
    tick(t, dt) {
      const before = at
      at += (want - at) * (dt ? Math.min(1, dt * 4.5) : 1)
      const u = at / (STOPS.length - 1)
      curve.getPoint(u, point)
      curve.getTangent(Math.min(0.999, Math.max(0.001, u)), tangent)
      paintUpTo(overview ? STOPS[STOPS.length - 1] : point)
      const moved = at - before
      // o esforço cresce e some aos poucos, para o gesto não ter trancos
      sweep += (Math.min(1, Math.abs(moved) * 45) - sweep) * (dt ? Math.min(1, dt * 5) : 1)
      const nx = -tangent.z
      const nz = tangent.x
      const side = Math.sin(t * 7) * 0.62 * sweep + Math.sin(t * 1.1) * 0.1
      grip.set(point.x + nx * side, 1.02 + Math.sin(t * 2.1) * 0.05 * (1 - sweep), point.z + nz * side)
      // o cabo se deita para trás do sentido da pintura
      const lean = 0.5 + sweep * 0.25
      axis.set(-tangent.x * lean + nx * side * 0.35 + 0.16, 1, -tangent.z * lean + nz * side * 0.35).normalize()
      handle.position.copy(grip)
      handle.quaternion.setFromUnitVectors(up, axis)
      hair.update(grip, axis, dt)
      drops.forEach((drop, i) => {
        const k = (t * 1.3 + i / drops.length) % 1
        const way = i % 2 ? 1 : -1
        const reach = way * (0.5 + k * (0.7 + (i % 3) * 0.35))
        drop.visible = sweep > 0.2
        drop.position.set(point.x + nx * reach, Math.sin(k * Math.PI) * 0.8, point.z + nz * reach)
        drop.scale.setScalar((1 - k) * sweep + 0.001)
      })

      places.forEach((place, i) => {
        // a ilha brota quando o carrinho se aproxima
        const near = overview || Math.abs(i - at) < 1.35
        if (near) place.shown = Math.min(1, place.shown + (dt ? dt * 1.8 : 1))
        place.island.visible = place.shown > 0
        place.island.scale.setScalar(Math.max(0.001, backOut(place.shown)) * (overview ? 1.15 : 1))
        if (place.shown) place.tick(t)
      })
      frame()
    },
  }
}
