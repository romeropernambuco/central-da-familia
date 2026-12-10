import { describe, expect, it } from 'vitest'
import { lerProjecaoCrua } from './projecao'
import {
  ateAgora,
  cartoesDaFamilia,
  fimDoPlano,
  foraDoPrevisto,
  justificativas,
  ritmo,
  textoAbaixo,
} from './projecaoRitmo'

// Plano inventado, números redondos: nada da família de verdade.
const plano = 10000
function mes(ordem: number, fica: number, extra: Record<string, unknown> = {}) {
  return { ordem, rotulo: `m${ordem}`, previsto_entra: plano, previsto_sai: 8000, previsto_fica: fica, ...extra }
}
function projecao(extra: Record<string, unknown> = {}) {
  return lerProjecaoCrua({
    taxa_mes: 0.01,
    meses: [
      mes(0, 1000, {
        realizado_entra: plano,
        realizado_sai: 8500,
        lancamentos: 30,
        fora_do_previsto: [{ tipo: 'saida', descricao: 'Conserto', valor: 500, data: '2026-10-10' }],
        diferentes: [{ tipo: 'entrada', descricao: 'Aluguel', previsto: 1000, realizado: 800 }],
      }),
      mes(1, 2000, { realizado_entra: plano, realizado_sai: 8000, lancamentos: 20 }),
      mes(2, 3000),
      mes(3, 4000),
    ],
    linha_de_base: [
      { ordem: 3, fica: 4300 },
      { ordem: 0, fica: 1000 },
      { ordem: 1, fica: 2100 },
      { ordem: 2, fica: 3200 },
    ],
    entregas: [
      { ordem: 0, valor: 900, origem: 'x' },
      { ordem: 1, valor: 1000, origem: 'x' },
    ],
    justificativas: [{ texto: 'Juros da casa', efeito: -300, origem: 'retrato' }],
    ...extra,
  })
}

describe('nesse ritmo: leitura dos campos novos', () => {
  it('campos que não vieram viram lista vazia e taxa zero; taxa não arredonda no centavo', () => {
    const p = lerProjecaoCrua({ meses: [] })
    expect(p).toMatchObject({ taxaMes: 0, linhaDeBase: [], entregas: [], justificativas: [] })
    expect(lerProjecaoCrua({ meses: [], taxa_mes: '0.0085' }).taxaMes).toBe(0.0085)
    expect(projecao().linhaDeBase.map(b => b.ordem)).toEqual([0, 1, 2, 3])
  })
})

describe('nesse ritmo: o que fugiu do plano vai para a frente, rendendo', () => {
  it('leva o desvio com o rendimento do plano, no centavo', () => {
    const r = ritmo(projecao())
    expect(r.map(x => x.desvio)).toEqual([-500, 0, 0, 0])
    expect(r.map(x => x.acumulado)).toEqual([-500, -505, -510.05, -515.15])
    expect(r.map(x => x.projetado)).toEqual([500, 1495, 2489.95, 3484.85])
  })
  it('saldo negativo no mês anterior não rende', () => {
    const p = lerProjecaoCrua({
      taxa_mes: 0.01,
      meses: [mes(0, -100, { realizado_entra: plano, realizado_sai: 8500, lancamentos: 1 }), mes(1, 200)],
    })
    expect(ritmo(p).map(x => x.acumulado)).toEqual([-500, -500])
  })
  it('sem lançamento, sem desvio: nesse ritmo é o próprio plano atual', () => {
    const p = lerProjecaoCrua({ taxa_mes: 0.01, meses: [mes(0, 1000), mes(1, 2000)] })
    expect(ritmo(p).map(x => x.projetado)).toEqual([1000, 2000])
  })
})

describe('nesse ritmo: fim do plano e justificativas', () => {
  it('dez/2028 é o último mês da linha de base; diz quanto fica abaixo do plano do início', () => {
    const f = fimDoPlano(projecao())!
    expect(f).toMatchObject({ ordem: 3, projetado: 3484.85, base: 4300, diferenca: -815.15 })
    expect(textoAbaixo(f.abaixo)).toBe('19,0% abaixo')
    expect(textoAbaixo(-0.03)).toBe('3,0% acima')
    expect(textoAbaixo(null)).toBe('sem plano do início para comparar')
    expect(textoAbaixo(0.594, ['a menos', 'a mais'])).toBe('59,4% a menos')
    expect(textoAbaixo(0.0001)).toBe('igual')
  })
  it('sem linha de base não há fim', () => {
    expect(fimDoPlano(projecao({ linha_de_base: [] }))).toBeNull()
  })
  it('as guardadas mais a linha calculada agora fecham com a diferença, maiores primeiro', () => {
    const p = projecao()
    const j = justificativas(p, fimDoPlano(p))
    expect(j.linhas.map(l => [l.texto, l.efeito])).toEqual([
      ['Saiu do previsto depois de 07/12', -515.15],
      ['Juros da casa', -300],
    ])
    expect(j.linhas[0].exemplos).toEqual(['Conserto', 'Aluguel'])
    expect(j.total).toBe(-815.15)
  })
  it('sobra de mais de R$ 1 vira a linha "Arredondamento"; até R$ 1, não aparece', () => {
    const p = projecao({ justificativas: [{ texto: 'Juros da casa', efeito: -200, origem: 'r' }] })
    const j = justificativas(p, fimDoPlano(p))
    expect(j.linhas.find(l => l.texto === 'Arredondamento')?.efeito).toBe(-100)
    expect(j.total).toBe(-815.15)
    const q = projecao({ justificativas: [{ texto: 'Juros da casa', efeito: -299.5, origem: 'r' }] })
    expect(justificativas(q, fimDoPlano(q)).linhas.some(l => l.texto === 'Arredondamento')).toBe(false)
  })
})

describe('até agora, fora do previsto e cartões da família', () => {
  it('até o último mês com entrega: deveríamos ter × temos', () => {
    const a = ateAgora(projecao())!
    expect(a).toMatchObject({ rotulo: 'm1', deveriamosTer: 2100, temos: 1495 })
    expect(a.aMenos).toBeCloseTo(0.288, 3)
    expect(ateAgora(projecao({ entregas: [] }))).toBeNull()
  })
  it('fora do previsto: gasto a mais e entrada a menos somam; o maior vem primeiro', () => {
    const f = foraDoPrevisto(projecao().meses)
    expect(f.itens).toEqual([
      { rotulo: 'm0', descricao: 'Conserto', valor: 500 },
      { rotulo: 'm0', descricao: 'Aluguel', valor: 200 },
    ])
    expect(f.total).toBe(700)
    expect(foraDoPrevisto([])).toEqual({ itens: [], total: 0 })
  })
  it('4 cartões: os meses com entrega e os 2 seguintes, com previsto do início e previsto agora', () => {
    const c = cartoesDaFamilia(projecao())
    expect(c.map(x => x.ordem)).toEqual([0, 1, 2, 3])
    expect(c[0]).toMatchObject({ entregue: 900, previstoNoInicio: 1000, previstoAgora: 1000 })
    expect(c[1]).toMatchObject({ entregue: 1000, previstoNoInicio: 1100, previstoAgora: 1000 })
    expect(c[2]).toMatchObject({ entregue: null, previstoAgora: 1000, projetado: 2489.95 })
  })
  it('sem entrega: os 4 primeiros meses do plano', () => {
    expect(cartoesDaFamilia(projecao({ entregas: [] })).map(x => x.ordem)).toEqual([0, 1, 2, 3])
  })
})
