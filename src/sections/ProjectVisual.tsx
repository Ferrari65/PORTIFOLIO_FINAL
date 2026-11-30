/**
 * O visual de cada projeto: mapas e diagramas no estilo das entregas de um SIG, com dados
 * inventados e identificados. Representam o assunto descrito no resumo; não são telas dos
 * sistemas. Quando o projeto tem `images` no conteúdo, elas entram no lugar.
 */
import type { ReactNode } from 'react'
import type { Project } from '../content/site'
import { blend } from '../lib/color'
import { mulberry32 } from '../lib/rng'
import { palette, paints } from '../styles/palette'
import styles from './ProjectVisual.module.css'

const INK = palette.ink
const ACTION = palette.action
const LINE = '#d3d6e2'
const MUTED = '#6c7089'
const WATER = '#6db3e6'
const LAND = ['#dbe9cf', '#c3dcb3', '#a8cc9a', '#ece3c4']
const WARM = blend(paints.sun, '#ffffff', 0.25)

type P = [number, number]

const path = (points: P[], close = true) => `M${points.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}${close ? 'Z' : ''}`

/** Curva fechada e suave pelos pontos (Catmull-Rom em Béziers). */
function smooth(points: P[]) {
  const n = points.length
  const at = (i: number) => points[(i + n) % n]
  let d = `M${at(0)[0].toFixed(1)} ${at(0)[1].toFixed(1)}`
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return `${d}Z`
}

function blob(cx: number, cy: number, r: number, seed: number, squash = 0.78, points = 11): P[] {
  const rng = mulberry32(seed)
  return Array.from({ length: points }, (_, i) => {
    const a = (i / points) * Math.PI * 2
    const k = r * (0.82 + rng() * 0.34)
    return [cx + Math.cos(a) * k, cy + Math.sin(a) * k * squash]
  })
}

/** Talhões: uma grade com os cantos deslocados, para parecer terreno. */
function parcels(x0: number, y0: number, w: number, h: number, cols: number, rows: number, seed: number) {
  const rng = mulberry32(seed)
  const grid: P[][] = Array.from({ length: rows + 1 }, (_, r) =>
    Array.from({ length: cols + 1 }, (_, c): P => {
      const edgeX = c === 0 || c === cols
      const edgeY = r === 0 || r === rows
      return [x0 + (c * w) / cols + (edgeX ? 0 : (rng() - 0.5) * (w / cols) * 0.5), y0 + (r * h) / rows + (edgeY ? 0 : (rng() - 0.5) * (h / rows) * 0.45)]
    }),
  )
  const cells: { points: P[]; center: P; roll: number }[] = []
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const points = [grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]]
      cells.push({ points, center: [points.reduce((a, p) => a + p[0], 0) / 4, points.reduce((a, p) => a + p[1], 0) / 4], roll: rng() })
    }
  return cells
}

function Text({ x, y, size = 15, weight = 600, color = INK, anchor = 'start', children }: { x: number; y: number; size?: number; weight?: number; color?: string; anchor?: 'start' | 'middle' | 'end'; children: ReactNode }) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight={weight} fill={color} textAnchor={anchor}>
      {children}
    </text>
  )
}

function North({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="21" fill="#fff" stroke={LINE} />
      <path d="M0 -15 7 10 0 5 -7 10Z" fill={INK} />
      <Text x={0} y={-27} size={13} weight={800} anchor="middle">
        N
      </Text>
    </g>
  )
}

function Scale({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={i * 32} y="0" width="32" height="6" fill={i % 2 ? '#fff' : INK} stroke={INK} />
      ))}
      <Text x={0} y={22} size={12} color={MUTED}>
        0
      </Text>
      <Text x={128} y={22} size={12} color={MUTED} anchor="end">
        500 m
      </Text>
    </g>
  )
}

function Panel({ x, y, w, h, title, children }: { x: number; y: number; w: number; h: number; title?: string; children?: ReactNode }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="14" fill="#fff" stroke={LINE} />
      {title && (
        <Text x={x + 18} y={y + 28} size={13} color={MUTED}>
          {title}
        </Text>
      )}
      {children}
    </g>
  )
}

/** NEXA: o mapa das operações nos talhões. */
function Nexa() {
  const cells = parcels(40, 40, 880, 460, 7, 4, 7)
  const states = [
    ['Concluído', '#a9d5a0'],
    ['Em andamento', WARM],
    ['Planejado', '#e6e9f2'],
  ] as const
  const picked = cells[11]
  return (
    <>
      {cells.map((c, i) => (
        <g key={i}>
          <path d={path(c.points)} fill={states[c.roll < 0.42 ? 0 : c.roll < 0.7 ? 1 : 2][1]} stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
          <Text x={c.center[0]} y={c.center[1] + 4} size={12} color={MUTED} anchor="middle">
            T{String(i + 1).padStart(2, '0')}
          </Text>
        </g>
      ))}
      <path d="M20 380C170 340 230 420 380 372S560 250 700 268 860 200 950 214" fill="none" stroke={WATER} strokeWidth="13" strokeLinecap="round" />
      <path d="M150 30 232 190 214 330 292 510" fill="none" stroke="#fff" strokeWidth="9" />
      <path d="M150 30 232 190 214 330 292 510" fill="none" stroke="#8d90a6" strokeWidth="2.5" strokeDasharray="9 7" />
      <path d={path(picked.points)} fill="none" stroke={ACTION} strokeWidth="4" strokeLinejoin="round" />
      <circle cx={picked.center[0]} cy={picked.center[1] - 18} r="6" fill={ACTION} stroke="#fff" strokeWidth="2.5" />
      <Panel x={picked.center[0] + 22} y={picked.center[1] - 104} w={172} h={78}>
        <Text x={picked.center[0] + 40} y={picked.center[1] - 76} size={16} weight={800}>
          Talhão T12
        </Text>
        <Text x={picked.center[0] + 40} y={picked.center[1] - 54} size={13} color={MUTED}>
          18,4 ha, em andamento
        </Text>
      </Panel>
      <Panel x={712} y={372} w={196} h={112} title="Operação no talhão">
        {states.map(([label, color], i) => (
          <g key={label}>
            <rect x={730} y={410 + i * 22} width="14" height="14" rx="3" fill={color} stroke={LINE} />
            <Text x={754} y={422 + i * 22} size={13}>
              {label}
            </Text>
          </g>
        ))}
      </Panel>
      <North x={884} y={90} />
      <Scale x={60} y={462} />
    </>
  )
}

/** Mapping Engine: a folha de mapa pronta e a estrutura de pastas da entrega. */
function Mapping() {
  const cells = parcels(96, 104, 420, 300, 4, 3, 19)
  const tree = [
    [0, 'Entrega', true],
    [1, 'Mapas em PDF', true],
    [2, 'mapa_T01.pdf', false],
    [2, 'mapa_T02.pdf', false],
    [2, 'mapa_T03.pdf', false],
    [1, 'Arquivos geoespaciais', true],
    [2, 'limites', false],
    [2, 'talhoes', false],
    [1, 'Projeto do mapa', true],
  ] as const
  return (
    <>
      <rect x="62" y="38" width="500" height="478" rx="6" fill="#fff" stroke={LINE} />
      <rect x="78" y="54" width="468" height="446" fill="none" stroke={INK} strokeWidth="1.6" />
      <Text x={96} y={86} size={19} weight={800}>
        Mapa de talhões
      </Text>
      {cells.map((c, i) => (
        <g key={i}>
          <path d={path(c.points)} fill={LAND[Math.floor(c.roll * LAND.length)]} stroke={INK} strokeWidth="1" />
          <Text x={c.center[0]} y={c.center[1] + 4} size={12} anchor="middle">
            {String(i + 1).padStart(2, '0')}
          </Text>
        </g>
      ))}
      <path d="M96 330C190 290 240 360 330 310S450 200 516 214" fill="none" stroke={WATER} strokeWidth="7" strokeLinecap="round" />
      <path d="M78 424H546" stroke={INK} />
      <Scale x={96} y={448} />
      {[LAND[0], LAND[2], WATER].map((color, i) => (
        <g key={color}>
          <rect x={286} y={438 + i * 18} width="22" height="11" fill={color} stroke={INK} strokeWidth="0.8" />
          <Text x={316} y={448 + i * 18} size={12}>
            {['Área de cultivo', 'Reserva', 'Curso de água'][i]}
          </Text>
        </g>
      ))}
      <North x={510} y={462} />
      <Panel x={600} y={38} w={322} h={478} title="Estrutura de pastas gerada">
        {tree.map(([depth, name, folder], i) => {
          const x = 620 + depth * 28
          const y = 92 + i * 46
          return (
            <g key={i}>
              {depth > 0 && <path d={`M${x - 16} ${y - 28}V${y}H${x - 3}`} fill="none" stroke={LINE} strokeWidth="1.5" />}
              {folder ? (
                <path d={`M${x} ${y - 11}h9l4 5h13v17H${x}Z`} fill={depth ? blend(ACTION, '#ffffff', 0.72) : ACTION} />
              ) : (
                <path d={`M${x + 3} ${y - 12}h13l6 6v19H${x + 3}Z`} fill="#fff" stroke={MUTED} strokeWidth="1.2" />
              )}
              <Text x={x + 36} y={y + 5} size={folder ? 15 : 14} weight={folder ? 700 : 500} color={folder ? INK : MUTED}>
                {name}
              </Text>
            </g>
          )
        })}
      </Panel>
    </>
  )
}

/** Pluviométrica: faixas de chuva no mapa, indicadores e registros. */
function Rain() {
  const bands = [
    [250, '#e3f1fb'],
    [186, '#bfe0f6'],
    [128, '#8fc6ee'],
    [72, '#4f9edd'],
  ] as const
  const stations = [
    [220, 190, 38],
    [348, 270, 52],
    [452, 164, 21],
    [180, 370, 12],
    [470, 378, 29],
  ]
  const records = [4, 0, 12, 26, 8, 0, 0, 18, 38, 22, 6, 0, 10, 15]
  return (
    <>
      <clipPath id="area">
        <path d={path(blob(326, 276, 292, 3, 0.8, 13))} />
      </clipPath>
      <path d={path(blob(326, 276, 292, 3, 0.8, 13))} fill="#f1f6ee" />
      <g clipPath="url(#area)">
        {bands.map(([r, color], i) => (
          <path key={r} d={smooth(blob(336 - i * 6, 256 + i * 4, r, 11 + i, 0.76))} fill={color} stroke="#3f7fb8" strokeWidth="1" strokeOpacity="0.5" />
        ))}
      </g>
      <path d={path(blob(326, 276, 292, 3, 0.8, 13))} fill="none" stroke={INK} strokeWidth="2" />
      {stations.map(([x, y, mm]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="7" fill={INK} stroke="#fff" strokeWidth="2.5" />
          <rect x={x + 11} y={y - 13} width="58" height="25" rx="12" fill="#fff" stroke={LINE} />
          <Text x={x + 40} y={y + 4} size={13} anchor="middle">
            {mm} mm
          </Text>
        </g>
      ))}
      <North x={74} y={86} />
      <Scale x={60} y={478} />
      <Panel x={650} y={38} w={136} h={104} title="Acumulado">
        <Text x={668} y={112} size={32} weight={800}>
          142
        </Text>
        <Text x={734} y={112} size={14} color={MUTED}>
          mm
        </Text>
      </Panel>
      <Panel x={798} y={38} w={124} h={104} title="Maior em 24h">
        <Text x={816} y={112} size={32} weight={800}>
          38
        </Text>
        <Text x={858} y={112} size={14} color={MUTED}>
          mm
        </Text>
      </Panel>
      <Panel x={650} y={156} w={272} h={208} title="Registros diários (mm)">
        {records.map((v, i) => (
          <rect key={i} x={668 + i * 17} y={338 - v * 3.8 - 2} width="11" height={v * 3.8 + 2} rx="3" fill={v > 20 ? ACTION : blend(ACTION, '#ffffff', 0.55)} />
        ))}
        <path d="M664 340H908" stroke={LINE} />
      </Panel>
      <Panel x={650} y={378} w={272} h={138} title="Chuva no período">
        {bands.map(([, color], i) => (
          <g key={color}>
            <rect x={668} y={418 + i * 22} width="24" height="13" rx="3" fill={color} />
            <Text x={702} y={430 + i * 22} size={13}>
              {['até 30 mm', '30 a 60 mm', '60 a 100 mm', 'acima de 100 mm'][i]}
            </Text>
          </g>
        ))}
      </Panel>
    </>
  )
}

/** EITRIZ!: o reconhecimento, que é o fato documentado do projeto. */
function Eitriz() {
  return (
    <>
      <rect width="960" height="540" fill={INK} />
      {Array.from({ length: 9 }, (_, i) => (
        <circle key={i} cx="760" cy="270" r={60 + i * 42} fill="none" stroke="#fff" strokeOpacity={0.16 - i * 0.015} strokeWidth="2" />
      ))}
      {Array.from({ length: 23 }, (_, i) => {
        const h = 16 + Math.abs(Math.sin(i * 0.9) * 74) * (1 - Math.abs(i - 11) / 14)
        return <rect key={i} x={640 + i * 11} y={270 - h / 2} width="6" height={h} rx="3" fill={i % 5 === 2 ? paints.sun : '#fff'} fillOpacity={i % 5 === 2 ? 1 : 0.85} />
      })}
      <Text x={66} y={236} size={150} weight={800} color={paints.sun}>
        2º lugar
      </Text>
      <Text x={72} y={300} size={34} weight={800} color="#fff">
        Grand Prix SENAI de Inovação
      </Text>
      <Text x={72} y={346} size={34} weight={500} color="#fff">
        2024
      </Text>
      <path d="M72 392H452" stroke="#fff" strokeOpacity="0.25" />
      <Text x={72} y={432} size={19} weight={500} color="#c9c9e4">
        Assistente virtual industrial com inteligência artificial
      </Text>
    </>
  )
}

/** Flight Management: o plano de um levantamento aéreo. */
function Flight() {
  const area: P[] = [
    [196, 96],
    [700, 70],
    [822, 262],
    [706, 452],
    [262, 470],
    [130, 296],
  ]
  const rows = [138, 190, 242, 294, 346, 398]
  const route = rows.flatMap((y, i): P[] => (i % 2 ? [[778, y], [172, y]] : [[172, y], [778, y]]))
  return (
    <>
      {parcels(30, 30, 900, 480, 6, 4, 23).map((c, i) => (
        <path key={i} d={path(c.points)} fill={LAND[Math.floor(c.roll * LAND.length)]} fillOpacity="0.55" stroke="#fff" strokeWidth="3" />
      ))}
      <path d={path(area)} fill={blend(ACTION, '#ffffff', 0.7)} fillOpacity="0.35" stroke={ACTION} strokeWidth="2.5" strokeDasharray="12 7" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={300 + i * 70} y={166} width="86" height="52" fill="#fff" fillOpacity="0.4" stroke={INK} strokeWidth="1.2" />
      ))}
      <path d={path(route, false)} fill="none" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      {rows.map((y, i) => (
        <path key={y} d={i % 2 ? `M470 ${y - 7} 456 ${y} 470 ${y + 7}` : `M500 ${y - 7} 514 ${y} 500 ${y + 7}`} fill="none" stroke={INK} strokeWidth="2.6" />
      ))}
      <g transform="translate(386 190)">
        <path d="M18 0-8-5-6-24-13-25-20-6-30-5-35-14-40-13-37 0-40 13-35 14-30 5-20 6-13 25-6 24-8 5Z" fill={paints.title} stroke="#fff" strokeWidth="2" />
      </g>
      <circle cx="172" cy="138" r="13" fill={ACTION} stroke="#fff" strokeWidth="3" />
      <Text x={172} y={143} size={13} weight={800} color="#fff" anchor="middle">
        P
      </Text>
      <Panel x={52} y={398} w={196} h={112}>
        {[
          ['Área do levantamento', ACTION],
          ['Linhas de voo', INK],
          ['Área fotografada', '#9aa0b5'],
        ].map(([label, color], i) => (
          <g key={label}>
            <rect x={70} y={420 + i * 28} width="20" height="6" rx="3" fill={color} />
            <Text x={100} y={428 + i * 28} size={13}>
              {label}
            </Text>
          </g>
        ))}
      </Panel>
      <North x={884} y={90} />
      <Scale x={780} y={474} />
    </>
  )
}

/** GeoFlow: um fluxo de trabalho organizado em blocos ligados. */
function Flow() {
  const nodes = [
    [70, 214, 'Levantamento', 'Projeto A', ACTION],
    [300, 96, 'Processamento', 'Projeto A', paints.fresh],
    [300, 330, 'Revisão de limites', 'Projeto B', paints.sun],
    [545, 214, 'Geração de mapas', 'Projetos A e B', paints.title],
    [750, 340, 'Entrega', 'Projeto A', ACTION],
  ] as const
  const links = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]] as const
  return (
    <>
      <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.4" fill="#c3c7d8" />
      </pattern>
      <rect width="960" height="540" fill="url(#dots)" />
      {links.map(([a, b]) => {
        const from = [nodes[a][0] + 170, nodes[a][1] + 42]
        const to = [nodes[b][0], nodes[b][1] + 42]
        return <path key={`${a}${b}`} d={`M${from[0]} ${from[1]}C${from[0] + 60} ${from[1]} ${to[0] - 60} ${to[1]} ${to[0]} ${to[1]}`} fill="none" stroke="#8d92aa" strokeWidth="2.2" />
      })}
      {nodes.map(([x, y, title, sub, color]) => (
        <g key={title}>
          <rect x={x} y={y} width="170" height="84" rx="12" fill="#fff" stroke={LINE} />
          <rect x={x + 14} y={y + 16} width="30" height="6" rx="3" fill={color} />
          <Text x={x + 14} y={y + 48} size={15} weight={800}>
            {title}
          </Text>
          <Text x={x + 14} y={y + 69} size={13} color={MUTED}>
            {sub}
          </Text>
          <circle cx={x} cy={y + 42} r="5" fill="#fff" stroke="#8d92aa" strokeWidth="2" />
          <circle cx={x + 170} cy={y + 42} r="5" fill="#fff" stroke="#8d92aa" strokeWidth="2" />
        </g>
      ))}
    </>
  )
}

const visuals: Record<string, { art: () => ReactNode; alt: string; note: string }> = {
  nexa: { art: Nexa, alt: 'Mapa de talhões com a situação das operações', note: 'Demonstração com dados fictícios' },
  'mapping-engine': { art: Mapping, alt: 'Folha de mapa gerada e a árvore de pastas da entrega', note: 'Demonstração com dados fictícios' },
  pluviometrica: { art: Rain, alt: 'Mapa de faixas de chuva com estações, indicadores e registros diários', note: 'Demonstração com dados fictícios' },
  eitriz: { art: Eitriz, alt: '2º lugar no Grand Prix SENAI de Inovação 2024', note: '' },
  flight: { art: Flight, alt: 'Plano de voo sobre a área de um levantamento aéreo', note: 'Demonstração com dados fictícios' },
  geoflow: { art: Flow, alt: 'Fluxo de trabalho com etapas ligadas', note: 'Demonstração com dados fictícios' },
}

export function ProjectVisual({ project }: { project: Project }) {
  const image = project.images?.[0]
  if (image) return <img className={styles.visual} src={image.src} alt={image.alt} />
  const visual = visuals[project.id]
  if (!visual) return <span className={styles.visual} />
  const Art = visual.art
  return (
    <figure className={styles.figure}>
      <svg className={styles.visual} viewBox="0 0 960 540" preserveAspectRatio="xMidYMid meet" role="img" aria-label={visual.alt}>
        <Art />
      </svg>
      {visual.note && <figcaption className={styles.note}>{visual.note}</figcaption>}
    </figure>
  )
}
