import { describe, expect, it } from 'vitest'
import type { Lancamento } from '../api/tipos'
import {
  consertoDaSemana,
  falasDaEquipe,
  fraseComparacao,
  resumoDaSemana,
  semanaFechada,
  vitoriaDaSemana,
} from './resumoSemanaDados'

let n = 0
const g = (data: string, valor: number, descricao = 'Compra', extra: Partial<Lancamento> = {}): Lancamento => ({
  id: String(++n),
  envelope_id: 'e1',
  cartao_id: null,
  valor,
  data,
  descricao,
  apagado_em: null,
  criado_em: data + 'T12:00:00Z',
  ...extra,
})
// semana de exemplo: segunda 14/12 a domingo 20/12/2026; valor do dia = 8.680 / 31 = 280
const limites = [{ limite_mes: 8680 }]
const semana = [
  g('2026-12-14', 210),
  g('2026-12-15', 180),
  g('2026-12-16', 340, 'Uber'),
  g('2026-12-17', 150),
  g('2026-12-18', 420, 'Uber'),
  g('2026-12-19', 392, 'uber '),
  g('2026-12-20', 150),
]
const anterior = [g('2026-12-08', 1000), g('2026-12-11', 1160)]

describe('a semana que o resumo mostra', () => {
  it('no domingo é a semana que fecha hoje', () => {
    expect(semanaFechada('2026-12-20')).toEqual({ de: '2026-12-14', ate: '2026-12-20' })
  })
  it('nos outros dias é a que fechou no último domingo', () => {
    expect(semanaFechada('2026-12-21')).toEqual({ de: '2026-12-14', ate: '2026-12-20' })
    expect(semanaFechada('2026-12-26')).toEqual({ de: '2026-12-14', ate: '2026-12-20' })
  })
  it('atravessa a virada do mês e do ano', () => {
    expect(semanaFechada('2027-01-05')).toEqual({ de: '2026-12-28', ate: '2027-01-03' })
  })
})

describe('as contas da semana', () => {
  const r = resumoDaSemana([...semana, ...anterior], limites, '2026-12-25')
  it('soma a semana, a anterior e a diferença', () => {
    expect(r.total).toBe(1842)
    expect(r.anterior).toBe(2160)
    expect(r.diferenca).toBe(-318)
    expect(fraseComparacao(r)).toEqual({ forte: expect.stringContaining('318'), resto: ' que na semana passada.' })
    expect(fraseComparacao(r)!.forte).toContain('a menos')
  })
  it('separa os dias dentro e os que passaram do valor do dia', () => {
    expect(r.valorDoDia).toBe(280)
    expect(r.dias.map(d => d.estado)).toEqual(['dentro', 'dentro', 'passou', 'dentro', 'passou', 'passou', 'dentro'])
    expect([r.dentro, r.passaram, r.semAnotar]).toEqual([4, 3, 0])
  })
  it('acha o dia mais caro e a compra que mais voltou', () => {
    expect(r.maisCaro).toMatchObject({ data: '2026-12-18', valor: 420 })
    expect(r.repetido).toMatchObject({ n: 3, total: 1152 })
    expect(consertoDaSemana(r)).toMatch(/voltou 3 vezes/)
    expect(consertoDaSemana(r)).toMatch(/Sexta foi o dia mais caro/)
  })
  it('gasto apagado e parcela de compra de outro mês ficam de fora', () => {
    const com = resumoDaSemana(
      [
        ...semana,
        g('2026-12-16', 999, 'X', { apagado_em: '2026-12-17T00:00:00Z' }),
        g('2026-12-17', 400, 'TV', { parcela: { n: 2, de: 10, compra: 'c' } }),
      ],
      limites,
      '2026-12-25',
    )
    expect(com.total).toBe(1842)
  })
  it('gasto fora da semana não entra no total', () => {
    expect(resumoDaSemana([...semana, g('2026-12-21', 500), g('2026-12-13', 500)], limites, '2026-12-25').total).toBe(
      1842,
    )
  })
})

describe('o que a tela diz', () => {
  it('semana sem nada anotado não inventa vitória nem conserto', () => {
    const r = resumoDaSemana([], limites, '2026-12-25')
    expect(r.total).toBe(0)
    expect(r.semAnotar).toBe(7)
    expect(vitoriaDaSemana(r)).toBeNull()
    expect(consertoDaSemana(r)).toBeNull()
    expect(fraseComparacao(r)).toBeNull()
  })
  it('sem limite combinado, nenhum dia aparece como "passou" e a Tesoureira não fala', () => {
    const r = resumoDaSemana(semana, [], '2026-12-25')
    expect(r.passaram).toBe(0)
    expect(falasDaEquipe(r).map(f => f.quem)).not.toContain('Tesoureira')
  })
  it('a vitória é a primeira regra que valer', () => {
    expect(vitoriaDaSemana(resumoDaSemana([...semana, ...anterior], limites, '2026-12-25'))).toBe(
      'Os 7 dias da semana foram anotados.',
    )
    // com 1 dia sem anotar, sobra a comparação, sem repetir o valor que já está abaixo do número grande
    expect(vitoriaDaSemana(resumoDaSemana([...semana.slice(0, 6), ...anterior], limites, '2026-12-25'))).toBe(
      'A casa gastou menos que na semana passada.',
    )
    expect(vitoriaDaSemana(resumoDaSemana(semana, [{ limite_mes: 31000 }], '2026-12-25'))).toBe(
      '7 dias dentro do valor do dia.',
    )
  })
  it('com o olho fechado, o nome da compra não aparece', () => {
    const r = resumoDaSemana(semana, limites, '2026-12-25')
    expect(consertoDaSemana(r, true)).not.toMatch(/uber/i)
    expect(
      falasDaEquipe(r, true)
        .map(f => f.fala)
        .join(' '),
    ).not.toMatch(/uber/i)
  })
  it('a equipe conta a mesma semana do cartaz', () => {
    const r = resumoDaSemana([...semana, ...anterior], limites, '2026-12-25')
    const falas = falasDaEquipe(r)
    expect(falas.map(f => f.quem)).toEqual(['Analista', 'Tesoureira', 'Comprador', 'Assistente'])
    expect(falas[0].fala).toContain('1.842')
    expect(falas[1].fala).toMatch(/4 dias ficaram dentro e 3 passaram/)
  })
})
