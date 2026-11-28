import type { JSX } from 'react'
import type { ToolId } from '../atelier/engine/types'

/** Small drawings of each instrument, 32×32, stroked in currentColor. */
const glyphs: Partial<Record<ToolId, JSX.Element>> = {
  brush: (
    <>
      <path d="M24 4 L14 16" strokeWidth="2.4" />
      <path d="M14.5 15.5 l2 2" strokeWidth="3.4" />
      <path d="M13.5 17 C 9 19, 6 24, 5 28 C 9 27, 13 24, 15.5 19.5 Z" fill="var(--glyph-pig)" />
    </>
  ),
  oil: (
    <>
      <path d="M25 3 L17 13" strokeWidth="2.4" />
      <path d="M14 12 l6 4 -2.5 3 -6 -4 Z" fill="currentColor" stroke="none" />
      <path d="M11.5 15 C 8 18, 5 22, 4 27 L 10 29 C 12 24, 14 21, 17.5 19 Z" fill="var(--glyph-pig)" />
      <path d="M7 27 l3 -7 M9.5 28 l2.5 -6" strokeWidth="0.8" />
    </>
  ),
  watercolor: (
    <>
      <path d="M25 3 L18 12" strokeWidth="2" />
      <path d="M17 11 C 11 12, 5 19, 6 26 C 13 27, 20 21, 21 15 Z" fill="var(--glyph-pig)" opacity="0.75" />
      <circle cx="9" cy="28" r="1.6" fill="var(--glyph-pig)" stroke="none" opacity="0.6" />
    </>
  ),
  pencil: (
    <>
      <path d="M25 4 L28 7 L11 24 L8 21 Z" />
      <path d="M8 21 L5 27 L11 24" fill="var(--glyph-pig)" />
      <path d="M22 7 l3 3" />
    </>
  ),
  graphite: (
    <>
      <path d="M22 4 L28 10 L13 25 L7 19 Z" fill="currentColor" opacity="0.18" />
      <path d="M22 4 L28 10 L13 25 L7 19 Z" />
      <path d="M7 19 L4 28 L13 25" />
    </>
  ),
  charcoal: (
    <>
      <path d="M23 4 L28 8 L26 11 L14 24 L8 20 L19 7 Z" fill="currentColor" />
      <path d="M8 20 L5 27 L9 28 L14 24" fill="currentColor" opacity="0.5" />
    </>
  ),
  marker: (
    <>
      <path d="M21 3 L29 11 L15 25 L7 17 Z" />
      <path d="M7 17 L4 25 L7 28 L15 25" fill="var(--glyph-pig)" />
      <path d="M17 7 l8 8" />
    </>
  ),
  spray: (
    <>
      <rect x="15" y="10" width="10" height="19" rx="2" />
      <path d="M18 10 V 6 H 22 V 10" />
      <circle cx="10" cy="7" r="1.1" fill="var(--glyph-pig)" stroke="none" />
      <circle cx="6" cy="10" r="1.3" fill="var(--glyph-pig)" stroke="none" />
      <circle cx="9" cy="13" r="0.9" fill="var(--glyph-pig)" stroke="none" />
      <circle cx="4" cy="5" r="0.8" fill="var(--glyph-pig)" stroke="none" />
    </>
  ),
  eraser: (
    <>
      <path d="M18 5 L28 15 L16 27 L9 27 L4 22 Z" />
      <path d="M11 12 L21 22" />
      <path d="M9 27 H 28" strokeDasharray="2 3" />
    </>
  ),
  flow: (
    <>
      <path d="M3 10 C 10 4, 16 16, 29 8" />
      <path d="M3 17 C 10 11, 17 23, 29 15" />
      <path d="M3 24 C 10 18, 18 30, 29 22" stroke="var(--glyph-pig)" />
    </>
  ),
  branch: (
    <>
      <path d="M16 29 V 18 M16 18 L 9 10 M16 18 L 23 9 M9 10 L 5 6 M9 10 L 11 4 M23 9 L 20 4 M23 9 L 28 7" />
      <circle cx="5" cy="6" r="1.4" fill="var(--glyph-pig)" stroke="none" />
      <circle cx="28" cy="7" r="1.4" fill="var(--glyph-pig)" stroke="none" />
    </>
  ),
  contours: (
    <>
      <path d="M16 6 C 24 5, 28 12, 26 18 C 24 25, 12 27, 7 21 C 3 15, 8 7, 16 6 Z" />
      <path d="M16 11 C 21 10, 23 14, 21 18 C 19 21, 12 21, 11 17 C 10 13, 12 11, 16 11 Z" />
      <circle cx="16" cy="15" r="1.6" fill="var(--glyph-pig)" stroke="none" />
    </>
  ),
}

export function ToolGlyph({ tool }: { tool: ToolId }) {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {glyphs[tool]}
    </svg>
  )
}
