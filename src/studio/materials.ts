/**
 * Materiais "de brinquedo" do cenário e o efeito de subpintura: tudo começa quase sem cor
 * e ganha cor onde as pinceladas da revelação passam (máscara em coordenadas de tela).
 */
import {
  CanvasTexture,
  Color,
  type Material,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
} from 'three'
import { shade } from '../lib/color'
import { mulberry32 } from '../lib/rng'
import { palette } from '../styles/palette'

export interface RevealUniforms {
  uMask: { value: CanvasTexture }
  uSize: { value: Vector2 }
}

export function grisaille<T extends Material>(material: T, uniforms: RevealUniforms): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform sampler2D uMask;\nuniform vec2 uSize;\nvoid main() {')
      .replace(
        '#include <dithering_fragment>',
        `float painted = texture2D(uMask, gl_FragCoord.xy / uSize).a;
        float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 under = mix(vec3(lum), vec3(0.95, 0.93, 0.91), 0.45);
        gl_FragColor.rgb = mix(under, gl_FragColor.rgb, painted);
        #include <dithering_fragment>`,
      )
  }
  material.customProgramCacheKey = () => 'subpintura'
  return material
}

/** Veios desenhados como num desenho animado: poucos, macios, ao longo da peça. */
function grain(horizontal: boolean) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 256, 256)
  if (horizontal) {
    g.translate(256, 0)
    g.rotate(Math.PI / 2)
  }
  const rng = mulberry32(horizontal ? 8 : 5)
  g.lineCap = 'round'
  for (let i = 0; i < 16; i++) {
    const x = rng() * 256
    const wave = 4 + rng() * 10
    g.strokeStyle = `rgba(140, 78, 34, ${0.1 + rng() * 0.2})`
    g.lineWidth = 2 + rng() * 5
    g.beginPath()
    g.moveTo(x, -20)
    g.bezierCurveTo(x + wave, 70, x - wave, 170, x + wave * 0.4, 280)
    g.stroke()
  }
  const t = new CanvasTexture(c)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Sem `uniforms`, os materiais saem coloridos (cenários das seções). */
export function createMaterials(uniforms?: RevealUniforms) {
  const under = <T extends Material>(m: T) => (uniforms ? grisaille(m, uniforms) : m)
  const wood = (map: CanvasTexture, color = palette.wood) => under(new MeshStandardMaterial({ color, map, roughness: 0.48 }))
  const upright = grain(false)
  const across = grain(true)
  const cache = new Map<string, MeshPhysicalMaterial>()

  return {
    /** madeira com veios verticais, horizontais e um tom mais escuro para o que fica atrás */
    wood: wood(upright),
    woodAcross: wood(across),
    woodBack: wood(upright, shade(palette.wood, -0.24)),
    woodLight: wood(across, shade(palette.wood, 0.22)),
    canvas: under(new MeshStandardMaterial({ color: '#f6f1e6', roughness: 0.95 })),
    brass: under(new MeshStandardMaterial({ color: '#ffc93f', metalness: 0.3, roughness: 0.24 })),
    metal: under(new MeshStandardMaterial({ color: '#e4e7f0', metalness: 0.35, roughness: 0.24 })),
    hair: under(new MeshStandardMaterial({ color: '#e8b57e', roughness: 0.8 })),
    white: under(new MeshPhysicalMaterial({ color: '#fbf7f0', roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2 })),
    dark: under(new MeshStandardMaterial({ color: '#4a3327', roughness: 0.7 })),
    /** plástico lustroso de uma cor, que também passa pela subpintura */
    gloss(color: string) {
      return under(new MeshPhysicalMaterial({ color: new Color(color), roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18 }))
    },
    /** tinta fresca: sempre colorida, muito brilhante */
    paint(color: string) {
      let m = cache.get(color)
      if (!m) {
        m = new MeshPhysicalMaterial({ color: new Color(color), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 })
        cache.set(color, m)
      }
      return m
    },
  }
}

export type Materials = ReturnType<typeof createMaterials>
