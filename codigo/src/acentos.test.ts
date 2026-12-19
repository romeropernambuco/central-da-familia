import { expect, it } from 'vitest'

// 19/12: a ficha das aplicações (Carteira) mostrava "ProteÃ§Ã£o" e "nÃ£o paga": o arquivo foi gravado com os acentos
// convertidos duas vezes. O defeito estava no app publicado desde 22/11. Este teste reprova qualquer arquivo do app com
// esse tipo de acento estragado ("Ã©", "Ã£", "Â º", "â€"), que a pessoa lê na tela.
// Lê os arquivos pelo Vite (como camadas.test.ts): o projeto não tem os tipos do Node.
const fontes = import.meta.glob<string>(['./**/*.{ts,tsx,css}', '!./acentos.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
})
const ESTRAGADO = /Ã[\u00a0-\u00bf]|Â[\u00a0-\u00bf]|â€/

it('lê os arquivos do app (o teste não passa vazio)', () => {
  expect(Object.keys(fontes).length).toBeGreaterThan(100)
  expect(Object.keys(fontes)).toContain('./componentes/FichaAplicacao.tsx')
})

it('nenhum arquivo do app tem acento estragado', () => {
  const ruins = Object.entries(fontes).flatMap(([p, t]) =>
    t.split('\n').flatMap((l, i) => (ESTRAGADO.test(l) ? [`${p}:${i + 1}`] : [])),
  )
  expect(ruins).toEqual([])
})

it('a ficha das aplicações escreve Proteção, não paga, até e Por quê com acento certo', () => {
  const t = fontes['./componentes/FichaAplicacao.tsx']
  for (const certo of ["'Proteção'", "'não paga'", "'até R$ 250 mil por banco'", 'Por quê?']) expect(t).toContain(certo)
})
