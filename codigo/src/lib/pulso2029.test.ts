import { describe, expect, it } from 'vitest'
import type { FuturoEntrada } from './futuro'
import { futuro } from './futuro'
import { recadoDoPulso, responder } from './frasesDoPulso'
import { numerosRumo2029 } from './rumo2029'
import {
  caminhos,
  comFotoDoMes,
  custoDaCompra,
  custoDeGastar,
  faltaParaFoto,
  lerFotos,
  lerPulso,
  menorCorte,
  tirarFoto,
  type Fotos,
} from './pulso2029'

// Família inventada, em centavos.
const REC = (id: string, mes: string, valor: number) => ({
  id,
  dono: '',
  valor,
  mes_previsto: mes,
  mes_novo: null,
  certo: true,
  recebido: false,
})
const meses = (de: number) =>
  Array.from({ length: 24 }, (_, i) => `${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`).slice(
    de,
  )
function entrada(hoje: string, muda: (e: FuturoEntrada) => void = () => {}): FuturoEntrada {
  const e: FuturoEntrada = {
    hoje,
    saldo_caixa: 5_000_000,
    aplicacoes: [],
    recebimentos: ['2026-12', ...meses(0)].map(m => REC(`s:${m}`, m, 2_000_000)),
    compromissos: [{ mes: '2027-12', valor: 180_000, tipo: 'folha_13' }],
    dividas: [],
    desvios: [],
    desejos: [
      {
        id: 'd',
        dono: '',
        valor: 3_000_000,
        mes: '2027-08',
        volta_de: 'nada',
        volta: 0,
        volta_mes: null,
        antecipado: null,
        volta_certa: false,
      },
    ],
    parametros: {
      mes_base: '2026-11',
      virada: '2029-01',
      gasto_2029_hoje: 1_500_000,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2026: '0.14', 2027: '0.12', 2028: '0.10' },
      ipca_ano: { 2026: '0.045', 2027: '0.04', 2028: '0.04' },
      aliq_proj: '0.225',
      piso_meses: 6,
      teto_mes: 1_200_000,
      mes_reajuste: 1,
    },
    imoveis: [
      {
        id: 'i',
        dono: '',
        apelido: 'Sala',
        valor: 40_000_000,
        uso: 'aluga',
        aluguel_bruto: 300_000,
        custos_mes: 0,
        vacancia: '0',
        tem_contrato: true,
        contrato_ate: '2029-12',
        venda_valor: null,
        venda_mes: null,
        venda_contrato: false,
      },
    ],
  }
  muda(e)
  return e
}
const falta = (e: FuturoEntrada) => numerosRumo2029(futuro(e), e).falta_com_margem!
const novembro = entrada('2026-11-20')
/** Dezembro exatamente como o plano de novembro previa. */
const comoPrevisto = futuro(novembro).linha[0].saldo_final
const dezembro = (muda: (e: FuturoEntrada) => void = () => {}) =>
  entrada('2026-12-20', e => {
    e.saldo_caixa = comoPrevisto
    e.recebimentos = e.recebimentos.filter(r => r.mes_previsto > '2026-12')
    muda(e)
  })
const fotos: Fotos = comFotoDoMes({}, tirarFoto(novembro)!)
const partes = (e: FuturoEntrada) => lerPulso(e, fotos)!.antes!.partes
const soma = (l: { efeito: number }[]) => l.reduce((s, p) => s + p.efeito, 0)

describe('Pulso de 2029: a comparação', () => {
  it('primeiro mês: só a posição de hoje, sem causa nenhuma', () => {
    const p = lerPulso(novembro, {})!
    expect(p.antes).toBeNull()
    expect(p.falta).toBe(Math.round(falta(novembro) / 100))
    expect(recadoDoPulso(p).titulo).toBe('Falta informar: começo a comparar no mês que vem.')
  })
  it('o número é o mesmo do quadro Plano 2029, e a foto guarda esse número', () => {
    expect(fotos['2026-11'].falta).toBe(falta(novembro))
  })
  it('mês que correu como o plano previa: 2029 fica igual e nada é culpado', () => {
    const p = lerPulso(dezembro(), fotos)!
    expect(Math.abs(p.antes!.mudou)).toBeLessThanOrEqual(1)
    expect(p.antes!.partes.every(x => Math.abs(x.efeito) <= 1)).toBe(true)
  })
  it('gastou mais que o previsto: aparece só em Guardado, uma vez', () => {
    const e = dezembro(x => void (x.saldo_caixa -= 1_000_000))
    const l = partes(e).filter(p => Math.abs(p.efeito) > 1)
    expect(l.map(p => p.causa)).toEqual(['guardado'])
    expect(l[0].efeito).toBeLessThan(0)
  })
  const MUDANCAS: [string, (e: FuturoEntrada) => void, 1 | -1][] = [
    ['recebimentos', e => void e.recebimentos.push(REC('novo', '2027-05', 4_000_000)), 1],
    ['imoveis', e => void (e.imoveis![0].aluguel_bruto += 50_000), 1],
    ['gasto', e => void (e.parametros.gasto_2029_hoje += 90_000), -1],
    ['gasto', e => void (e.parametros.teto_mes -= 90_000), 1],
    ['viagens', e => void e.desvios.push({ mes: '2027-07', valor: 2_000_000, origem: 'x' }), -1],
    ['desejos', e => void (e.desejos = []), 1],
    ['taxas', e => void (e.parametros.taxa_bruta_ano = { 2026: '0.14', 2027: '0.09', 2028: '0.08' }), -1],
  ]
  it.each(MUDANCAS)('mudar %s aponta para a causa certa', (causa, muda, sinal) => {
    const maior = partes(dezembro(muda))[0]
    expect(maior.causa).toBe(causa)
    expect(Math.sign(maior.efeito)).toBe(sinal)
  })
  it('a soma das partes é a diferença inteira, com tudo mudando junto', () => {
    for (const sobra of [0, 333_33, -2_345_678]) {
      const e = dezembro(x => {
        MUDANCAS.forEach(([, muda]) => muda(x))
        x.saldo_caixa += sobra
      })
      const p = lerPulso(e, fotos)!
      expect(soma(p.antes!.partes)).toBe(p.antes!.mudou)
      expect(p.antes!.mudou).toBe(p.antes!.falta - p.falta)
      expect(Math.abs(p.antes!.partes.find(x => x.causa === 'outros')?.efeito ?? 0)).toBeLessThanOrEqual(2)
    }
  })
  it('foto que não dá para separar em causas: a diferença inteira vai em outros motivos', () => {
    const quebrada = { ...fotos['2026-11'], taxas: { ...fotos['2026-11'].taxas, taxa_bruta_ano: {} } }
    const p = lerPulso(
      dezembro(e => void (e.saldo_caixa -= 1_000_000)),
      { '2026-11': quebrada },
    )!
    expect(p.antes!.partes).toEqual([{ causa: 'outros', efeito: p.antes!.mudou }])
  })
  it('só compara com o mês passado: foto de dois meses atrás não serve', () => {
    expect(lerPulso(dezembro(), { '2026-10': fotos['2026-11'] })!.antes).toBeNull()
  })
})

describe('Pulso de 2029: a foto', () => {
  it('não troca a foto que o mês já tem, nem mexe em mês fechado', () => {
    const outra = { ...tirarFoto(novembro)!, falta: 1 }
    expect(comFotoDoMes(fotos, outra)).toBe(fotos)
    const dez = comFotoDoMes(fotos, tirarFoto(dezembro())!)
    expect(dez['2026-11']).toBe(fotos['2026-11'])
    expect(comFotoDoMes(dez, outra)).toBe(dez)
  })
  it('guarda no máximo 13 meses e tira o mais velho', () => {
    let l: Fotos = {}
    for (const m of meses(0).slice(0, 15)) l = comFotoDoMes(l, { ...fotos['2026-11'], dia: `${m}-02` })
    expect(Object.keys(l)).toHaveLength(13)
    expect(Object.keys(l)[0]).toBe('2027-03')
  })
  it('só tem números, dia e taxas: nenhum nome da família', () => {
    expect(JSON.stringify(fotos)).not.toContain('Sala')
    expect(Object.keys(fotos['2026-11']).sort()).toEqual(['dia', 'esperado', 'falta', 'grupos', 'mes_inteiro', 'taxas'])
  })
  it('sobrevive a ir e voltar do banco; o que veio estragado sai', () => {
    expect(lerFotos(JSON.parse(JSON.stringify(fotos)))).toEqual(fotos)
    expect(lerFotos({ '2026-11': { dia: '2026-11-01', falta: 3 }, abc: fotos['2026-11'] })).toEqual({})
    expect(lerFotos(null)).toEqual({})
  })
  it('número provisório não vira foto', () => {
    expect(faltaParaFoto(['dinheiro parado na conta (por ora, R$ 0)'])).toBe('o saldo da conta')
    expect(faltaParaFoto(['imposto do aluguel (por ora, 27,5%)'])).toBeNull()
  })
  it('sem conta possível ou depois da virada: sem foto', () => {
    expect(tirarFoto(entrada('2026-11-20', e => void (e.parametros.taxa_real_trabalho = '0')))).toBeNull()
    expect(tirarFoto(entrada('2029-02-01'))).toBeNull()
  })
})

describe('Pulso de 2029: decisões e perguntas', () => {
  const e = dezembro(x => void (x.imoveis![0] = { ...x.imoveis![0], tem_contrato: false, contrato_ate: null }))
  it('a primeira decisão é a que mais ajuda, e casa onde a família mora não entra', () => {
    const l = caminhos(e)
    expect(l.map(c => c.tipo).sort()).toEqual(['alugar', 'desistir', 'gastar_menos'])
    expect(l.map(c => c.ajuda)).toEqual(l.map(c => c.ajuda).sort((a, b) => b - a))
    expect(caminhos(dezembro(x => void (x.imoveis![0].uso = 'mora'))).some(c => c.tipo === 'alugar')).toBe(false)
  })
  it('o menor corte resolve, e 10 reais a menos não resolveriam', () => {
    const corte = menorCorte(e, 0)!
    const com = (v: number) => falta({ ...e, parametros: { ...e.parametros, gasto_2029_hoje: 1_500_000 - v * 100 } })
    expect(Math.round(com(corte) / 100)).toBeLessThanOrEqual(0)
    expect(Math.round(com(corte - 10) / 100)).toBeGreaterThan(0)
  })
  it('compra e gasto do guardado tiram de 2029; sem o dinheiro, não inventa conta', () => {
    expect(custoDaCompra(e, 10, 1000)).toBeGreaterThan(0)
    expect(custoDeGastar(e, 10_000)).toBeGreaterThan(0)
    const pouco = dezembro(x => void (x.saldo_caixa = 100))
    expect(custoDeGastar(pouco, 10_000)).toBeNull()
    expect(responder('gastar', pouco, lerPulso(pouco, fotos)!)[0]).toMatch(/^Não há/)
  })
})
