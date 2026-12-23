import { describe, expect, it } from 'vitest'
import { calcularFila, moverNaFila, ordenarFila } from './filaDesejos'
import { cabeDesejo, type Desejo, type FuturoEntrada } from './futuro'

// Família inventada, em centavos: o caixa é curto e recebe R$ 50.000 em junho e em dezembro de 2027.
const desejo = (id: string, valor: number, mes = '2027-02'): Desejo => ({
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
function familia(desejos: Desejo[]): FuturoEntrada {
  return {
    hoje: '2026-12-23',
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
const viagem = desejo('viagem', 4_500_000)
const carro = desejo('carro', 4_500_000)

describe('fila de desejos', () => {
  it('quem está na frente ocupa o dinheiro: trocar a ordem troca os meses', () => {
    const e = familia([viagem, carro])
    const um = calcularFila(e, [viagem, carro])
    const dois = calcularFila(e, [carro, viagem])
    expect(um.map(x => [x.id, x.mes])).toEqual([
      ['viagem', '2027-06'],
      ['carro', '2027-12'],
    ])
    expect(dois.map(x => [x.id, x.mes])).toEqual([
      ['carro', '2027-06'],
      ['viagem', '2027-12'],
    ])
    expect(um.every(x => x.depois)).toBe(true)
  })

  it('o primeiro da fila recebe a mesma resposta do motor sozinho, com o efeito do mês em que cabe', () => {
    const e = familia([viagem, carro])
    const vazia = { ...e, desejos: [] }
    const mes = cabeDesejo(vazia, viagem).caberia_em!
    const noMes = cabeDesejo(vazia, { ...viagem, mes })
    expect(noMes.tira_por_mes_2029).not.toBe(cabeDesejo(vazia, viagem).tira_por_mes_2029)
    expect(calcularFila(e, [viagem, carro])[0]).toMatchObject({ mes, tira: noMes.tira_por_mes_2029 })
  })

  it('quem não cabe diz que não cabe e não toma o lugar dos outros', () => {
    const casa = desejo('casa', 90_000_000)
    const e = familia([casa, viagem])
    const [a, b] = calcularFila(e, [casa, viagem])
    expect(a).toMatchObject({ id: 'casa', mes: null, depois: false })
    expect(b.mes).toBe('2027-06')
  })

  it('desejo que está no plano mas não na fila continua contando', () => {
    const e = familia([{ ...viagem, mes: '2027-06' }, carro])
    expect(calcularFila(e, [carro])[0].mes).toBe('2027-12')
  })

  it('mês que já passou: o desejo cabe do mês de hoje em diante, nunca no passado', () => {
    const velho = desejo('velho', 100_000, '2026-10')
    expect(calcularFila(familia([velho]), [velho])[0]).toMatchObject({ mes: '2026-12', depois: true })
  })

  it('não muda a entrada nem a fila recebidas', () => {
    const e = familia([viagem, carro])
    const antes = structuredClone(e)
    calcularFila(e, e.desejos)
    expect(e).toEqual(antes)
  })

  it('ordem guardada: novo entra no fim, quem saiu é ignorado, lixo não quebra', () => {
    expect(ordenarFila(['a', 'b', 'c'], ['c', 'x', 'a', 'c'])).toEqual(['c', 'a', 'b'])
    for (const lixo of [null, undefined, 'a', { a: 1 }, [1, null]])
      expect(ordenarFila(['a', 'b'], lixo)).toEqual(['a', 'b'])
  })

  it('mover troca com o vizinho e para nas pontas', () => {
    expect(moverNaFila(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c'])
    expect(moverNaFila(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b'])
    expect(moverNaFila(['a', 'b'], 'a', -1)).toEqual(['a', 'b'])
    expect(moverNaFila(['a', 'b'], 'b', 1)).toEqual(['a', 'b'])
    expect(moverNaFila(['a', 'b'], 'z', 1)).toEqual(['a', 'b'])
  })
})
