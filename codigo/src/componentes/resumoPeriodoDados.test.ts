import { describe, expect, it } from 'vitest'
import type { Lancamento } from '../api/tipos'
import { mesAntesDe, mesFechado, resumoDoMes, retrospectivaDoAno } from './resumoPeriodoDados'

let n = 0
const g = (data: string, valor: number, descricao = 'Compra', extra: Partial<Lancamento> = {}): Lancamento => ({
  id: String(++n),
  envelope_id: 'ana',
  cartao_id: null,
  valor,
  data,
  descricao,
  apagado_em: null,
  criado_em: data + 'T12:00:00Z',
  ...extra,
})
const limites = [
  { id: 'ana', nome: 'Ana' },
  { id: 'bruno', nome: 'Bruno' },
]

describe('qual mês o resumo mostra', () => {
  it('é o último mês fechado, inclusive na virada do ano', () => {
    expect(mesFechado('2026-12-25')).toBe('2026-11')
    expect(mesFechado('2027-01-05')).toBe('2026-12')
    expect(mesAntesDe('2026-01')).toBe('2025-12')
  })
})

describe('resumo do mês', () => {
  const nov = [
    g('2026-11-03', 400, 'Mercado'),
    g('2026-11-03', 100, 'Padaria'),
    g('2026-11-10', 250, 'Uber', { envelope_id: 'bruno' }),
    g('2026-11-20', 999, 'Apagado', { apagado_em: '2026-11-21T00:00:00Z' }),
    g('2026-11-22', 300, 'TV', { parcela: { n: 2, de: 10, compra: 'c' } }),
    g('2026-12-01', 80, 'Dezembro'),
  ]
  const out = [g('2026-10-05', 900)]
  const r = resumoDoMes('2026-11', '2026-12-25', nov, out, 1000, limites)
  it('soma o que saiu sem gasto apagado, sem parcela antiga e sem outro mês', () => {
    expect(r.saiu).toBe(750)
    expect(r.compras).toBe(3)
  })
  it('compara com o mês anterior e diz quanto sobrou', () => {
    expect(r.saiuAnterior).toBe(900)
    expect(r.diferenca).toBe(-150)
    expect(r.sobrou).toBe(250)
  })
  it('separa por pessoa, da que mais gastou para a que menos gastou', () => {
    expect(r.porPessoa).toEqual([
      { id: 'ana', nome: 'Ana', valor: 500 },
      { id: 'bruno', nome: 'Bruno', valor: 250 },
    ])
  })
  it('conta os dias anotados', () => {
    expect([r.diasAnotados, r.diasDoMes]).toEqual([2, 30])
  })
  it('sem o dado do que entrou, não inventa sobra', () => {
    const s = resumoDoMes('2026-11', '2026-12-25', nov, out, null, limites)
    expect(s.entrou).toBeNull()
    expect(s.sobrou).toBeNull()
  })
})

describe('retrospectiva do ano', () => {
  const porMes = {
    '2026-01': [g('2026-01-10', 1000, 'Escola')],
    '2026-03': [
      g('2026-03-05', 3000, 'Viagem'),
      g('2026-03-06', 50, 'Café'),
      g('2026-03-07', 50, 'café'),
      g('2026-03-08', 50, 'Cafe'),
    ],
    '2026-12': [g('2026-12-10', 200, 'Presente'), g('2026-12-30', 700, 'Depois de hoje')],
  }
  const r = retrospectivaDoAno(2026, '2026-12-25', porMes, { '2026-01': 5000, '2026-03': 2000 })
  it('soma o ano só até hoje', () => {
    expect(r.saiu).toBe(4350)
    expect(r.meses).toHaveLength(12)
    expect(r.meses[11].saiu).toBe(200)
  })
  it('acha o mês mais caro, o mais barato já fechado e a maior compra', () => {
    expect(r.maisCaro?.mes).toBe('2026-03')
    expect(r.maisBarato?.mes).toBe('2026-01')
    expect(r.maiorCompra?.descricao).toBe('Viagem')
  })
  it('acha a compra que mais voltou no ano e os dias anotados', () => {
    expect(r.repetido).toMatchObject({ n: 3, total: 150 })
    expect(r.diasAnotados).toBe(6)
    expect(r.mesesComGasto).toBe(3)
  })
  it('entrou e sobrou só aparecem com o dado', () => {
    expect([r.entrou, r.sobrou]).toEqual([7000, 2650])
    const s = retrospectivaDoAno(2026, '2026-12-25', porMes, null)
    expect([s.entrou, s.sobrou]).toEqual([null, null])
  })
  it('ano sem nada anotado não inventa destaque', () => {
    const v = retrospectivaDoAno(2026, '2026-12-25', {}, null)
    expect([v.saiu, v.maisCaro, v.maisBarato, v.maiorCompra, v.repetido]).toEqual([0, null, null, null, null])
  })
  it('mês que ainda não chegou fica marcado como futuro', () => {
    expect(retrospectivaDoAno(2026, '2026-06-15', {}, null).meses.filter(m => m.futuro)).toHaveLength(6)
  })
})
