import { describe, expect, it } from 'vitest'
// @ts-expect-error: testes executados em Node; o projeto não inclui @types/node.
import { readFileSync } from 'node:fs'

/**
 * Erro apontado pelo dono (25/12): no seletor "De quem é o orçamento", os nomes ficavam comprimidos e
 * quebravam em várias linhas. A causa era dividir a largura em fatias iguais (grade com colunas de mínimo 0)
 * e deixar o nome quebrar em qualquer letra. A prova na tela real fica em testes/seletor-orcamento.cjs.
 */
const css = ['meu-orcamento.css', 'meu-orcamento-v3.css']
  .map(a => readFileSync('src/telas/meu-orcamento/' + a, 'utf8') as string)
  .join('\n')
const regras = (seletor: RegExp): string =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(m => seletor.test(m[1]))
    .map(m => m[2])
    .join(';')

describe('seletor de quem é o orçamento', () => {
  it('não fatia a largura em colunas iguais que espremem o nome', () => {
    const grupo = regras(/>\s*\.pills\s*$/)
    expect(grupo).toMatch(/flex-wrap:\s*wrap/)
    expect(grupo).not.toMatch(/minmax\(\s*0/)
  })
  it('o botão não encolhe abaixo do nome inteiro', () => {
    expect(regras(/>\s*\.pills\s+\.pill\s*$/)).not.toMatch(/min-inline-size:\s*0|min-width:\s*0/)
  })
  it('o nome não quebra letra por letra', () => {
    const nome = regras(/\.pill-nome\s*$/)
    expect(nome).not.toMatch(/overflow-wrap:\s*anywhere|word-break:\s*break-all/)
  })
})
