import { describe, expect, it } from 'vitest'
import { futuro, type Desejo, type FuturoEntrada, type Imovel } from './futuro'
import { menorConjunto, montarMesa, type Decisao } from './mesaDecisoes'
import { numerosRumo2029 } from './rumo2029'

// Família inventada, em centavos.
const imovel = (id: string, extra: Partial<Imovel> = {}): Imovel => ({
  id,
  dono: 'Teste',
  apelido: `Imóvel ${id}`,
  valor: 50_000_000,
  uso: 'parado',
  aluguel_bruto: 0,
  custos_mes: 50_000,
  vacancia: '0',
  tem_contrato: false,
  contrato_ate: null,
  venda_valor: null,
  venda_mes: null,
  venda_contrato: false,
  ...extra,
})
const carro = (extra: Partial<Desejo> = {}): Desejo => ({
  id: 'carro',
  dono: 'Teste',
  valor: 9_000_000,
  mes: '2027-06',
  volta_de: 'nada',
  volta: 0,
  volta_mes: null,
  antecipado: null,
  volta_certa: false,
  situacao: 'pensando',
  ...extra,
})
function familia(gasto: number, extra: Partial<FuturoEntrada> = {}): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    saldo_caixa: 360_000_000,
    aplicacoes: [],
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [carro()],
    imoveis: [imovel('A'), imovel('B')],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: gasto,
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
const alugarA: Decisao = { id: 'alugar', tipo: 'alugar', imovel: 'A', aluguel: 300_000, mes: '2027-03' }
const venderB: Decisao = { id: 'vender', tipo: 'vender', imovel: 'B', valor: 50_000_000, mes: '2027-06' }
const gastarMenos: Decisao = { id: 'gastar', tipo: 'gastar_menos', valor: 50_000 }
const guardar: Decisao = { id: 'guardar', tipo: 'guardar', valor: 100_000 }
const adiar: Decisao = { id: 'adiar', tipo: 'adiar', desejo: 'carro', mes: '2028-06' }
const TODAS = [alugarA, venderB, gastarMenos, guardar, adiar]
const ids = (l: Decisao[]) => l.map(d => d.id)
const falta = (e: FuturoEntrada, l: Decisao[]) => montarMesa(e, l, ids(l)).agora.falta!

describe('mesa de decisões', () => {
  it('sem decisão ligada é o mesmo número do Rumo a 2029', () => {
    const e = familia(1_700_000)
    const m = montarMesa(e, TODAS, [])
    expect(m.agora).toEqual(m.oficial)
    expect(m.agora.falta).toBe(numerosRumo2029(futuro(e), e).falta_com_margem)
  })

  it('nunca muda o plano oficial', () => {
    const e = familia(1_700_000)
    const antes = structuredClone(e)
    montarMesa(e, TODAS, ids(TODAS))
    menorConjunto(e, TODAS)
    expect(e).toEqual(antes)
  })

  it('cada decisão ajuda sozinha, e ligadas juntas ajudam mais que qualquer uma', () => {
    const m = montarMesa(familia(1_700_000), TODAS, ids(TODAS))
    const total = m.oficial.falta! - m.agora.falta!
    for (const d of m.decisoes) {
      expect(d.erro, d.id).toBeNull()
      expect(d.sozinha!, d.id).toBeGreaterThan(0)
      expect(total, d.id).toBeGreaterThan(d.sozinha!)
    }
  })

  it('"junto" é a diferença entre ter e não ter a decisão no conjunto ligado', () => {
    const e = familia(1_700_000)
    const m = montarMesa(e, [venderB, gastarMenos], ['vender'])
    const comAsDuas = falta(e, [venderB, gastarMenos])
    expect(m.decisoes[1].junto).toBe(Math.round(m.agora.falta! - comAsDuas))
    expect(m.decisoes[0].junto).toBe(m.decisoes[0].sozinha)
  })

  it('adiar para depois da virada não faz a compra sumir: conta como dezembro de 2028', () => {
    const e = familia(1_700_000)
    const para = (mes: string) => falta(e, [{ id: 'x', tipo: 'adiar', desejo: 'carro', mes }])
    expect(para('2031-05')).toBe(para('2028-12'))
    expect(para('2031-05')).toBeGreaterThan(falta(e, [{ id: 'x', tipo: 'desistir', desejo: 'carro' }]))
  })

  it('avisa o desejo que o plano já deixa fora da conta', () => {
    const e = familia(1_700_000, { desejos: [carro({ mes: '2030-01' }), carro({ id: 'feito', situacao: 'feito' })] })
    expect(montarMesa(e, [], []).foraDaConta).toEqual(['carro'])
  })

  it('ao adiar, a venda que paga parte da compra anda junto', () => {
    const e = familia(1_700_000, {
      desejos: [carro({ volta_de: 'venda', volta: 9_000_000, volta_mes: '2027-06', volta_certa: true })],
    })
    // compra e volta iguais no mesmo mês: adiar não muda nada
    expect(falta(e, [adiar])).toBe(montarMesa(e, [], []).oficial.falta)
  })

  it('renovar o aluguel mantém o que o contrato de hoje já garante, sem contar em dobro', () => {
    const alugado = (contrato_ate: string) =>
      familia(1_700_000, {
        imoveis: [imovel('A', { uso: 'aluga', aluguel_bruto: 300_000, tem_contrato: true, contrato_ate })],
      })
    const renova: Decisao = { id: 'alugar', tipo: 'alugar', imovel: 'A', aluguel: 300_000, mes: '2028-01' }
    // mesmo valor, sem mês vazio: igual a ter um contrato só, até o fim de 2029
    const umContratoSo = montarMesa(alugado('2029-12'), [], []).oficial.falta!
    expect(falta(alugado('2027-12'), [renova])).toBe(umContratoSo)
    expect(falta(alugado('2028-06'), [renova])).toBe(umContratoSo)
    expect(montarMesa(alugado('2029-12'), [renova], ['alugar']).decisoes[0].erro).toMatch(/já tem contrato/)
  })

  it('duas decisões sobre o mesmo imóvel não valem juntas', () => {
    const venderA: Decisao = { id: 'venderA', tipo: 'vender', imovel: 'A', valor: 50_000_000, mes: '2027-06' }
    const e = familia(1_700_000)
    const m = montarMesa(e, [alugarA, venderA], ['alugar', 'venderA'])
    expect(m.decisoes[1]).toMatchObject({ ligada: false, erro: 'Outra decisão ligada já mexe nesta mesma coisa.' })
    expect(m.agora.falta).toBe(falta(e, [alugarA]))
  })

  it('a casa onde a família mora não entra como aluguel nem venda: faltaria o custo de morar em outro lugar', () => {
    const venderA: Decisao = { id: 'venderA', tipo: 'vender', imovel: 'A', valor: 900_000_000, mes: '2027-06' }
    const e = familia(1_700_000, { imoveis: [imovel('A', { uso: 'mora' }), imovel('B')] })
    for (const d of [alugarA, venderA]) {
      const m = montarMesa(e, [d], [d.id])
      expect(m.agora, d.id).toEqual(m.oficial)
      expect(m.decisoes[0], d.id).toMatchObject({ ligada: false, sozinha: null, junto: null })
      expect(m.decisoes[0].erro, d.id).toMatch(/família mora/)
    }
    expect(menorConjunto(e, [venderA])).toBeNull()
    // controle: o mesmo imóvel, se a família não mora nele, continua valendo
    expect(menorConjunto(familia(1_700_000), [venderA])).toEqual(['venderA'])
  })

  it.each<[string, Decisao]>([
    ['valor zero', { id: 'x', tipo: 'guardar', valor: 0 }],
    ['mês que já passou', { id: 'x', tipo: 'entrada', valor: 100, mes: '2026-12' }],
    ['dinheiro que chega tarde', { id: 'x', tipo: 'entrada', valor: 100, mes: '2029-01' }],
    ['imóvel que não existe', { id: 'x', tipo: 'vender', imovel: 'Z', valor: 100, mes: '2027-06' }],
    ['desejo que não existe', { id: 'x', tipo: 'desistir', desejo: 'Z' }],
    ['adiar para antes', { id: 'x', tipo: 'adiar', desejo: 'carro', mes: '2027-02' }],
    ['corte maior que o gasto', { id: 'x', tipo: 'gastar_menos', valor: 9_000_000 }],
  ])('decisão com problema fica fora da conta e diz o motivo: %s', (_nome, d) => {
    const m = montarMesa(familia(1_700_000), [d], ['x'])
    expect(m.agora).toEqual(m.oficial)
    expect(m.decisoes[0]).toMatchObject({ ligada: false, sozinha: null, erro: expect.any(String) })
  })

  it('o menor conjunto fecha 2029, e nenhum conjunto menor fecha', () => {
    let testou = 0
    for (let gasto = 900_000; gasto <= 2_000_000; gasto += 150_000) {
      const e = familia(gasto)
      const r = menorConjunto(e, TODAS)
      const fecha = (l: string[]) => montarMesa(e, TODAS, l).agora.fecha
      if (r === null) {
        expect(fecha(ids(TODAS))).toBe(false)
        continue
      }
      expect(fecha(r)).toBe(true)
      if (r.length < 2) continue
      testou++
      for (let bits = 0; bits < 1 << TODAS.length; bits++) {
        const l = ids(TODAS.filter((_, i) => (bits >> i) & 1))
        if (l.length < r.length) expect(fecha(l), `${gasto}: ${l.join('+')}`).toBe(false)
      }
    }
    expect(testou).toBeGreaterThan(0)
  })

  it('plano que já fecha não pede decisão; plano impossível responde que não há saída', () => {
    expect(menorConjunto(familia(300_000), TODAS)).toEqual([])
    expect(menorConjunto(familia(9_000_000), TODAS)).toBeNull()
  })

  it('recusa mais de 8 decisões', () => {
    const nove = Array.from({ length: 9 }, (_, i): Decisao => ({ id: String(i), tipo: 'guardar', valor: 100 }))
    expect(() => montarMesa(familia(1_700_000), nove, [])).toThrow(/8 decisões/)
  })
})
