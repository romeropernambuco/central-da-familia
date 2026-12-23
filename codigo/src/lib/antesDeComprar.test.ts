// Antes de comprar (dono, 23/12/2026): viagem da família, com números inventados, em centavos.
import { describe, expect, it } from 'vitest'
import { compararCompra, type Saida } from './antesDeComprar'
import { cabeDesejo, impacto2029, type Desejo, type FuturoEntrada } from './futuro'

function familia(saldo_caixa: number, x: Partial<FuturoEntrada> = {}): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    saldo_caixa,
    aplicacoes: [],
    recebimentos: [
      { id: 'r', dono: '', valor: 5_000_000, mes_previsto: '2027-06', mes_novo: null, certo: true, recebido: false },
    ],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: [],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: 100_000,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
      ipca_ano: { 2026: '0', 2027: '0', 2028: '0' },
      aliq_proj: '0.225',
      piso_meses: 1,
      teto_mes: 100_000,
      mes_reajuste: 1,
    },
    ...x,
  }
}
const VIAGEM = { valor: 2_000_000, parcelas: 10 }
const ver = (e: FuturoEntrada, c = VIAGEM) => {
  const r = compararCompra(e, c)!
  return { ...r, de: (s: Saida) => r.saidas.find(x => x.saida === s)! }
}

describe('antes de comprar: a viagem da família', () => {
  it('com folga no caixa as três saídas cabem, e esperar tira menos de 2029 do que pagar agora', () => {
    const r = ver(familia(20_000_000))
    expect(r.saidas.map(s => [s.saida, s.caixa, s.de, s.ate])).toEqual([
      ['agora', 'cabe', '2027-01', '2027-01'],
      ['parcelar', 'cabe', '2027-01', '2027-10'],
      ['esperar', 'cabe', '2027-07', '2027-07'],
    ])
    expect(r.de('agora').tira!).toBeGreaterThan(r.de('parcelar').tira!)
    expect(r.de('parcelar').tira!).toBeGreaterThan(r.de('esperar').tira!)
    expect(r.menosTira).toBe('esperar')
  })

  it('caixa curto: agora aperta, e esperar o dinheiro que entra em junho cabe', () => {
    const r = ver(familia(2_100_000))
    expect(r.de('agora')).toMatchObject({ caixa: 'aperta', mesQueAperta: '2027-01' })
    expect(r.de('esperar')).toMatchObject({ caixa: 'cabe', mesQueAperta: null })
  })

  it('pagar agora dá a mesma resposta que um desejo no mesmo mês', () => {
    const e = familia(20_000_000)
    const desejo: Desejo = {
      id: 'v',
      dono: '',
      valor: VIAGEM.valor,
      mes: '2027-01',
      volta_de: 'nada',
      volta: 0,
      volta_mes: null,
      antecipado: null,
      volta_certa: false,
    }
    expect(ver(e).de('agora').tira).toBe(cabeDesejo(e, desejo).tira_por_mes_2029)
  })

  it('as parcelas somam o preço exato, mesmo quando a divisão não é redonda', () => {
    const p = ver(familia(20_000_000), { valor: 1_000_001, parcelas: 3 }).de('parcelar')
    expect(p.total).toBe(1_000_001)
    expect(p.porMes).toBe(333_335)
  })

  it('se a viagem encarecer nos 6 meses, a conta usa o preço de lá', () => {
    const r = compararCompra(familia(20_000_000), { ...VIAGEM, valorDepois: 3_000_000 })!
    const esperar = r.saidas.find(s => s.saida === 'esperar')!
    expect(esperar.total).toBe(3_000_000)
    expect(esperar.tira).toBe(impacto2029(familia(20_000_000), { mes: '2027-07', valor: 3_000_000 }).perda_renda_mensal)
    expect(r.menosTira).not.toBe('esperar')
  })

  it('caixa que já aperta sem a viagem: diz isso e não recomenda nada', () => {
    const r = ver(familia(0, { recebimentos: [] }))
    expect(r.saidas.every(s => s.caixa === 'ja apertado')).toBe(true)
    expect(r.menosTira).toBeNull()
  })

  it('não mostra saída que ainda estaria sendo paga em 2029', () => {
    const r = ver(familia(20_000_000, { hoje: '2028-05-10' }))
    expect(r.saidas.map(s => s.saida)).toEqual(['agora', 'esperar'])
  })

  it('valor errado não vira conta, e o plano recebido não muda', () => {
    const e = familia(20_000_000)
    const antes = structuredClone(e)
    for (const c of [
      { valor: 0, parcelas: 1 },
      { valor: 100, parcelas: 13 },
      { valor: 10.5, parcelas: 1 },
    ])
      expect(compararCompra(e, c)).toBeNull()
    compararCompra(e, VIAGEM)
    expect(e).toEqual(antes)
  })
})
