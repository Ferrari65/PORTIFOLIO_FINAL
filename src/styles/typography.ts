/**
 * Conjuntos de fontes. `?fonte=a…d` troca ao vivo para comparar; para fixar outra,
 * mude DEFAULT_FONT e o link de fontes em index.html.
 */
interface FontSet {
  name: string
  /** folha do Google Fonts; a padrão já vem no index.html */
  href: string
  display: string
  text: string
  weight: string
  tracking: string
  leading: string
  nameSize: string
  wordmark: string
}

const google = (query: string) => `https://fonts.googleapis.com/css2?${query}&display=swap`

export const fonts: Record<string, FontSet> = {
  a: {
    name: 'Fredoka',
    href: google('family=Fredoka:wght@300..700&family=Nunito:wght@300..800'),
    display: "'Fredoka', sans-serif",
    text: "'Nunito', system-ui, sans-serif",
    weight: '600',
    tracking: '-0.012em',
    leading: '0.94',
    nameSize: 'clamp(4rem, 8.6vw, 8.4rem)',
    wordmark: 'clamp(2.7rem, 12.2vw, 12rem)',
  },
  b: {
    name: 'Baloo 2',
    href: google('family=Baloo+2:wght@400..800&family=Nunito:wght@300..800'),
    display: "'Baloo 2', sans-serif",
    text: "'Nunito', system-ui, sans-serif",
    weight: '800',
    tracking: '-0.015em',
    leading: '0.98',
    nameSize: 'clamp(4rem, 8.6vw, 8.4rem)',
    wordmark: 'clamp(2.7rem, 12vw, 11.8rem)',
  },
  c: {
    name: 'Sora',
    href: google('family=Sora:wght@300..800&family=Manrope:wght@300..800'),
    display: "'Sora', sans-serif",
    text: "'Manrope', system-ui, sans-serif",
    weight: '700',
    tracking: '-0.045em',
    leading: '0.98',
    nameSize: 'clamp(3.6rem, 7.6vw, 7.4rem)',
    wordmark: 'clamp(2.3rem, 10.4vw, 10.2rem)',
  },
  d: {
    name: 'Gabarito',
    href: google('family=Gabarito:wght@400..900&family=Figtree:wght@300..700'),
    display: "'Gabarito', sans-serif",
    text: "'Figtree', system-ui, sans-serif",
    weight: '800',
    tracking: '-0.025em',
    leading: '0.94',
    nameSize: 'clamp(4rem, 8.6vw, 8.4rem)',
    wordmark: 'clamp(2.7rem, 12.2vw, 12rem)',
  },
}

const DEFAULT_FONT = 'a'

export function applyTypography() {
  const asked = new URLSearchParams(window.location.search).get('fonte')?.toLowerCase()
  const id = asked && fonts[asked] ? asked : DEFAULT_FONT
  const set = fonts[id]
  if (id !== DEFAULT_FONT) {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = set.href
    document.head.appendChild(link)
  }
  const vars: Record<string, string> = {
    '--font-display': set.display,
    '--font-text': set.text,
    '--display-weight': set.weight,
    '--display-tracking': set.tracking,
    '--name-leading': set.leading,
    '--name-size': set.nameSize,
    '--wordmark-size': set.wordmark,
  }
  for (const [name, value] of Object.entries(vars)) document.documentElement.style.setProperty(name, value)
  return id
}
