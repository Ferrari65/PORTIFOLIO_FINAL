/** Todo o conteúdo do site. Campos vazios não aparecem. */

export const profile = {
  firstName: 'Yasmin',
  lastName: 'Ferrari',
  title: 'Desenvolvedora de Software',
  areas: 'Geotecnologia, Dados e Automação',
  intro: 'Desenvolvo soluções que unem programação, inteligência geoespacial e automação para resolver problemas reais.',
  invitation: 'Esta tela é sua. Faça sua pincelada.',
  links: {
    github: 'https://github.com/Ferrari65',
    linkedin: '',
    email: '',
    cv: '', // ex.: '/curriculo.pdf' (arquivo em public/)
  },
}

export const menu = [
  { id: 'inicio', label: 'Início' },
  { id: 'sobre', label: 'Sobre' },
  { id: 'projetos', label: 'Projetos' },
  { id: 'competencias', label: 'Competências' },
  { id: 'trajetoria', label: 'Trajetória' },
  { id: 'contato', label: 'Contato' },
]

export const about = {
  paragraphs: [
    'Sou estudante de Análise e Desenvolvimento de Sistemas na UNINTER e atuo com tecnologia aplicada à geoagricultura na Usina Alta Mogiana.',
    'Desenvolvo automações, integrações de sistemas, processamento de dados geoespaciais, plataformas web, dashboards e geração automatizada de mapas.',
    'Estudo inteligência artificial aplicada ao desenvolvimento de software e a sistemas geográficos. Fora do código, me inspiro em arte, literatura e composição visual.',
  ],
  quote: 'Não me interessa apenas compreender como uma tecnologia funciona, mas descobrir o que pode ser construído a partir dela.',
}

export interface Project {
  id: string
  title: string
  summary: string
  stack: string[]
  /** false: aparece na lista compacta */
  featured: boolean
  /** preencha quando tiver: só o que tiver texto aparece no detalhe */
  status?: string
  problem?: string
  solution?: string
  contribution?: string
  result?: string
  images?: { src: string; alt: string }[]
}

export const projects: Project[] = [
  {
    id: 'nexa',
    title: 'NEXA',
    summary: 'Inteligência geoespacial para gestão de operações agrícolas, integração de dados e automação cartográfica.',
    stack: ['Python', 'Oracle', 'GIS', 'Web'],
    featured: true,
    status: 'Em desenvolvimento',
  },
  {
    id: 'mapping-engine',
    title: 'Automated Mapping Engine',
    summary: 'Geração automatizada de mapas em PDF, arquivos geoespaciais e estruturas de pastas.',
    stack: ['Python', 'ArcPy', 'Oracle', 'GIS'],
    featured: true,
    status: 'Em desenvolvimento',
  },
  {
    id: 'pluviometrica',
    title: 'Inteligência Pluviométrica',
    summary: 'Monitoramento meteorológico com indicadores, mapas interativos e registros de chuva.',
    stack: ['GIS', 'Dados', 'Web'],
    featured: true,
    status: 'Em desenvolvimento',
  },
  {
    id: 'eitriz',
    title: 'EITRIZ!',
    summary: 'Assistente virtual industrial com inteligência artificial para a Indústria 4.0.',
    stack: ['Inteligência artificial', 'Indústria 4.0'],
    featured: true,
    result: '2º lugar no Grand Prix SENAI de Inovação 2024.',
  },
  {
    id: 'flight',
    title: 'Flight Management System',
    summary: 'Gerenciamento de levantamentos aéreos.',
    stack: ['GIS', 'Automação', 'Web'],
    featured: false,
  },
  {
    id: 'geoflow',
    title: 'GeoFlow',
    summary: 'Organização visual de projetos e workflows.',
    stack: ['React Flow'],
    featured: false,
  },
]

export const skills = [
  {
    id: 'work',
    title: 'Uso no trabalho',
    items: ['Python', 'SQL', 'Oracle Database', 'JavaScript', 'APIs', 'ArcGIS Pro', 'ArcPy', 'QGIS', 'Geoprocessamento', 'Automação'],
  },
  {
    id: 'other',
    title: 'Outros conhecimentos',
    items: ['HTML', 'CSS', 'Git', 'GitHub', 'VS Code', 'Excel', 'Power Query', 'ETL', 'Visualização de dados', 'n8n', 'Power Automate', 'Power Apps', 'React Flow', 'Claude Code'],
  },
  {
    id: 'study',
    title: 'Em estudo',
    items: ['LLMs', 'Agentes de IA', 'MCP', 'Agent Skills', 'Context Engineering', 'Prompt Engineering', 'Orquestração de workflows'],
  },
]

export const journey = [
  { title: 'Usina Alta Mogiana', text: 'Tecnologia aplicada à geoagricultura.' },
  { title: 'UNINTER', text: 'Análise e Desenvolvimento de Sistemas, em andamento.' },
  { title: '2024: 2º lugar no Grand Prix SENAI de Inovação', text: 'Projeto EITRIZ!.' },
  {
    title: 'Formação complementar',
    text: 'Full Stack, computação em nuvem, cibersegurança, metodologias ágeis, gestão de projetos, inteligência artificial e automação.',
  },
  { title: 'Estudos atuais', text: 'IA aplicada a sistemas geográficos, com atenção a segurança, privacidade e execução local.' },
]

/** { title, issuer, year, url } — a lista aparece na trajetória quando houver itens. */
export const certificates: { title: string; issuer: string; year?: string; url?: string }[] = []
