import { expect, it } from 'vitest'
// @ts-expect-error: testes executados em Node; o projeto não inclui @types/node.
import { readFileSync } from 'node:fs'

/** Três defeitos de visual apontados em 25/12 na tela Meu orçamento, para não voltarem. */
const css = readFileSync('src/telas/meu-orcamento/meu-orcamento-v3.css', 'utf8') as string
const regra = (seletor: string): string =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(m => m[1].trim().endsWith(seletor))
    .map(m => m[2])
    .join(';')

it('o pote da sobra anotada não estica: quando a largura muda, a altura acompanha', () => {
  expect(regra('.orc-pote3d')).toMatch(/inline-size:\s*84px;\s*block-size:\s*auto/)
})
it('no computador, sem o cartão da semana, os cartões de baixo ocupam a linha toda', () => {
  expect(regra('.tela-larga:not(:has(#oRitmo)) :is(#oOnde, #oRepete, #oCompras)')).toMatch(/grid-column:\s*span 3/)
})
it('as bolinhas das compras que se repetem ficam na linha de baixo, junto do "3 vezes"', () => {
  expect(regra('.repete-lista .m .repete-vezes')).toMatch(/grid-row:\s*2/)
  expect(regra('.repete-lista .m b')).toMatch(/grid-column:\s*1 \/ -1/)
})
