import { useLayoutEffect, type RefObject } from 'react'
import { gsap, ScrollTrigger } from '../motion/scroll'
import type { Reveal } from '../materials/reveal'
import { onReveal } from '../splash/signal'
import { titleChars } from '../motion/split'
import { paintFront } from '../motion/wipe'

/**
 * Entrada (menos de 2 s, sem bloquear cliques) e coreografia do scroll.
 * Com movimento reduzido nada disto roda: a composição fica colorida e parada.
 */
export function useChoreography(root: RefObject<HTMLElement | null>, reveal: Reveal) {
  useLayoutEffect(() => {
    const el = root.current!
    const mm = gsap.matchMedia(el)
    const q = (name: string) => el.querySelectorAll(`[data-fx="${name}"]`)
    const enter = (name: string) => el.querySelectorAll(`[data-enter="${name}"]`)
    const hidden = { clipPath: 'inset(-20% 100% -20% -5%)' }
    const shown = { clipPath: 'inset(-20% -5% -20% -5%)' }

    mm.add('(prefers-reduced-motion: reduce)', () => {
      reveal.complete()
      reveal.setSqueeze(1)
    })

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      if (window.scrollY > 40) return
      let entrance: gsap.core.Timeline | null = null
      // a página abre legível; quando a tinta escorre (ou já, sem balde), tudo salta no lugar.
      // A linha do tempo nasce nesse instante para os estados iniciais ficarem escondidos pela tinta.
      const off = onReveal(() => {
        entrance = gsap
          .timeline({ defaults: { ease: 'power3.out' } })
          .fromTo(enter('easel'), { y: -46, opacity: 0.001 }, { y: 0, opacity: 1, duration: 0.8, ease: 'back.out(1.4)' }, 0)
          // as letras do nome saltam como num desenho animado
          .from(titleChars(enter('name')[0]), { yPercent: 122, rotate: 14, duration: 0.9, ease: 'back.out(1.8)', stagger: 0.04 }, 0.05)
          .fromTo(enter('underline'), hidden, { ...shown, duration: 0.55, ease: 'power2.inOut', clearProps: 'clipPath' }, 0.45)
          .fromTo(enter('text'), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06 }, 0.55)
          .fromTo(enter('dock'), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4 }, 0.8)
      })
      return () => {
        off()
        entrance?.kill()
      }
    })

    // computador: seção fixada por duas alturas de tela, reversível
    mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
      const paint = { p: 0 }
      const tubes = { k: 0 }
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: el, start: 'top top', end: '+=200%', pin: true, scrub: 0.6, anticipatePin: 1 },
      })
      // as pinceladas largas pintam o ateliê enquanto as outras tintas chegam
      tl.fromTo(paint, { p: 0 }, { p: 1, duration: 0.46, onUpdate: () => reveal.setScroll(paint.p) }, 0.05)
        // 0–20%: a mancha ultramar nasce atrás do cavalete
        .fromTo(q('stain'), { scale: 0.25, opacity: 0, rotate: -30 }, { scale: 1, opacity: 1, rotate: 0, duration: 0.2, ease: 'power2.out' }, 0)
        // 20–45%: terracota e ocre cruzam em profundidades diferentes; os tubos se abrem
        .fromTo(q('terracotta'), hidden, { ...shown, duration: 0.2 }, 0.2)
        .fromTo(q('terracotta'), { xPercent: -7, yPercent: 8 }, { xPercent: 3, yPercent: -4, duration: 0.8 }, 0.2)
        .fromTo(q('ochre'), hidden, { ...shown, duration: 0.18 }, 0.27)
        .fromTo(q('ochre'), { xPercent: 12, yPercent: -18 }, { xPercent: -6, yPercent: 12, duration: 0.73 }, 0.27)
        .fromTo(tubes, { k: 0 }, { k: 1, duration: 0.42, onUpdate: () => reveal.setSqueeze(tubes.k) }, 0.22)
        // 45–70%: sálvia completa a paleta; respingos; a câmera se aproxima
        .fromTo(q('sage'), { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 0.92, duration: 0.22, ease: 'power2.out' }, 0.46)
        .fromTo(q('spatter'), { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.18 }, 0.5)
        .fromTo(q('camera'), { scale: 1 }, { scale: 1.1, duration: 0.55, ease: 'power1.inOut' }, 0.45)
        // 70–100%: uma grande pincelada sai da tela rumo a "Sobre"
        .fromTo(q('bridge'), paintFront(-8, 'left'), { ...paintFront(110, 'left'), duration: 0.3, ease: 'power1.in' }, 0.7)
        .to({}, { duration: 0.001 }, 1)
    })

    // celular e tablet: sem fixar; as tintas surgem enquanto a tela inicial passa
    mm.add('(max-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const tubes = { k: 0 }
      ScrollTrigger.create({ trigger: el, start: 'top top', end: '+=360', onUpdate: (s) => reveal.setScroll(s.progress) })
      const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom 55%', scrub: 0.4 } })
      tl.fromTo(q('stain'), { scale: 0.5, opacity: 0.3 }, { scale: 1, opacity: 1, duration: 0.3 }, 0)
        .fromTo(q('terracotta'), hidden, { ...shown, duration: 0.35 }, 0.1)
        .fromTo(q('ochre'), hidden, { ...shown, duration: 0.35 }, 0.25)
        .fromTo(tubes, { k: 0 }, { k: 1, duration: 0.4, onUpdate: () => reveal.setSqueeze(tubes.k) }, 0.15)
        .fromTo(q('sage'), { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 0.92, duration: 0.3 }, 0.4)
        .fromTo(q('spatter'), { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.5)
        .fromTo(q('bridge'), paintFront(-8, 'left'), { ...paintFront(110, 'left'), duration: 0.35 }, 0.65)
    })

    document.fonts.ready.then(() => ScrollTrigger.refresh())
    return () => mm.revert()
  }, [root, reveal])
}
