import { describe, expect, it } from 'vitest'
import { comDesejo, faltaEm2029, fraseDaFalta, podeUsarOMes, semDesejo } from './efeitoDoDesejo'
import { calcularFila } from './filaDesejos'
import { cabeDesejo, futuro, type Desejo, type FuturoEntrada } from './futuro'
import { montarMesa } from './mesaDecisoes'
import { numerosRumo2029 } from './rumo2029'

// Família inventada, em centavos: o caixa é curto e recebe R$ 50.000 em junho e em dezembro de 2027.
const desejo = (id: string, valor: number, mes = '2027-02', extra: Partial<Desejo> = {}): Desejo => ({
  id,
  dono: 'Teste',
  valor,
  mes,
  volta_de: 'nada',
  volta: 0,
  volta_mes: null,
  antecipado: null,
  volta_certa: false,
  situacao: 'pensando',
  ...extra,
})
const recebe = (id: string, mes: string) => ({
  id,
  dono: '',
  valor: 5_000_000,
  mes_previsto: mes,
  mes_novo: null,
  certo: true,
  recebido: false,
})
function familia(desejos: Desejo[], hoje = '2026-12-23'): FuturoEntrada {
  return {
    hoje,
    saldo_caixa: 3_000_000,
    aplicacoes: [],
    recebimentos: [recebe('r1', '2027-06'), recebe('r2', '2027-12')],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos,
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
  }
}
const sofa = desejo('sofa', 1_200_000)

const compararPlanos = (antes: FuturoEntrada, depois: FuturoEntrada) => ({
  antes: faltaEm2029(antes)!,
  depois: faltaEm2029(depois)!,
})

describe('efeito do desejo em 2029', () => {
  it('é o mesmo "quanto falta" do Planejamento e da Mesa', () => {
    const e = familia([sofa])
    expect(faltaEm2029(e)).toBe(Math.round(numerosRumo2029(futuro(e), e).falta_com_margem!))
    expect(faltaEm2029(e)).toBe(Math.round(montarMesa(e, [], []).oficial.falta!))
  })

  it('a diferença entre antes e depois é o "tira por mês" que a tela já mostra', () => {
    const e = familia([])
    const f = compararPlanos(e, comDesejo(e, sofa))!
    const tira = cabeDesejo(e, sofa).tira_por_mes_2029!
    expect(tira).toBeGreaterThan(0)
    expect(Math.abs(f.depois - f.antes - tira)).toBeLessThanOrEqual(2) // centavos de arredondamento
  })

  it('usar o mês da fila muda o plano igual em Desejos e na Mesa', () => {
    const viagem = desejo('viagem', 4_500_000)
    const e = familia([viagem])
    const mes = calcularFila(e, [viagem])[0].mes!
    expect(mes).toBe('2027-06')
    const f = compararPlanos(e, comDesejo(e, { ...viagem, mes }))!
    const mesa = montarMesa(e, [{ id: 'a', tipo: 'adiar', desejo: 'viagem', mes }], ['a'])
    expect(f.antes).toBe(Math.round(mesa.oficial.falta!))
    expect(f.depois).toBe(Math.round(mesa.agora.falta!))
    expect(f.depois).toBeLessThan(f.antes) // esperar deixa o dinheiro render mais
  })

  it('trocar não conta o desejo 2 vezes, e tirar não mexe nos outros', () => {
    const e = familia([sofa, desejo('carro', 900_000)])
    expect(comDesejo(e, { ...sofa, mes: '2027-08' }).desejos.map(d => [d.id, d.mes])).toEqual([
      ['carro', '2027-02'],
      ['sofa', '2027-08'],
    ])
    expect(semDesejo(e, 'sofa').desejos.map(d => d.id)).toEqual(['carro'])
    expect(e.desejos).toHaveLength(2)
  })

  it('compra marcada para 2029 ou depois também muda a conta', () => {
    const e = familia([])
    const f = compararPlanos(e, comDesejo(e, { ...sofa, mes: '2029-06' }))!
    expect(f.depois).toBeGreaterThan(f.antes)
  })

  it('depois da virada, ou sem as taxas, não inventa número', () => {
    expect(faltaEm2029(familia([], '2029-03-10'))).toBeNull()
    const sem = familia([])
    expect(faltaEm2029({ ...sem, parametros: { ...sem.parametros, taxa_bruta_ano: {} } })).toBeNull()
  })

  it('diz falta, sobra ou que fecha, sem sinal de menos', () => {
    const limpa = (s: string) => s.replace(/\u00a0/g, ' ')
    expect(limpa(fraseDaFalta(50_000))).toBe('faltam R$ 500 por mês')
    expect(limpa(fraseDaFalta(-20_000))).toBe('sobram R$ 200 por mês')
    expect(fraseDaFalta(0)).toBe('a conta fecha')
  })

  it('um toque só muda o mês quando a volta do dinheiro continua certa', () => {
    expect(podeUsarOMes(sofa, '2027-06')).toBe(true)
    const venda = desejo('carro', 1, '2027-02', { volta_de: 'venda', volta: 1, volta_mes: '2027-06' })
    expect(podeUsarOMes(venda, '2027-06')).toBe(true)
    expect(podeUsarOMes(venda, '2027-07')).toBe(false)
    expect(podeUsarOMes({ ...venda, volta_de: 'contrato' }, '2027-03')).toBe(false)
  })
})
