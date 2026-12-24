import { afterEach, describe, expect, it } from 'vitest'
import { futuro, type Aplicacao, type FuturoEntrada } from './futuro'
import { esconderValores } from './olho'
import { numerosRumo2029 } from './rumo2029'
import { custoDoVencimentoParado, fraseDoVencimentoParado } from './vencimentoParado'

// Família inventada, em centavos.
const aplicacao = (id: string, extra: Partial<Aplicacao> = {}): Aplicacao => ({
  id,
  titular: 'Teste',
  titulares: ['Teste'],
  banco: `Banco ${id}`,
  saldo: 20_000_000,
  taxa_bruta_anual: '0.11',
  isenta: false,
  aplicada_em: '2026-01-10',
  resgate_previsto: null,
  fgc: true,
  ...extra,
})
function familia(aplicacoes: Aplicacao[], extra: Partial<FuturoEntrada> = {}): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    // O motor soma o saldo das aplicações a este caixa.
    saldo_caixa: 100_000_000,
    aplicacoes,
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: [],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: 1_700_000,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
      ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
      aliq_proj: '0.225',
      aliq_renda: '0.15',
      aliq_aluguel: '0.275',
      piso_meses: 6,
      teto_mes: 1_000_000,
      mes_reajuste: 1,
    },
    ...extra,
  }
}
const numeros = (e: FuturoEntrada) => numerosRumo2029(futuro(e), e)
const comDestino = (e: FuturoEntrada, ids: string[]): FuturoEntrada => ({
  ...e,
  aplicacoes: e.aplicacoes.map(a => (ids.includes(a.id) ? { ...a, destino_no_vencimento: 'referencia_familia' } : a)),
})

afterEach(() => esconderValores(false))

describe('custo do vencimento parado', () => {
  it('sem aplicação com vencimento: diferença zero, lista vazia e os dois lados iguais ao Rumo a 2029', () => {
    const e = familia([aplicacao('A')])
    const v = custoDoVencimentoParado(e)
    expect(v.aplicacoes).toEqual([])
    expect(v.diferencaRenda).toBe(0)
    expect(v.diferencaFalta).toBe(0)
    expect(v.comoEsta.renda).toBe(numeros(e).renda)
    expect(v.renovando).toEqual(v.comoEsta)
  })

  it('sem nenhuma aplicação cadastrada também não inventa nada', () => {
    const v = custoDoVencimentoParado(familia([]))
    expect(v.aplicacoes).toEqual([])
    expect(v.diferencaRenda).toBe(0)
  })

  it('uma vencendo antes da virada: a diferença é a dos dois motores, centavo a centavo', () => {
    const e = familia([aplicacao('A', { resgate_previsto: '2027-03-15' })])
    const v = custoDoVencimentoParado(e)
    const parado = numeros(e)
    const renovado = numeros(comDestino(e, ['A']))
    expect(v.comoEsta.renda).toBe(parado.renda)
    expect(v.renovando.renda).toBe(renovado.renda)
    expect(v.diferencaRenda).toBe(renovado.renda - parado.renda)
    expect(v.diferencaRenda).toBeGreaterThan(0)
    expect(v.comoEsta.faltaPorMes).toBe(parado.falta_com_margem)
    expect(v.renovando.faltaPorMes).toBe(renovado.falta_com_margem)
    expect(v.diferencaFalta).toBe(parado.falta_com_margem! - renovado.falta_com_margem!)
    expect(v.comoEsta.faltaSemMargem - v.renovando.faltaSemMargem).toBe(v.diferencaRenda)
    expect(v.aplicacoes).toEqual([
      { id: 'A', banco: 'Banco A', saldo: 20_000_000, vence: '2027-03-15', mesesParado: 22 },
    ])
  })

  it('vencendo no mês da virada ou depois não entra', () => {
    const e = familia([
      aplicacao('A', { resgate_previsto: '2029-01-02' }),
      aplicacao('B', { resgate_previsto: '2030-06-30' }),
    ])
    const v = custoDoVencimentoParado(e)
    expect(v.aplicacoes).toEqual([])
    expect(v.diferencaRenda).toBe(0)
  })

  it('último dia antes da virada entra, com 1 mês parado', () => {
    const v = custoDoVencimentoParado(familia([aplicacao('A', { resgate_previsto: '2028-12-31' })]))
    expect(v.aplicacoes.map(a => [a.id, a.mesesParado])).toEqual([['A', 1]])
  })

  it('destino já informado não entra, seja caixa ou a taxa da família', () => {
    const e = familia([
      aplicacao('A', { resgate_previsto: '2027-03-15', destino_no_vencimento: 'caixa' }),
      aplicacao('B', { resgate_previsto: '2027-03-15', destino_no_vencimento: 'referencia_familia' }),
    ])
    const v = custoDoVencimentoParado(e)
    expect(v.aplicacoes).toEqual([])
    expect(v.diferencaRenda).toBe(0)
  })

  it('só troca o destino das afetadas: quem escolheu caixa continua em caixa', () => {
    const e = familia([
      aplicacao('A', { resgate_previsto: '2027-03-15', destino_no_vencimento: 'caixa' }),
      aplicacao('B', { resgate_previsto: '2027-09-01' }),
    ])
    const v = custoDoVencimentoParado(e)
    expect(v.aplicacoes.map(a => a.id)).toEqual(['B'])
    expect(v.renovando.renda).toBe(numeros(comDestino(e, ['B'])).renda)
    expect(v.renovando.renda).toBeLessThan(numeros(comDestino(e, ['A', 'B'])).renda)
  })

  it('ordena pela que fica mais tempo parada; a já vencida conta de hoje', () => {
    const e = familia([
      aplicacao('curta', { resgate_previsto: '2028-06-10' }),
      aplicacao('vencida', { resgate_previsto: '2026-10-01' }),
      aplicacao('longa', { resgate_previsto: '2027-01-20' }),
      aplicacao('vazia', { resgate_previsto: '2027-01-20', saldo: 0 }),
    ])
    const v = custoDoVencimentoParado(e)
    expect(v.aplicacoes.map(a => [a.id, a.mesesParado])).toEqual([
      ['vencida', 25],
      ['longa', 24],
      ['curta', 7],
    ])
  })

  it('não altera a entrada recebida', () => {
    const e = familia([aplicacao('A', { resgate_previsto: '2027-03-15' }), aplicacao('B')])
    const antes = structuredClone(e)
    custoDoVencimentoParado(e)
    expect(e).toEqual(antes)
    expect(e.aplicacoes[0].destino_no_vencimento).toBeUndefined()
  })

  it('depois da virada não há plano mês a mês: nada fica parado', () => {
    const e = familia([aplicacao('A', { resgate_previsto: '2028-03-15' })], { hoje: '2029-02-10' })
    e.parametros.taxa_bruta_ano[2029] = '0.10'
    e.parametros.ipca_ano[2029] = '0.04'
    const v = custoDoVencimentoParado(e)
    expect(v.aplicacoes).toEqual([])
    expect(v.diferencaRenda).toBe(0)
  })
})

describe('frase do vencimento parado', () => {
  it('conta as aplicações e diz o ganho por mês em reais inteiros', () => {
    const v = custoDoVencimentoParado(
      familia([
        aplicacao('A', { resgate_previsto: '2027-03-15' }),
        aplicacao('B', { resgate_previsto: '2027-09-01' }),
        aplicacao('C', { resgate_previsto: '2028-02-01' }),
      ]),
    )
    const ganho = Math.round(v.diferencaRenda / 100).toLocaleString('pt-BR')
    expect(fraseDoVencimentoParado(v)).toBe(
      `3 aplicações vencem antes de 2029 e o plano conta que ficam paradas. Renovando, 2029 ganha R$\u00a0${ganho} por mês.`,
    )
  })

  it('uma só fica no singular', () => {
    const v = custoDoVencimentoParado(familia([aplicacao('A', { resgate_previsto: '2027-03-15' })]))
    expect(fraseDoVencimentoParado(v)).toMatch(/^1 aplicação vence antes de 2029 e o plano conta que fica parada\. /)
  })

  it('sem aplicação afetada diz que nada fica parado', () => {
    expect(fraseDoVencimentoParado(custoDoVencimentoParado(familia([aplicacao('A')])))).toBe(
      'Nenhuma aplicação com vencimento antes de 2029 fica parada no plano.',
    )
  })

  it('com o olho fechado o valor não aparece', () => {
    const v = custoDoVencimentoParado(familia([aplicacao('A', { resgate_previsto: '2027-03-15' })]))
    esconderValores(true)
    expect(fraseDoVencimentoParado(v)).toMatch(/Renovando, 2029 ganha R\$\u00a0••• por mês\.$/)
  })
})
