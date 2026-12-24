// Números de conferência da compra marcada para 2029 ou depois, centavo a centavo. Família inventada.
import { describe, expect, it } from 'vitest'
import { futuro, type Desejo, type FuturoEntrada } from './index'
import { numerosRumo2029 } from '../rumo2029'

const carro = (mes: string, volta = 0): Desejo => ({
  id: 'carro',
  dono: 'Teste',
  valor: 9_000_000,
  mes,
  volta_de: volta ? 'venda' : 'nada',
  volta,
  volta_mes: volta ? '2031-12' : null,
  antecipado: null,
  volta_certa: volta > 0,
  situacao: 'pensando',
})
const familia = (desejos: Desejo[]): FuturoEntrada => ({
  hoje: '2026-12-23',
  saldo_caixa: 360_000_000,
  aplicacoes: [],
  recebimentos: [],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos,
  imoveis: [],
  parametros: {
    mes_base: '2026-12',
    virada: '2029-01',
    gasto_2029_hoje: 1_300_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
    ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
    aliq_proj: '0.225',
    aliq_renda: '0.15',
    piso_meses: 6,
    teto_mes: 1_000_000,
    mes_reajuste: 1,
  },
})
/** Quanto falta por mês em 2029, em centavos. */
const falta = (...desejos: Desejo[]) => {
  const e = familia(desejos)
  return numerosRumo2029(futuro(e), e).falta_com_margem
}

describe('carro de R$ 90 mil: quanto falta por mês em 2029', () => {
  it('sem compra, igual a antes da regra: R$ 2.579,87', () => {
    expect(falta()).toBe(257_987)
  })

  it.each([
    ['2027-06', 291_078],
    ['2028-12', 287_451],
  ])('compra em %s, antes de 2029, continua igual', (mes, esperado) => {
    expect(falta(carro(mes))).toBe(esperado)
  })

  it.each(['2029-01', '2029-06', '2031-03'])('compra em %s: R$ 2.874,51', mes => {
    expect(falta(carro(mes))).toBe(287_451)
  })

  it.each(['2029-01', '2029-06', '2031-03'])('compra em %s com revenda certa de R$ 40 mil: R$ 2.743,56', mes => {
    expect(falta(carro(mes, 4_000_000))).toBe(274_356)
  })
})
