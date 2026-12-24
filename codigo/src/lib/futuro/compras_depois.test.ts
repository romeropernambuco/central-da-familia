// Compra marcada para 2029 ou depois: sai do que vai render, sem mexer no caixa até 12/2028. Família inventada.
import { describe, expect, it } from 'vitest'
import { futuro, type Desejo, type FuturoEntrada } from './index'
import { montarSnapshot } from '../insights/snapshot'
import { montarMesa } from '../mesaDecisoes'
import { medir2029 } from '../resistencia2029'
import { numerosRumo2029 } from '../rumo2029'

const compra = (x: Partial<Desejo> = {}): Desejo => ({
  id: 'carro',
  dono: 'Teste',
  valor: 9_000_000,
  mes: '2029-01',
  volta_de: 'nada',
  volta: 0,
  volta_mes: null,
  antecipado: null,
  volta_certa: false,
  situacao: 'pensando',
  ...x,
})
const familia = (desejos: Desejo[] = [], extra: Partial<FuturoEntrada> = {}): FuturoEntrada => ({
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
  ...extra,
})
const falta = (e: FuturoEntrada) => numerosRumo2029(futuro(e), e).falta_com_margem!
const sem = falta(familia())

describe('compra marcada para 2029 ou depois', () => {
  it.each(['2029-01', '2029-12', '2030-06'])('em %s tira de 2029 o mesmo que em dezembro de 2028', mes => {
    const e = familia([compra({ mes })])
    expect(falta(e)).toBe(falta(familia([compra({ mes: '2028-12' })])))
    expect(falta(e)).toBeGreaterThan(sem)
    expect(futuro(e).compras_depois).toBe(9_000_000)
  })

  it('não mexe no caixa até dezembro de 2028', () => {
    expect(futuro(familia([compra()])).linha).toEqual(futuro(familia()).linha)
  })

  it('compra antes da virada continua só na linha, sem contar duas vezes', () => {
    expect(futuro(familia([compra({ mes: '2028-12' })])).compras_depois).toBe(0)
  })

  it('volta certa abate; volta incerta não; volta maior que o valor não melhora 2029', () => {
    const volta = { volta_de: 'venda' as const, volta: 4_000_000, volta_mes: '2029-03' }
    const tira = (x: Partial<Desejo>) => futuro(familia([compra({ ...volta, ...x })])).compras_depois
    expect(tira({ volta_certa: true })).toBe(5_000_000)
    expect(tira({ volta_certa: false })).toBe(9_000_000)
    expect(tira({ volta_certa: true, volta: 20_000_000 })).toBe(0)
  })

  it.each(['feito', 'desisti'] as const)('compra "%s" não desconta nada', situacao => {
    expect(falta(familia([compra({ situacao })]))).toBe(sem)
  })

  it('duas compras se somam', () => {
    const e = familia([compra(), compra({ id: 'obra', valor: 5_000_000, mes: '2030-06' })])
    expect(futuro(e).compras_depois).toBe(14_000_000)
  })

  it('no último mês antes da virada, sem linha, a compra também sai do que rende', () => {
    const e = familia([compra()], { hoje: '2028-12-10' })
    expect(futuro(e).linha).toEqual([])
    expect(falta(e)).toBeGreaterThan(falta({ ...e, desejos: [] }))
  })

  it('no modo renda a compra já saía do guardado: nada a descontar de novo', () => {
    expect(futuro(familia([compra()], { hoje: '2029-01-05' })).compras_depois).toBeUndefined()
  })
})

describe('quem parte do mesmo dinheiro mostra o mesmo desconto', () => {
  const e = familia([compra()])
  const s = futuro(e)
  const dezembro = s.linha[s.linha.length - 1].saldo_final

  it('o gráfico da resistência', () => {
    expect(medir2029(e).patrimonio[0]).toBe(dezembro - 9_000_000)
  })

  it('o resumo do objetivo', () => {
    const casal = { id: 'f', papel: 'casal' } as Parameters<typeof montarSnapshot>[0]
    const r = montarSnapshot(casal, 'real', { futuro: s, mesObjetivo: '2029-01' }, new Date('2026-12-23T15:00:00Z'))
    expect(r.objetivo?.projetado).toBe(dezembro - 9_000_000)
  })

  it('a Mesa: adiar para depois de 2028 não faz a compra sumir', () => {
    const antes = familia([compra({ mes: '2028-06' })])
    const m = montarMesa(antes, [{ id: 'x', tipo: 'adiar', desejo: 'carro', mes: '2030-06' }], ['x'])
    expect(m.agora.falta!).toBeGreaterThan(sem)
  })
})
