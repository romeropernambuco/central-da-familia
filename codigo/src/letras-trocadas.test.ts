// @ts-expect-error Node usado somente no teste
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// Guarda contra texto salvo na codificação errada: cada letra com acento vira duas letras estranhas na tela.
// Em 22/11/2026 a ficha das aplicações foi publicada assim e ficou um mês no ar sem ninguém notar.
const fontes = import.meta.glob<string>('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
// fora de src, o que a pessoa também lê: a página de entrada e o nome do app no celular
const FORA_DE_SRC = ['index.html', 'public/manifest.webmanifest']

// As marcas do defeito vão escritas por código, para este arquivo não carregar o próprio defeito:
// 1) "A com til" seguido de um sinal (em português ele só é seguido de letra, como em NÃO);
// 2) "A com circunflexo" maiúsculo seguido de um sinal;
// 3) "a com circunflexo" minúsculo seguido de um sinal: é o que sobra de aspas curvas, travessão, setas e do
//    sinal de menos;
// 4) o começo do que sobra de um emoji.
const SINAL =
  '\\u0080-\\u00BF\\u0152\\u0153\\u0160\\u0161\\u0178\\u017D\\u017E\\u0192\\u02C6\\u02DC\\u2013-\\u203A\\u20AC\\u2122'
const TROCADA = new RegExp(`[\\u00C3\\u00E2][${SINAL}]|\\u00C2[\\u00A0-\\u00BF]|\\u00F0[\\u0178\\u009F]`)

it('nenhum arquivo do app tem letra trocada no lugar de acento', () => {
  // se a busca não achar os arquivos, o teste falha em vez de passar sem ter lido nada
  expect(fontes['./componentes/FichaAplicacao.tsx']).toBeTruthy()
  const deFora = FORA_DE_SRC.map((arquivo): [string, string] => [arquivo, readFileSync(arquivo, 'utf8') as string])
  const textos = Object.entries(fontes).concat(deFora)
  const achados: string[] = []
  for (const [arquivo, fonte] of textos)
    fonte.split('\n').forEach((linha, i) => {
      if (TROCADA.test(linha)) achados.push(`${arquivo}:${i + 1}`)
    })
  expect(achados).toEqual([])
})

it('a guarda pega o defeito e deixa passar o português certo', () => {
  // refaz o defeito dos dois jeitos em que ele acontece: grava certo e lê na codificação errada
  const bytes = (certo: string) => new TextEncoder().encode(certo)
  const comoWindows = (certo: string) => new TextDecoder('latin1').decode(bytes(certo))
  const comoLatin1 = (certo: string) => Array.from(bytes(certo), b => String.fromCharCode(b)).join('')
  const certos = [
    'Proteção',
    'não paga',
    'Por quê?',
    'até',
    'família',
    'À vista',
    'SÃO',
    'ÚLTIMO',
    '“aspas”',
    'de janeiro — a março',
    'e depois…',
    '▲ subiu',
    '▼ caiu',
    '− R$ 10',
    'ir → voltar',
    '1º · 2ª',
    '🙂',
  ]
  for (const certo of certos) {
    expect(TROCADA.test(comoWindows(certo)), certo).toBe(true)
    expect(TROCADA.test(comoLatin1(certo)), certo).toBe(true)
    expect(TROCADA.test(certo), certo).toBe(false)
  }
  for (const certo of ['NÃO', 'SÃO PAULO', 'AÇÃO', 'CÂMERA', 'câmera lenta', 'até R$ 250 mil — por banco', 'você'])
    expect(TROCADA.test(certo), certo).toBe(false)
})
