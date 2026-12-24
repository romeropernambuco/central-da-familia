import { describe, expect, it } from 'vitest'
import {
  deQuemDependeOMes,
  fichasDoPlano,
  fraseDaFicha,
  LIMITE_DE_CONCENTRACAO,
  rendaLimpa,
  type FichaExtra,
  type FichaFonte,
} from './fontesDeRenda'
import { NBSP } from './formato'
import { futuro, type FuturoEntrada, type Imovel } from './futuro'
import { numerosRumo2029 } from './rumo2029'

// Família inventada, em centavos.
const imovel = (id: string, extra: Partial<Imovel> = {}): Imovel => ({
  id,
  dono: 'Teste',
  apelido: `sala ${id}`,
  valor: 50_000_000,
  uso: 'aluga',
  aluguel_bruto: 400_000,
  custos_mes: 50_000,
  vacancia: '0',
  tem_contrato: true,
  contrato_ate: '2029-12',
  venda_valor: null,
  venda_mes: null,
  venda_contrato: false,
  ...extra,
})
function familia(rendaCerta: number, imoveis: Imovel[] = [imovel('A')]): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    saldo_caixa: 360_000_000,
    aplicacoes: [],
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis,
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: 1_700_000,
      renda_certa_2029: rendaCerta,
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
  }
}
const extra = (id: string, limpoMes: number | null, mais: Partial<FichaExtra> = {}): FichaExtra => ({
  id,
  tipo: 'empresa',
  nome: `Fonte ${id}`,
  dono: 'Teste',
  brutoMes: null,
  limpoMes,
  certa: true,
  dia: 5,
  meses: null,
  ate: null,
  estimativa: false,
  ...mais,
})
const abrir = (e: FuturoEntrada, extras: FichaExtra[] = [], dias: Record<string, number> = {}) =>
  fichasDoPlano(e, futuro(e), extras, dias)
const somaCertas = (fichas: FichaFonte[]) => fichas.reduce((t, f) => t + (f.certa ? (f.limpoMes ?? 0) : 0), 0)
const ficha = (fichas: FichaFonte[], id: string) => fichas.find(f => f.id === id)
// (400.000 − 50.000) × (1 − 0,275)
const ALUGUEL_LIMPO = 253_750

describe('fichas do plano', () => {
  it('o total certo é o mesmo número de renda do motor, e as fichas certas somam esse total', () => {
    const e = familia(300_000, [imovel('A'), imovel('B', { contrato_ate: '2028-06' }), imovel('C', { uso: 'mora' })])
    const s = futuro(e)
    const motor = numerosRumo2029(s, e)
    const p = fichasDoPlano(e, s)
    expect(p.totalCerto).toBe(motor.renda)
    expect(somaCertas(p.fichas)).toBe(motor.renda)
    expect(p.gasto).toBe(motor.gasto_necessario)
    expect(p.falta).toBe(motor.falta_sem_margem)
    expect(p.acimaDoPlano).toBe(0)
  })

  it('a ficha das aplicações traz o que o guardado rende e pede o dia', () => {
    const e = familia(0, [])
    const s = futuro(e)
    expect(fichasDoPlano(e, s).fichas).toEqual([
      {
        id: 'aplicacoes',
        tipo: 'aplicacoes',
        nome: 'O que o guardado rende',
        dono: 'Família',
        brutoMes: null,
        limpoMes: s.renda_sustentavel,
        certa: true,
        dia: null,
        meses: null,
        ate: null,
        estimativa: true,
        falta: ['em que dia o rendimento cai na conta'],
      },
    ])
  })

  it('aluguel com contrato até dez/2029 é ficha certa, com o dia que o caderno guarda', () => {
    const p = abrir(familia(0), [], { A: 10 })
    expect(ficha(p.fichas, 'aluguel:A')).toEqual({
      id: 'aluguel:A',
      tipo: 'aluguel',
      nome: 'Aluguel de sala A',
      dono: 'Teste',
      brutoMes: 400_000,
      limpoMes: ALUGUEL_LIMPO,
      certa: true,
      dia: 10,
      meses: null,
      ate: '2029-12',
      estimativa: true,
      falta: [],
    })
    // só a ficha das aplicações ainda pede o dia
    expect(p.faltaInformar).toBe(1)
  })

  it('aluguel sem dia pede o dia; contrato curto aparece, mas fora do total certo', () => {
    const p = abrir(familia(0, [imovel('A', { contrato_ate: '2028-06' })]))
    const f = ficha(p.fichas, 'aluguel:A')!
    expect(f).toMatchObject({ certa: false, limpoMes: ALUGUEL_LIMPO, dia: null, ate: '2028-06' })
    expect(f.falta).toEqual(['em que dia o aluguel cai na conta'])
    expect(p.totalIncerto).toBe(ALUGUEL_LIMPO)
    expect(p.totalCerto).toBe(ficha(p.fichas, 'aplicacoes')!.limpoMes)
  })

  it('imóvel parado vira ficha incerta sem valor; onde a família mora e o vendido não viram ficha', () => {
    const parado = imovel('P', { uso: 'parado', aluguel_bruto: 0, tem_contrato: false, contrato_ate: null })
    const vendido = imovel('V', { venda_valor: 40_000_000, venda_mes: '2027-06', venda_contrato: true })
    const p = abrir(familia(0, [parado, imovel('M', { uso: 'mora' }), vendido]))
    expect(p.fichas.map(f => f.id)).toEqual(['aplicacoes', 'aluguel:P'])
    expect(ficha(p.fichas, 'aluguel:P')).toMatchObject({
      certa: false,
      limpoMes: null,
      brutoMes: null,
      falta: ['quanto alugaria por mês'],
    })
    expect(p.totalIncerto).toBe(0)
    expect(p.faltaInformar).toBe(2)
  })

  it('imóvel alugado sem valor de aluguel fica como falta informar, não como zero', () => {
    const p = abrir(familia(0, [imovel('A', { aluguel_bruto: 0 })]))
    expect(ficha(p.fichas, 'aluguel:A')).toMatchObject({
      limpoMes: null,
      brutoMes: null,
      falta: ['quanto é o aluguel por mês'],
    })
  })

  it('extras abaixo da renda certa: o resto vira a ficha sem origem, sem contar em dobro', () => {
    const e = familia(500_000, [])
    const p = abrir(e, [extra('academia', 200_000), extra('solar', 100_000)])
    expect(ficha(p.fichas, 'renda-certa-sem-ficha')).toMatchObject({
      tipo: 'renda_certa',
      limpoMes: 200_000,
      certa: true,
      dono: null,
      falta: ['de onde vem esta renda e de quem é'],
    })
    expect(p.acimaDoPlano).toBe(0)
    expect(p.totalCerto).toBe(numerosRumo2029(futuro(e), e).renda)
    expect(somaCertas(p.fichas)).toBe(p.totalCerto)
  })

  it('extras iguais à renda certa: nenhuma ficha sem origem e nada acima do plano', () => {
    const e = familia(300_000, [])
    const p = abrir(e, [extra('academia', 200_000), extra('solar', 100_000)])
    expect(ficha(p.fichas, 'renda-certa-sem-ficha')).toBeUndefined()
    expect(p.acimaDoPlano).toBe(0)
    expect(p.totalCerto).toBe(numerosRumo2029(futuro(e), e).renda)
    expect(somaCertas(p.fichas)).toBe(p.totalCerto)
  })

  it('extras acima da renda certa: o total continua o do motor e a diferença é avisada', () => {
    const e = familia(300_000, [])
    const p = abrir(e, [extra('academia', 200_000), extra('solar', 150_001)])
    expect(ficha(p.fichas, 'renda-certa-sem-ficha')).toBeUndefined()
    expect(p.acimaDoPlano).toBe(50_001)
    expect(p.totalCerto).toBe(numerosRumo2029(futuro(e), e).renda)
  })

  it('extra incerto e extra certo sem valor não entram na comparação com a renda certa', () => {
    const p = abrir(familia(300_000, []), [
      extra('talvez', 900_000, { certa: false }),
      extra('vazio', null),
      extra('certo', 100_000),
    ])
    expect(ficha(p.fichas, 'renda-certa-sem-ficha')!.limpoMes).toBe(200_000)
    expect(p.totalIncerto).toBe(900_000)
    expect(p.acimaDoPlano).toBe(0)
  })

  it('ficha com tudo faltando lista cada coisa e não inventa zero', () => {
    const p = abrir(familia(0, []), [extra('solar', null, { tipo: 'energia_solar', dono: null, dia: null })])
    const f = ficha(p.fichas, 'solar')!
    expect(f).toMatchObject({ dono: null, limpoMes: null, dia: null })
    expect(f.falta).toEqual(['de quem é', 'quanto entra limpo por mês', 'em que dia cai na conta'])
    expect(p.faltaInformar).toBe(2)
  })

  it('dia impossível, nome em branco e valor quebrado viram falta informar', () => {
    const p = abrir(familia(0, []), [extra('x', 100.5, { dono: '  ', dia: 32 })])
    expect(ficha(p.fichas, 'x')).toMatchObject({ dono: null, limpoMes: null, dia: null })
  })

  it('sem imóveis, sem extras e sem renda certa sobra só a ficha das aplicações', () => {
    const e = { ...familia(0), imoveis: undefined }
    const p = abrir(e)
    expect(p.fichas).toHaveLength(1)
    expect(p.totalIncerto).toBe(0)
    expect(p.totalCerto).toBe(numerosRumo2029(futuro(e), e).renda)
  })
})

describe('de quem depende o mês', () => {
  const certa = (id: string, limpoMes: number | null, certa = true): FichaFonte => ({
    ...extra(id, limpoMes, { certa }),
    falta: [],
  })

  it('uma fonte só é 100% e, se parar, falta o gasto inteiro', () => {
    const r = deQuemDependeOMes([certa('a', 800_000)], 1_000_000)
    expect(r.fontes).toEqual([{ id: 'a', nome: 'Fonte a', limpoMes: 800_000, parte: 100, seFalhar: 1_000_000 }])
    expect(r.maior?.id).toBe('a')
    expect(r.concentrada).toBe(true)
  })

  it('duas fontes iguais ficam com 50% cada', () => {
    const r = deQuemDependeOMes([certa('a', 500_000), certa('b', 500_000)], 1_000_000)
    expect(r.fontes.map(f => f.parte)).toEqual([50, 50])
    expect(r.fontes.map(f => f.seFalhar)).toEqual([500_000, 500_000])
  })

  it('ordena da que mais pesa para a que menos pesa e calcula o buraco ao centavo', () => {
    const r = deQuemDependeOMes([certa('pequena', 100_001), certa('grande', 600_000), certa('media', 299_999)], 950_000)
    expect(r.totalCerto).toBe(1_000_000)
    expect(r.fontes).toEqual([
      { id: 'grande', nome: 'Fonte grande', limpoMes: 600_000, parte: 60, seFalhar: 550_000 },
      { id: 'media', nome: 'Fonte media', limpoMes: 299_999, parte: 30, seFalhar: 249_999 },
      { id: 'pequena', nome: 'Fonte pequena', limpoMes: 100_001, parte: 10, seFalhar: 50_001 },
    ])
  })

  it('quando a renda cobre com sobra, perder uma fonte pequena não faz faltar', () => {
    const r = deQuemDependeOMes([certa('a', 900_000), certa('b', 100_000)], 800_000)
    expect(r.fontes.map(f => f.seFalhar)).toEqual([700_000, 0])
  })

  it('o limite de concentração vale só quando a maior passa dele', () => {
    expect(LIMITE_DE_CONCENTRACAO).toBe(40)
    const no_limite = deQuemDependeOMes([certa('a', 400), certa('b', 300), certa('c', 300)], 0)
    expect(no_limite.maior?.parte).toBe(40)
    expect(no_limite.concentrada).toBe(false)
    const acima = deQuemDependeOMes([certa('a', 401), certa('b', 300), certa('c', 299)], 0)
    expect(acima.maior?.parte).toBe(40.1)
    expect(acima.concentrada).toBe(true)
  })

  it('fonte incerta e fonte sem valor ficam fora', () => {
    const r = deQuemDependeOMes([certa('a', 500_000), certa('b', 900_000, false), certa('c', null)], 600_000)
    expect(r.fontes.map(f => f.id)).toEqual(['a'])
    expect(r.totalCerto).toBe(500_000)
  })

  it('lista vazia não tem maior nem concentração', () => {
    expect(deQuemDependeOMes([], 1_000_000)).toEqual({ fontes: [], totalCerto: 0, maior: null, concentrada: false })
  })
})

describe('renda limpa', () => {
  it('alíquota zero: o limpo é o bruto menos a despesa', () => {
    expect(rendaLimpa(300_000, { despesaMes: 50_000, aliquota: 0 })).toEqual({
      limpo: 250_000,
      imposto: 0,
      estimativa: true,
    })
  })

  it('alíquota de 27,5%, em texto ou número, ao centavo', () => {
    const esperado = { limpo: 253_750, imposto: 96_250, estimativa: true }
    expect(rendaLimpa(400_000, { despesaMes: 50_000, aliquota: '0.275' })).toEqual(esperado)
    expect(rendaLimpa(400_000, { despesaMes: 50_000, aliquota: 0.275 })).toEqual(esperado)
  })

  it('meio centavo arredonda para cima, e limpo mais imposto fecham com a base', () => {
    // 333 × 0,85 = 283,05; 10 × 0,725 = 7,25; 2 × 0,725 = 1,45; 1 × 0,5 = 0,5
    expect(rendaLimpa(333, { aliquota: '0.15' })).toMatchObject({ limpo: 283, imposto: 50 })
    expect(rendaLimpa(10, { aliquota: '0.275' })).toMatchObject({ limpo: 7, imposto: 3 })
    expect(rendaLimpa(2, { aliquota: '0.275' })).toMatchObject({ limpo: 1, imposto: 1 })
    expect(rendaLimpa(1, { aliquota: '0.5' })).toMatchObject({ limpo: 1, imposto: 0 })
  })

  it('despesa maior que o bruto dá zero, nunca negativo', () => {
    expect(rendaLimpa(100_000, { despesaMes: 150_000, aliquota: '0.15' })).toEqual({
      limpo: 0,
      imposto: 0,
      estimativa: true,
    })
  })

  it('recusa alíquota fora de 0 a 1 e valor que não é centavo inteiro', () => {
    expect(() => rendaLimpa(100, { aliquota: '1.5' })).toThrow(/Alíquota/)
    expect(() => rendaLimpa(100, { aliquota: -0.1 })).toThrow(/Alíquota/)
    expect(() => rendaLimpa(100, { aliquota: 'quinze' })).toThrow(/Alíquota/)
    expect(() => rendaLimpa(100.5, { aliquota: '0.15' })).toThrow(/centavos/)
    expect(() => rendaLimpa(-1, { aliquota: '0.15' })).toThrow(/centavos/)
  })
})

describe('frase da ficha', () => {
  const base: FichaFonte = {
    ...extra('sala', 223_300, { nome: 'Aluguel da sala', dia: 10, ate: '2029-12' }),
    falta: [],
  }

  it('ficha completa diz o valor, o dia e até quando é certa', () => {
    expect(fraseDaFicha(base)).toBe(`Aluguel da sala: R$${NBSP}2.233 limpos por mês, cai no dia 10, certo até dez/29.`)
  })

  it('sem valor diz o que falta e não mostra zero', () => {
    const frase = fraseDaFicha({ ...base, nome: 'Energia solar', limpoMes: null })
    expect(frase).toBe('Energia solar: falta informar quanto entra por mês.')
    expect(frase).not.toMatch(/R\$|\d/)
  })

  it('imóvel parado pergunta quanto alugaria', () => {
    const parado = imovel('P', { uso: 'parado', aluguel_bruto: 0, tem_contrato: false, contrato_ate: null })
    const f = ficha(abrir(familia(0, [parado])).fichas, 'aluguel:P')!
    expect(fraseDaFicha(f)).toBe('Aluguel de sala P: falta informar quanto alugaria por mês.')
  })

  it('sem dia e incerta: avisa as duas coisas', () => {
    expect(fraseDaFicha({ ...base, dia: null, certa: false })).toBe(
      `Aluguel da sala: R$${NBSP}2.233 limpos por mês, falta informar o dia em que cai, ainda não é certo.`,
    )
  })

  it('certa sem data de fim não inventa prazo', () => {
    expect(fraseDaFicha({ ...base, ate: null })).toBe(`Aluguel da sala: R$${NBSP}2.233 limpos por mês, cai no dia 10.`)
  })
})
