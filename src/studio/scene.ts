/**
 * O ateliê em 3D: monta as peças, a luz e a câmera, e desenha só quando algo muda.
 * A página fala com a cena pela interface devolvida por `createEaselScene`.
 */
import { gsap } from 'gsap'
import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector2,
} from 'three'
import { prefersReducedMotion } from '../motion/prefs'
import { paints } from '../styles/palette'
import { CAMERA, CAMERA_DISTANCE, RACK_TOOLS, SHELF, type RackToolId } from './layout'
import { contactShadow, createRenderer, lights } from './light'
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js'
import { createMaterials, type RevealUniforms } from './materials'
import { easel, FLOOR, jar, paletteBoard, paletteStand, tool, tube } from './parts'

export type EaselScene = Awaited<ReturnType<typeof createEaselScene>>

export async function createEaselScene(canvas: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const renderer = createRenderer(canvas)
  // contorno de nanquim em volta de cada objeto, como nos desenhos dos anos 1930
  const ink = new OutlineEffect(renderer, { defaultThickness: 0.0055, defaultColor: [0.118, 0.106, 0.227], defaultAlpha: 1 })
  const small = window.matchMedia('(max-width: 900px)').matches
  const scene = new Scene()
  lights(scene, small ? 1024 : 1536)

  const maskTexture = new CanvasTexture(mask)
  const uniforms: RevealUniforms = { uMask: { value: maskTexture }, uSize: { value: new Vector2(1, 1) } }
  const m = createMaterials(uniforms)

  // lente deslocada: a câmera olha reto, de um pouco acima, e a tela não deforma
  const camera = new PerspectiveCamera(CAMERA.fov, 1, 1, 90)
  const view = { x: 0, y: 0 }
  const aim = () => {
    camera.position.set(view.x, CAMERA.lift + view.y, CAMERA_DISTANCE)
    camera.setViewOffset(1000, 1000, -view.x * 100, (CAMERA.lift + view.y) * 100, 1000, 1000)
  }
  aim()

  const stand = new Group()
  stand.add(easel(m))
  scene.add(stand)

  const { group: board, wells } = paletteBoard(m)
  const paletteGroup = new Group()
  paletteGroup.add(paletteStand(m), board)
  scene.add(paletteGroup)

  const cup = jar(m)
  scene.add(cup)

  const tools = Object.fromEntries(
    RACK_TOOLS.map((t) => {
      const g = tool(m, t.id)
      g.position.set(t.x, t.id === 'eraser' ? SHELF.y : SHELF.y - 0.02, SHELF.z)
      scene.add(g)
      return [t.id, g]
    }),
  ) as Record<RackToolId, Group>
  const home = Object.fromEntries(RACK_TOOLS.map((t) => [t.id, tools[t.id].position.y])) as Record<RackToolId, number>

  const tubes = (
    [
      [paints.title, -1.55, FLOOR + 0.23, 0.75, 0.18, 3],
      [paints.action, 0.2, FLOOR + 0.23, 0.95, -0.12, 8],
      [paints.sun, 1.85, FLOOR + 0.23, 0.6, 0.3, 5],
    ] as const
  ).map(([color, x, y, z, yaw, seed]) => {
    const t = tube(m, color, seed)
    t.group.position.set(x, y, z)
    t.group.rotation.y = yaw
    t.group.scale.setScalar(0.86)
    scene.add(t.group)
    return t
  })

  const shade = contactShadow()
  for (const [x, z, w, d, strength] of [
    [0, -0.6, 8.6, 3.2, 0.5],
    [-3.2, 0.1, 1.5, 1, 0.8],
    [3.2, 0.1, 1.5, 1, 0.8],
    [3.72, 0.75, 2.1, 1.4, 0.9],
    [-1.4, 0.75, 2.2, 0.9, 0.7],
    [0.4, 0.95, 2.2, 0.9, 0.7],
    [2.1, 0.6, 2.2, 0.9, 0.7],
  ] as const) {
    const m2 = new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, opacity: strength * 0.34 })
    m2.userData.outlineParameters = { visible: false }
    const spot = new Mesh(new PlaneGeometry(w, d), m2)
    spot.rotation.x = -Math.PI / 2
    spot.position.set(x, FLOOR + 0.002, z)
    scene.add(spot)
  }

  let frame = 0
  let disposed = false
  const render = () => {
    frame = 0
    if (!disposed) ink.render(scene, camera)
  }
  const invalidate = () => (frame ||= requestAnimationFrame(render))
  const calm = prefersReducedMotion()
  const move = (target: object, vars: gsap.TweenVars) => gsap.to(target, { duration: calm ? 0 : 0.5, ease: 'back.out(2.4)', overwrite: 'auto', onUpdate: invalidate, onComplete: invalidate, ...vars })

  let selected: RackToolId = 'brush'
  let hovered: string | null = null
  const settle = (id: RackToolId) => {
    const up = id === selected ? 0.3 : hovered === id ? 0.13 : 0
    move(tools[id].position, { y: home[id] + up })
    move(tools[id].rotation, { z: id === selected ? -0.08 : 0 })
  }
  tools[selected].position.y += 0.3
  tools[selected].rotation.z = -0.08

  let size = 0
  const setSize = (px: number) => {
    size = px
    const ratio = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2)
    renderer.setPixelRatio(ratio)
    renderer.setSize(px, px, false)
    uniforms.uSize.value.set(canvas.width, canvas.height)
    render()
  }

  await renderer.compileAsync(scene, camera)

  return {
    resize(px: number) {
      if (px && Math.abs(px - size) > 1) setSize(px)
    },
    /** a máscara de revelação mudou */
    repaint() {
      maskTexture.needsUpdate = true
      invalidate()
    },
    select(id: RackToolId) {
      const previous = selected
      selected = id
      settle(previous)
      settle(id)
    },
    hover(id: string | null) {
      const previous = hovered
      hovered = id
      for (const key of [previous, id]) {
        if (!key) continue
        if (key in tools) settle(key as RackToolId)
        else {
          const well = wells[Number(key)]
          if (well) move(well.scale, { x: id === key ? 1.2 : 1, y: id === key ? 1.2 : 1, z: id === key ? 1.45 : 1 })
        }
      }
    },
    /** a porção de tinta é apertada e volta, como gelatina */
    bounce(index: number) {
      const well = wells[index]
      if (!well || calm) return
      gsap.fromTo(
        well.scale,
        { x: 1.45, y: 0.7, z: 0.7 },
        { x: 1, y: 1, z: 1, duration: 0.9, ease: 'elastic.out(1.1, 0.35)', overwrite: 'auto', onUpdate: invalidate },
      )
    },
    /** cor atual nas pontas dos instrumentos */
    setPaint(color: string) {
      for (const id of ['brush', 'oil', 'watercolor', 'pencil'] as const)
        (tools[id].userData.tip as Object3D).traverse((o) => o instanceof Mesh && (o.material = m.paint(color)))
      invalidate()
    },
    /** 0 a 1: os tubos se abrem um depois do outro */
    squeeze(k: number) {
      tubes.forEach((t, i) => t.squeeze(Math.min(1, Math.max(0, k * 1.5 - i * 0.25))))
      invalidate()
    },
    /** a câmera acompanha o ponteiro; a tela fica parada (paralaxe verdadeira) */
    look(nx: number, ny: number) {
      if (calm) return
      move(view, {
        x: nx * 1.6,
        y: -ny * 0.9,
        duration: 0.9,
        ease: 'power3.out',
        onUpdate: () => {
          aim()
          invalidate()
        },
      })
    },
    /** os instrumentos dão um pulinho, um de cada vez: "escolha um" */
    wiggle() {
      if (calm) return
      RACK_TOOLS.forEach((t, i) => {
        const up = t.id === selected ? 0.3 : 0
        gsap.fromTo(tools[t.id].position, { y: home[t.id] + up + 0.42 }, { y: home[t.id] + up, duration: 0.8, delay: i * 0.08, ease: 'bounce.out', immediateRender: false, overwrite: 'auto', onUpdate: invalidate })
      })
    },
    /** as peças pulam para o lugar */
    enter() {
      if (calm) return
      const pop = (object: Object3D, delay: number, drop = 0.9) => {
        const y = object.position.y
        const s = object.scale.x
        gsap.fromTo(object.position, { y: y + drop }, { y, duration: 0.9, delay, ease: 'bounce.out', onUpdate: invalidate })
        gsap.fromTo(object.scale, { x: s * 0.01, y: s * 0.01, z: s * 0.01 }, { x: s, y: s, z: s, duration: 0.55, delay, ease: 'back.out(2.2)', onUpdate: invalidate })
      }
      RACK_TOOLS.forEach((t, i) => pop(tools[t.id], 0.25 + i * 0.08))
      pop(cup, 0.45, 1.6)
      tubes.forEach((t, i) => pop(t.group, 0.6 + i * 0.1, 1.2))
      wells.forEach((w, i) => pop(w, 0.55 + i * 0.07, 0.4))
      gsap.fromTo(paletteGroup.rotation, { z: -0.25 }, { z: 0, duration: 1.2, delay: 0.2, ease: 'elastic.out(1, 0.5)', onUpdate: invalidate })
    },
    /** desenho de um instrumento sozinho (cursor e botões do modo ateliê) */
    sprite(id: RackToolId, color: string) {
      const studio = new Scene()
      lights(studio, 0)
      // cópias dos materiais: o instrumento do cursor não passa pela subpintura
      const g = tool(m, id)
      g.traverse((o) => {
        if (o instanceof Mesh) {
          const material = o.material.clone()
          material.onBeforeCompile = () => {}
          material.customProgramCacheKey = () => 'puro'
          o.material = material
          o.castShadow = o.receiveShadow = false
        }
      })
      ;(g.userData.tip as Object3D).traverse((o) => o instanceof Mesh && (o.material = m.paint(color).clone()))
      studio.add(g)
      const height = RACK_TOOLS.find((t) => t.id === id)!.height
      const w = 140
      const h = w * 4
      const frameHeight = 1.8
      const lens = new PerspectiveCamera(12, w / h, 1, 60)
      const distance = frameHeight / 2 / Math.tan((6 * Math.PI) / 180)
      lens.position.set(0, height / 2, distance)
      renderer.setPixelRatio(2)
      renderer.setSize(w, h, false)
      renderer.render(studio, lens)
      const out = document.createElement('canvas')
      out.width = canvas.width
      out.height = canvas.height
      out.getContext('2d')!.drawImage(canvas, 0, 0)
      // devolve o cenário ao tamanho dele no mesmo instante
      setSize(size)
      studio.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose()
          ;(o.material as { dispose: () => void }).dispose()
        }
      })
      return { image: out, height, frameHeight }
    },
    /** a cena inteira como imagem: o substituto para quem não tem WebGL (scripts/cavalete.mjs) */
    snapshot() {
      renderer.render(scene, camera)
      return canvas.toDataURL('image/webp', 0.88)
    },
    destroy() {
      disposed = true
      cancelAnimationFrame(frame)
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose()
          ;(o.material as { dispose: () => void }).dispose()
        }
      })
      maskTexture.dispose()
      renderer.dispose()
    },
  }
}
