import { describe, expect, it } from 'vitest'
import { mesesFechados, provaDoGasto, type LancamentoDaProva } from './provaDoGasto'

// Família inventada. Hoje é 15/01/2027: os meses fechados vão de jan/2026 a dez/2026.
const HOJE = '2027-01-15'
/** um gasto comum de R$ 1.000 */
const um = (m: string, dia = 10): LancamentoDaProva => ({
  data: `${m}-${String(dia).padStart(2, '0')}`,
  valor: 1_000,
  descricao: 'Mercado fictício',
})
/** um mês de R$ 10.000 no dia a dia: 10 gastos de R$ 1.000 */
const mes = (m: string): LancamentoDaProva[] => Array.from({ length: 10 }, (_, i) => um(m, i + 1))
const ano = () => mesesFechados(HOJE).flatMap(mes)
const prova = (lancamentos: LancamentoDaProva[], informado: number | null = 1_000_000, contasDoAno: string[] = []) =>
  provaDoGasto({ informado, lancamentos, contasDoAno, hoje: HOJE })
const pronto = (p: ReturnType<typeof prova>) => {
  if (p.estado !== 'pronto') throw new Error('esperava pronto')
  return p
}

describe('prova do número: gasto de 2029 digitado contra o gasto de verdade', () => {
  it('os meses fechados não incluem o mês de hoje', () => {
    expect(mesesFechados(HOJE)).toHaveLength(12)
    expect(mesesFechados(HOJE)[0]).toBe('2026-01')
    expect(mesesFechados(HOJE)[11]).toBe('2026-12')
  })

  it('com 2 meses de dado diz "ainda é cedo" e não mostra diferença', () => {
    const p = prova([...mes('2026-11'), ...mes('2026-12')])
    expect(p).toEqual({ estado: 'cedo', meses: 2, faltam: 1 })
    expect(p).not.toHaveProperty('diferenca')
  })

  it('sem nenhum gasto anotado também é cedo', () => {
    expect(prova([])).toEqual({ estado: 'cedo', meses: 0, faltam: 3 })
  })

  it('3 meses iguais ao número digitado: diferença zero, 0%', () => {
    const p = pronto(prova([...mes('2026-10'), ...mes('2026-11'), ...mes('2026-12')]))
    expect(p.meses).toBe(3)
    expect(p.realizado).toBe(1_000_000)
    expect(p.diferenca).toBe(0)
    expect(p.pct).toBe(0)
  })

  it('conta do ano entra dividida por 12: 12 meses de 10.000 + IPTU de 6.000 = 10.500 (+500, +5%)', () => {
    const p = pronto(
      prova([...ano(), { data: '2026-03-05', valor: 6_000, descricao: 'IPTU 2026' }], 1_000_000, ['IPTU']),
    )
    expect(p.partes).toEqual({ diaADia: 1_000_000, contasDoAno: 50_000, comprasGrandes: 0 })
    expect(p.realizado).toBe(1_050_000)
    expect(p.diferenca).toBe(50_000)
    expect(p.pct).toBe(5)
  })

  it('conta do ano pequena também é dividida por 12, mesmo com 3 meses de dado', () => {
    const tres = [...mes('2026-10'), ...mes('2026-11'), ...mes('2026-12')]
    const p = pronto(
      prova([...tres, { data: '2026-11-20', valor: 1_200, descricao: 'ipva do carro' }], 1_000_000, ['IPVA']),
    )
    expect(p.partes.contasDoAno).toBe(10_000)
    expect(p.realizado).toBe(1_010_000)
  })

  it('compra grande entra dividida por 12: geladeira de 4.800 vira 400 por mês (−2.600, −20% contra 13.000)', () => {
    const tres = [...mes('2026-10'), ...mes('2026-11'), ...mes('2026-12')]
    const p = pronto(prova([...tres, { data: '2026-11-02', valor: 4_800, descricao: 'Geladeira' }], 1_300_000))
    expect(p.partes.comprasGrandes).toBe(40_000)
    expect(p.realizado).toBe(1_040_000)
    expect(p.diferenca).toBe(-260_000)
    expect(p.pct).toBe(-20)
  })

  it('compra grande parcelada entra uma vez só, pelo total dividido por 12', () => {
    const p = pronto(prova([...ano(), { data: '2026-01-10', valor: 12_000, parcelas: 12, descricao: 'Sofá' }]))
    expect(p.realizado).toBe(1_100_000)
    expect(p.pct).toBe(10)
  })

  it('compra comum parcelada conta só as parcelas dos meses fechados', () => {
    const tres = [...mes('2026-10'), ...mes('2026-11'), ...mes('2026-12')]
    const p = pronto(prova([...tres, { data: '2026-10-08', valor: 1_200, parcelas: 6, descricao: 'Tênis' }]))
    expect(p.realizado).toBe(1_020_000)
    expect(p.pct).toBe(2)
  })

  it('mês sem gasto no meio conta como mês', () => {
    const p = pronto(prova([...mes('2026-10'), ...mes('2026-12')]))
    expect(p.meses).toBe(3)
    expect(p.realizado).toBe(666_667)
  })

  it('apagado, linha de parcela, mês de hoje e repetido não entram', () => {
    const repetido = um('2026-12', 28)
    const p = pronto(
      prova([
        ...mes('2026-10'),
        ...mes('2026-11'),
        ...mes('2026-12').slice(1),
        repetido,
        repetido,
        { ...um('2026-11'), apagado_em: '2026-11-12' },
        { ...um('2026-11'), parcela: { n: 2, de: 3, compra: 'x' } },
        um('2027-01'),
        um('2027-02'),
      ]),
    )
    expect(p.realizado).toBe(1_000_000)
  })

  it('campo vazio ou zero: mostra o gasto de verdade, sem diferença nem %', () => {
    for (const informado of [null, 0]) {
      const p = pronto(prova([...mes('2026-10'), ...mes('2026-11'), ...mes('2026-12')], informado))
      expect(p.realizado).toBe(1_000_000)
      expect(p.informado).toBeNull()
      expect(p.diferenca).toBeNull()
      expect(p.pct).toBeNull()
    }
  })

  it('o corte da compra grande é R$ 3.000: 2.999,99 fica no dia a dia, 3.000 é dividida por 12', () => {
    const tres = [...mes('2026-10'), ...mes('2026-11'), ...mes('2026-12')]
    expect(pronto(prova([...tres, { data: '2026-12-01', valor: 2_999.99 }])).partes.comprasGrandes).toBe(0)
    expect(pronto(prova([...tres, { data: '2026-12-01', valor: 3_000 }])).partes.comprasGrandes).toBe(25_000)
  })
})
