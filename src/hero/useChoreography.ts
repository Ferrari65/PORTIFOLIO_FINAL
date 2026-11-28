import { useLayoutEffect, type RefObject } from 'react'
import { gsap, ScrollTrigger } from '../motion/scroll'

/**
 * Entrada (menos de 2 s, sem bloquear cliques) e coreografia do scroll.
 * Com movimento reduzido nada disto roda: a composição fica colorida e parada.
 */
export function useChoreography(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = root.current!
    const mm = gsap.matchMedia(el)
    const q = (name: string) => el.querySelectorAll(`[data-fx="${name}"]`)
    const enter = (name: string) => el.querySelectorAll(`[data-enter="${name}"]`)
    const hidden = { clipPath: 'inset(-20% 100% -20% -5%)' }
    const shown = { clipPath: 'inset(-20% -5% -20% -5%)' }

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      if (window.scrollY > 40) return
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .fromTo(enter('easel'), { y: -46, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'back.out(1.4)' }, 0)
        .fromTo(enter('name'), hidden, { ...shown, duration: 0.8, ease: 'power2.inOut', clearProps: 'clipPath' }, 0.15)
        .fromTo(enter('underline'), hidden, { ...shown, duration: 0.6, ease: 'power2.inOut', clearProps: 'clipPath' }, 0.6)
        .fromTo(enter('text'), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.09 }, 0.8)
        .fromTo(enter('props'), { y: 36, opacity: 0, rotate: 1.5 }, { y: 0, opacity: 1, rotate: 0, duration: 0.8, ease: 'back.out(1.7)' }, 0.9)
        .fromTo(enter('dock'), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5 }, 1.2)
    })

    // computador: seção fixada por duas alturas de tela, reversível
    mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: el, start: 'top top', end: '+=200%', pin: true, scrub: 0.6, anticipatePin: 1 },
      })
      tl.fromTo(q('gray'), { opacity: 0.74 }, { opacity: 0, duration: 0.55 }, 0.15)
        // 0–20%: a mancha ultramar nasce atrás do cavalete
        .fromTo(q('stain'), { scale: 0.25, opacity: 0, rotate: -30 }, { scale: 1, opacity: 1, rotate: 0, duration: 0.2, ease: 'power2.out' }, 0)
        // 20–45%: terracota e ocre cruzam em profundidades diferentes; os tubos se abrem
        .fromTo(q('terracotta'), hidden, { ...shown, duration: 0.2 }, 0.2)
        .fromTo(q('terracotta'), { xPercent: -7, yPercent: 8 }, { xPercent: 3, yPercent: -4, duration: 0.8 }, 0.2)
        .fromTo(q('ochre'), hidden, { ...shown, duration: 0.18 }, 0.27)
        .fromTo(q('ochre'), { xPercent: 12, yPercent: -18 }, { xPercent: -6, yPercent: 12, duration: 0.73 }, 0.27)
        .fromTo(q('squeeze-0'), hidden, { ...shown, duration: 0.14 }, 0.22)
        .fromTo(q('squeeze-1'), hidden, { ...shown, duration: 0.14 }, 0.3)
        // 45–70%: sálvia completa a paleta; respingos; a câmera se aproxima
        .fromTo(q('squeeze-2'), hidden, { ...shown, duration: 0.14 }, 0.45)
        .fromTo(q('sage'), { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 0.92, duration: 0.22, ease: 'power2.out' }, 0.46)
        .fromTo(q('spatter'), { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.18 }, 0.5)
        .fromTo(q('camera'), { scale: 1 }, { scale: 1.1, duration: 0.55, ease: 'power1.inOut' }, 0.45)
        // 70–100%: uma grande pincelada sai da tela rumo a "Sobre"
        .fromTo(q('bridge'), { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.3, ease: 'power1.in' }, 0.7)
        .to({}, { duration: 0.001 }, 1)
    })

    // celular e tablet: sem fixar; as tintas surgem enquanto a tela inicial passa
    mm.add('(max-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom 55%', scrub: 0.4 } })
      tl.fromTo(q('stain'), { scale: 0.5, opacity: 0.3 }, { scale: 1, opacity: 1, duration: 0.3 }, 0)
        .fromTo(q('terracotta'), hidden, { ...shown, duration: 0.35 }, 0.1)
        .fromTo(q('ochre'), hidden, { ...shown, duration: 0.35 }, 0.25)
        .fromTo([q('squeeze-0'), q('squeeze-1'), q('squeeze-2')].flatMap((n) => [...n]), hidden, { ...shown, duration: 0.25, stagger: 0.08 }, 0.15)
        .fromTo(q('sage'), { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 0.92, duration: 0.3 }, 0.4)
        .fromTo(q('spatter'), { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.5)
        .fromTo(q('bridge'), { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.35 }, 0.65)
    })

    document.fonts.ready.then(() => ScrollTrigger.refresh())
    return () => mm.revert()
  }, [root])
}
