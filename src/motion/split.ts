/** Revelações tipográficas com SplitText: letras e linhas sobem de trás de uma máscara. */
import { SplitText } from 'gsap/SplitText'
import { gsap } from './scroll'

gsap.registerPlugin(SplitText)

const splitWords = (el: Element) => SplitText.create(el, { type: 'words,chars', mask: 'words', wordsClass: 'split-word' })

/** Título que sobe letra a letra quando entra na tela (e volta ao subir a página). */
export function revealTitle(el: Element, start = 'top 86%') {
  const split = splitWords(el)
  return gsap.from(split.chars, {
    yPercent: 120,
    rotate: 9,
    duration: 1,
    ease: 'expo.out',
    stagger: 0.032,
    scrollTrigger: { trigger: el, start, toggleActions: 'play none none reverse' },
  })
}

/** Letras de um título para uma linha do tempo própria. */
export const titleChars = (el: Element) => splitWords(el).chars

/** Parágrafo que sobe linha a linha; refaz a divisão se a largura ou a fonte mudarem. */
export function revealLines(el: Element, start = 'top 82%') {
  SplitText.create(el, {
    type: 'lines',
    mask: 'lines',
    linesClass: 'split-line',
    autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.lines, {
        yPercent: 110,
        duration: 1.1,
        ease: 'expo.out',
        stagger: 0.09,
        scrollTrigger: { trigger: el, start, toggleActions: 'play none none reverse' },
      }),
  })
}
