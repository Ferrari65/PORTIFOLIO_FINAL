/**
 * Revelação com a frente irregular de uma pincelada, em vez de um corte reto.
 * Use `paintFront(-8, dir)` como início e `paintFront(104, dir)` como fim.
 */
const JAG = [0, 5, 1, 7, 2, 6, 0, 4]

export function paintFront(at: number, direction: 'right' | 'left' | 'down' = 'right') {
  const n = JAG.length - 1
  const points = JAG.map((j, i) => {
    // um pouco além da caixa nas laterais da frente (hastes e arabescos)
    const along = -30 + (i / n) * 160
    if (direction === 'right') return `${at - j}% ${along}%`
    if (direction === 'left') return `${100 - at + j}% ${100 - along}%`
    return `${100 - along}% ${at - j}%`
  })
  const back = direction === 'right' ? ['-30% 130%', '-30% -30%'] : direction === 'left' ? ['130% -30%', '130% 130%'] : ['-30% -30%', '130% -30%']
  return { clipPath: `polygon(${[...points, ...back].join(', ')})` }
}
