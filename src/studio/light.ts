/** Luz e renderizador comuns a todos os cenários, para parecerem do mesmo ateliê. */
import {
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  NeutralToneMapping,
  PCFShadowMap,
  type Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three'
import { palette } from '../styles/palette'

export function lights(scene: Scene, shadowSize: number, reach = 9) {
  scene.add(new HemisphereLight(0xffffff, 0xf2c6a8, 1.55))
  const key = new DirectionalLight(0xfff1de, 2.2)
  key.position.set(-7, 9, 12)
  key.castShadow = shadowSize > 0
  key.shadow.mapSize.set(shadowSize || 1, shadowSize || 1)
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 45 })
  key.shadow.radius = 5
  key.shadow.bias = -0.0005
  key.shadow.normalBias = 0.025
  const fill = new DirectionalLight(0xd9e2ff, 0.7)
  fill.position.set(9, 1, 7)
  // luz de recorte, de cima e de trás: o brilho das bordas
  const rim = new DirectionalLight(0xffffff, 1.1)
  rim.position.set(4, 8, -6)
  scene.add(key, fill, rim)
}

export function createRenderer(canvas?: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  // ler o log de cada shader obriga o navegador a esperar a compilação: trava a página
  renderer.debug.checkShaderErrors = false
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  return renderer
}

/** Mancha de sombra redonda, que se desfaz nas bordas. */
export function contactShadow() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const fade = g.createRadialGradient(64, 64, 4, 64, 64, 62)
  fade.addColorStop(0, palette.ink)
  fade.addColorStop(0.55, `${palette.ink}88`)
  fade.addColorStop(1, `${palette.ink}00`)
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
  const texture = new CanvasTexture(c)
  texture.colorSpace = SRGBColorSpace
  return texture
}
