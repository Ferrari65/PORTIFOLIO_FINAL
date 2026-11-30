import type { AnchorHTMLAttributes, ButtonHTMLAttributes, PointerEvent } from 'react'
import { hasFinePointer, prefersReducedMotion } from '../motion/prefs'
import styles from './Button.module.css'

/** 'right' é o convite (inclinada, endireita no hover); 'forward' e 'left' são passos de uma sequência. */
export type ButtonIcon = 'right' | 'forward' | 'left' | 'down' | 'external' | 'brush' | 'none'

interface Look {
  variant?: 'primary' | 'outline'
  size?: 'md' | 'sm'
  icon?: ButtonIcon
  children: string
}

type Props = Look & (({ href: string } & AnchorHTMLAttributes<HTMLAnchorElement>) | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>))

const paths: Record<Exclude<ButtonIcon, 'none'>, string> = {
  right: 'M2.5 8h11M9.5 4l4 4-4 4',
  forward: 'M2.5 8h11M9.5 4l4 4-4 4',
  left: 'M13.5 8h-11M6.5 4l-4 4 4 4',
  down: 'M8 2.5v9M4 8l4 4 4-4M3 14h10',
  external: 'M4.5 11.5l7-7M5.5 4.5h6v6',
  brush: 'M13.5 2.5L7.8 8.2M9.3 9.7L7.8 8.2 6.3 6.7M6.3 6.7c-2.4.2-3 1.8-3.3 3.4-.2 1-.7 1.8-1.5 2.4 1.2.9 4 1.3 5.8-.3 1.1-1 1.6-2 2-2.5z',
}

/**
 * Botão da casa: a tinta preenche a partir de onde o ponteiro entra (e recua para onde sai),
 * o rótulo rola e o botão é levemente atraído pelo mouse.
 */
export function Button({ variant = 'primary', size = 'md', icon = 'right', children, className = '', ...rest }: Props) {
  const follow = (e: PointerEvent<HTMLElement>, pull: boolean) => {
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    el.style.setProperty('--x', `${e.clientX - r.left}px`)
    el.style.setProperty('--y', `${e.clientY - r.top}px`)
    const magnet = pull && hasFinePointer() && !prefersReducedMotion()
    const clamp = (v: number) => Math.max(-7, Math.min(7, v))
    el.style.setProperty('--mx', magnet ? `${clamp((e.clientX - r.left - r.width / 2) * 0.16)}px` : '0px')
    el.style.setProperty('--my', magnet ? `${clamp((e.clientY - r.top - r.height / 2) * 0.28)}px` : '0px')
  }
  const shared = {
    className: `${styles.btn} ${styles[variant]} ${styles[size]} ${icon === 'none' ? styles.plain : ''} ${className}`,
    onPointerEnter: (e: PointerEvent<HTMLElement>) => follow(e, true),
    onPointerMove: (e: PointerEvent<HTMLElement>) => follow(e, true),
    onPointerLeave: (e: PointerEvent<HTMLElement>) => follow(e, false),
  }
  const content = (
    <>
      <span className={styles.fill} aria-hidden="true" />
      <span className={styles.label}>
        <span>{children}</span>
        <span aria-hidden="true">{children}</span>
      </span>
      {icon !== 'none' && (
        <span className={`${styles.icon} ${styles[`icon-${icon}`]}`} aria-hidden="true">
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d={paths[icon]} />
          </svg>
        </span>
      )}
    </>
  )

  if (rest.href !== undefined)
    return (
      <a {...(rest as AnchorHTMLAttributes<HTMLAnchorElement>)} {...shared}>
        {content}
      </a>
    )
  return (
    <button type="button" {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)} {...shared}>
      {content}
    </button>
  )
}
