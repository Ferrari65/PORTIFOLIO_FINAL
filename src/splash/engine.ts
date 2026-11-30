/**
 * O balde de tinta arremessado na direção de quem olha, como líquido de verdade.
 *
 * Dois passos em WebGL 2: (1) as partículas somam densidade num campo de baixa resolução,
 * um canal por cor; (2) um passe de tela cheia transforma o campo em tinta líquida:
 * borda arredondada, volume, reflexos molhados, sombra no vidro e escorrida para fora.
 */
import { createPlan, RUN_START, RUN_TIME } from './plan'

const PARTICLE_VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec2 aCenter;
layout(location = 2) in vec2 aRadius;
layout(location = 3) in float aAngle;
layout(location = 4) in float aChannel;
uniform vec2 uRes;
out vec2 vLocal;
flat out vec4 vChannel;
void main() {
  vec2 p = aCorner * aRadius;
  float c = cos(aAngle), s = sin(aAngle);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + aCenter;
  vLocal = aCorner;
  int channel = int(aChannel + 0.5);
  vChannel = vec4(channel == 0, channel == 1, channel == 2, channel == 3);
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`

const PARTICLE_FS = `#version 300 es
precision mediump float;
in vec2 vLocal;
flat in vec4 vChannel;
uniform float uWeight;
out vec4 color;
void main() {
  float d = dot(vLocal, vLocal);
  if (d >= 1.0) discard;
  float w = 1.0 - d;
  color = vChannel * (w * w * uWeight);
}`

const SCREEN_VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
out vec2 vUv;
void main() {
  vUv = aCorner * 0.5 + 0.5;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}`

const SCREEN_FS = `#version 300 es
precision highp float;
uniform sampler2D uField;
uniform vec2 uTexel, uPixel;
uniform float uRun, uFade, uAspect, uScale, uTime;
uniform vec3 uColors[4];
in vec2 vUv;
out vec4 color;

const float EDGE = 0.2;

float hash(float n) { return fract(sin(n) * 43758.5453); }
float vnoise(float x) {
  float i = floor(x), f = fract(x);
  return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}
vec4 field(vec2 p) {
  // a borda de cima afina, para ficar redonda enquanto escorre
  return texture(uField, p) * uScale * smoothstep(0.0, 0.035, 1.0 - p.y);
}
float density(vec2 p) { vec4 d = field(p); return d.r + d.g + d.b + d.a; }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i.x + i.y * 57.0), b = hash(i.x + 1.0 + i.y * 57.0);
  float c = hash(i.x + (i.y + 1.0) * 57.0), e = hash(i.x + 1.0 + (i.y + 1.0) * 57.0);
  return mix(mix(a, b, u.x), mix(c, e, u.x), u.y);
}
// altura da superfície: borda arredondada como um menisco, com ondas líquidas por dentro
float height(vec2 p) {
  float v = density(p);
  float x = clamp((v - EDGE) / 0.7, 0.0, 1.0);
  vec2 q = p * vec2(uAspect, 1.0) * 6.5;
  float wave = noise2(q + vec2(0.0, uTime * 1.3)) * 0.65 + noise2(q * 2.3 - vec2(uTime * 0.9, 0.0)) * 0.35;
  return sqrt(x * (2.0 - x)) + 0.18 * clamp(v - 0.7, 0.0, 2.2) + wave * 0.34 * smoothstep(0.55, 1.3, v);
}

void main() {
  // cada coluna escorre numa velocidade: surgem os fios
  float x = vUv.x * uAspect;
  float speed = 0.95 + 0.12 * vnoise(x * 4.0) + 0.2 * pow(vnoise(x * 11.0 + 7.0), 4.0);
  vec2 uv = vec2(vUv.x, vUv.y + pow(uRun, 2.1) * 1.75 * speed);
  if (uv.y > 1.0) { color = vec4(0.0); return; }

  vec4 d = field(uv);
  float v = d.r + d.g + d.b + d.a;
  float aa = max(fwidth(v), 0.004);
  float cover = smoothstep(EDGE - aa, EDGE + aa, v);

  // sombra da tinta sobre a página, como num vidro
  vec2 off = vec2(-11.0, 14.0) * uPixel;
  float under = (density(uv + off) + density(uv + off * 1.35) + density(uv + off * 0.7)) / 3.0;
  float shadow = smoothstep(EDGE * 0.6, EDGE + 0.3, under) * 0.2 * (1.0 - cover);
  if (cover <= 0.0) { color = vec4(vec3(0.05, 0.02, 0.1) * shadow * uFade, shadow * uFade); return; }

  // a cor dominante vence, com uma fronteira macia entre tintas
  float top = max(max(d.r, d.g), max(d.b, d.a));
  vec4 w = pow(d / max(top, 1e-4), vec4(12.0));
  vec3 base = (uColors[0] * w.r + uColors[1] * w.g + uColors[2] * w.b + uColors[3] * w.a) / max(dot(w, vec4(1.0)), 1e-4);

  vec2 e = uTexel * 2.2;
  float hl = height(uv - vec2(e.x, 0.0));
  float hr = height(uv + vec2(e.x, 0.0));
  float hd = height(uv - vec2(0.0, e.y));
  float hu = height(uv + vec2(0.0, e.y));
  vec3 n = normalize(vec3((hl - hr) * 2.1, (hd - hu) * 2.1, 1.0));

  vec3 view = vec3(0.0, 0.0, 1.0);
  vec3 key = normalize(vec3(-0.5, 0.68, 0.54));
  float diffuse = max(dot(n, key), 0.0);
  float wet = pow(max(dot(n, normalize(key + view)), 0.0), 120.0);
  float soft = pow(max(dot(n, normalize(key + view)), 0.0), 18.0);
  vec3 r = reflect(-view, n);
  float sky = smoothstep(0.3, 0.85, r.y);
  float bounce = pow(max(dot(n, normalize(vec3(0.55, -0.6, 0.58) + view)), 0.0), 40.0);
  float rim = pow(1.0 - n.z, 1.6);

  // fina na borda: a luz atravessa e a cor fica mais viva
  float thin = 1.0 - smoothstep(EDGE, EDGE + 0.55, v);
  vec3 paint = base * (0.8 + 0.28 * diffuse);
  paint = mix(paint, min(base * 1.3 + 0.06, vec3(1.0)), thin * 0.5);
  paint *= 1.0 - rim * 0.22;
  paint += base * bounce * 0.35 + vec3(sky * 0.16 * rim) + vec3(1.0, 0.98, 0.95) * (wet * 0.95 + soft * 0.1);

  float alpha = (cover * mix(0.93, 1.0, 1.0 - thin) + shadow) * uFade;
  color = vec4(paint * cover * mix(0.93, 1.0, 1.0 - thin) * uFade, alpha);
}`

const hexToVec = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader')
    gl.attachShader(p, shader)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
  return { p, u: (name: string) => gl.getUniformLocation(p, name) }
}

export interface View {
  width: number
  height: number
  dpr: number
  /** as quatro tintas, em hexadecimal */
  colors: string[]
}

export interface SplashHandlers {
  /** a tinta começou a escorrer */
  onReveal: () => void
  onDone: () => void
  /** um impacto grande: um tranco curto na página */
  onImpact?: () => void
}

/** Prepara tudo; `play` inicia. Devolve null se não houver WebGL 2. Roda na página ou num worker. */
export function createSplash(canvas: HTMLCanvasElement | OffscreenCanvas, view: View, handlers: SplashHandlers, fixedSeed?: number) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null
  if (!gl) return null

  const { width, height, dpr, colors } = view
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  // o campo pode ser pequeno: a borda nítida vem do limiar no passe final
  const fieldScale = Math.min(1, 960 / width)
  const fw = Math.max(2, Math.round(width * fieldScale))
  const fh = Math.max(2, Math.round(height * fieldScale))

  const particle = program(gl, PARTICLE_VS, PARTICLE_FS)
  const screen = program(gl, SCREEN_VS, SCREEN_FS)
  const plan = createPlan(width, height, fixedSeed ?? Math.floor(Math.random() * 100000))

  // um quadrado repetido por partícula
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const corners = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const instances = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, instances)
  gl.bufferData(gl.ARRAY_BUFFER, plan.data.byteLength, gl.DYNAMIC_DRAW)
  const bytes = plan.stride * 4
  for (const [location, size, offset] of [[1, 2, 0], [2, 2, 8], [3, 1, 16], [4, 1, 20]]) {
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, bytes, offset)
    gl.vertexAttribDivisor(location, 1)
  }

  // densidade em meia precisão quando o aparelho permite; senão, 8 bits com peso menor
  const precise = Boolean(gl.getExtension('EXT_color_buffer_float'))
  const weight = precise ? 0.62 : 0.31
  const field = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, field)
  gl.texImage2D(gl.TEXTURE_2D, 0, precise ? gl.RGBA16F : gl.RGBA8, fw, fh, 0, gl.RGBA, precise ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null)
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]])
    gl.texParameteri(gl.TEXTURE_2D, k, v)
  const fbo = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, field, 0)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null

  gl.useProgram(particle.p)
  gl.uniform2f(particle.u('uRes'), width, height)
  gl.uniform1f(particle.u('uWeight'), weight)
  gl.useProgram(screen.p)
  gl.uniform2f(screen.u('uTexel'), 1 / fw, 1 / fh)
  gl.uniform2f(screen.u('uPixel'), 1 / width, 1 / height)
  gl.uniform1f(screen.u('uAspect'), width / height)
  gl.uniform1f(screen.u('uScale'), precise ? 1 : 2)
  gl.uniform3fv(screen.u('uColors'), new Float32Array(colors.flatMap(hexToVec)))
  const uRun = screen.u('uRun')
  const uFade = screen.u('uFade')
  const uTime = screen.u('uTime')

  const render = (t: number) => {
    const count = plan.at(t)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.viewport(0, 0, fw, fh)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.useProgram(particle.p)
    gl.bindBuffer(gl.ARRAY_BUFFER, instances)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, plan.data, 0, count * plan.stride)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.disable(gl.BLEND)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(screen.p)
    const run = clamp01((t - RUN_START) / RUN_TIME)
    gl.uniform1f(uTime, t)
    gl.uniform1f(uRun, run)
    gl.uniform1f(uFade, 1 - clamp01((run - 0.82) / 0.18))
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  let frame = 0
  let time = 0
  let rate = 1
  let last = 0
  let revealed = false
  let nextImpact = 0

  const tick = (now: number) => {
    const dt = last ? (now - last) / 1000 : 0.016
    // um passo limitado: mesmo num aparelho lento, o balde termina perto do tempo previsto
    time += Math.min(0.08, dt) * rate
    last = now
    render(time)
    if (nextImpact < plan.impacts.length && time >= plan.impacts[nextImpact]) {
      nextImpact++
      handlers.onImpact?.()
    }
    if (!revealed && time >= RUN_START) {
      revealed = true
      handlers.onReveal()
    }
    if (time < RUN_START + RUN_TIME) frame = requestAnimationFrame(tick)
    else handlers.onDone()
  }

  // um primeiro desenho, invisível, faz o driver compilar tudo antes de a animação começar
  render(0.001)
  gl.finish()

  return {
    /** desenha um instante parado (usado para ajustar a forma) */
    seek: render,
    play() {
      frame = requestAnimationFrame(tick)
    },
    /** o visitante quer seguir: termina três vezes mais rápido */
    hurry() {
      rate = 3
    },
    stop() {
      cancelAnimationFrame(frame)
    },
  }
}
