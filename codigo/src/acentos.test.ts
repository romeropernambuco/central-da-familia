import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// 19/12: a ficha das aplicações (Carteira) mostrava "ProteÃ§Ã£o" e "nÃ£o paga": o arquivo foi gravado com os acentos
// convertidos duas vezes. O defeito estava no app publicado desde 22/11. Este teste reprova qualquer arquivo do app com
// esse tipo de acento estragado ("Ã©", "Ã£", "Â º", "â€"), que a pessoa lê na tela.
const ESTRAGADO = /Ã[\u00a0-\u00bf]|Â[\u00a0-\u00bf]|â€/

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap(nome => {
    const p = join(pasta, nome)
    if (statSync(p).isDirectory()) return arquivos(p)
    return /\.(tsx?|css)$/.test(nome) && !nome.endsWith('acentos.test.ts') ? [p] : []
  })
}

it('nenhum arquivo do app tem acento estragado', () => {
  const ruins = arquivos(join(__dirname))
    .map(p => ({ p, linhas: readFileSync(p, 'utf8').split('\n') }))
    .flatMap(({ p, linhas }) => linhas.flatMap((l, i) => (ESTRAGADO.test(l) ? [`${p}:${i + 1}`] : [])))
  expect(ruins).toEqual([])
})

it('a ficha das aplicações escreve Proteção, não paga, até e Por quê com acento certo', () => {
  const t = readFileSync(join(__dirname, 'componentes', 'FichaAplicacao.tsx'), 'utf8')
  for (const certo of ["'Proteção'", "'não paga'", "'até R$ 250 mil por banco'", 'Por quê?']) expect(t).toContain(certo)
})
