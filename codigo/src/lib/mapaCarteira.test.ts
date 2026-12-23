import { describe, expect, it } from 'vitest'
import type { FuturoEntrada } from './futuro'
import { liberacao } from './liberacao'
import {
  cofrinhosAteHoje,
  contasComData,
  deOndeSai,
  lerReserva,
  mapaDaConta,
  partesDaConta,
  perdeEm2029,
  situacaoReserva,
} from './mapaCarteira'

// Valores inventados. Hoje = 23/12/2026.
const HOJE = '2026-12-23'

describe('a reserva de emergência', () => {
  it('sem nada guardado vale 6 meses e o custo do mês falta informar', () => {
    for (const v of [undefined, null, {}, 'x', { meses: 0, custoMes: -1 }, { meses: 2.5 }, { meses: 99 }])
      expect(lerReserva(v)).toEqual({ meses: 6, custoMes: null })
    expect(lerReserva({ meses: 12, custoMes: 10000 })).toEqual({ meses: 12, custoMes: 10000 })
  })

  it('sem o custo do mês não há conta, e nunca vira zero', () => {
    expect(situacaoReserva(lerReserva({}), { livre: 50000 })).toBeNull()
  })

  it('diz quantos meses aguenta e quanto falta', () => {
    const s = situacaoReserva({ meses: 6, custoMes: 10000 }, { livre: 45000 })
    expect(s).toEqual({ meta: 60000, livre: 45000, aguenta: 4.5, falta: 15000, completa: false })
  })

  it('arredonda os meses para baixo: 5,99 não vira 6', () => {
    const s = situacaoReserva({ meses: 6, custoMes: 10000 }, { livre: 59900 })!
    expect(s.aguenta).toBe(5.9)
    expect(s.completa).toBe(false)
  })

  it('completa exatamente na meta e continua contando acima dela', () => {
    expect(situacaoReserva({ meses: 6, custoMes: 10000 }, { livre: 60000 })).toMatchObject({ aguenta: 6, falta: 0 })
    expect(situacaoReserva({ meses: 6, custoMes: 10000 }, { livre: 80000 })).toMatchObject({
      aguenta: 8,
      completa: true,
    })
  })

  it('aplicação travada, mesmo sem data, não segura a reserva', () => {
    const l = liberacao(
      [
        { saldo: 20000, liquidez: 'diaria', vence_em: null },
        { saldo: 90000, liquidez: 'vencimento', vence_em: null },
        { saldo: 90000, liquidez: 'vencimento', vence_em: '2028-01-10' },
      ],
      HOJE,
    )
    expect(situacaoReserva({ meses: 6, custoMes: 10000 }, l)!.aguenta).toBe(2)
  })
})

const conta = (extra: object) => ({
  id: 'c',
  nome: 'IPTU',
  valor: 3000,
  mes: 1,
  dia: 10,
  parcelas: 1,
  pagas: [],
  ...extra,
})
const viagem = (extra: object) => ({
  id: 'v',
  nome: 'Praia',
  mes: '2027-02',
  compra: '2026-12',
  pacote: 4000,
  parcelas: 4,
  custos_la: 6000,
  situacao: 'planejando',
  criada: '2026-09',
  ...extra,
})

describe('o que já tem dono', () => {
  it('conta do ano: entra a que vence em até 30 dias; a paga e a distante não entram', () => {
    expect(contasComData([conta({})], HOJE)).toEqual([{ nome: 'IPTU', valor: 3000, dia: '2027-01-10' }])
    expect(contasComData([conta({ mes: 6 })], HOJE)).toEqual([])
    expect(contasComData([conta({ mes: 12, dia: 28, pagas: ['2026'] })], HOJE)).toEqual([])
  })

  it('conta parcelada separa só uma parcela; vencida sem pagar continua com dono', () => {
    expect(contasComData([conta({ parcelas: 10 })], HOJE)[0].valor).toBe(300)
    expect(contasComData([conta({ mes: 12, dia: 15 })], HOJE)[0].dia).toBe('2026-12-15')
  })

  it('cofrinho da viagem: soma as partes desde que foi planejada até este mês', () => {
    // R$ 6.000 em 6 partes (set a fev): até dezembro são 4
    expect(cofrinhosAteHoje([viagem({})], HOJE)).toEqual([{ nome: 'Praia', valor: 4000 }])
  })

  it('viagem feita ou de mês passado não prende dinheiro', () => {
    expect(cofrinhosAteHoje([viagem({ situacao: 'feita' }), viagem({ mes: '2026-11' })], HOJE)).toEqual([])
  })

  it('cadastro estragado não derruba o mapa', () => {
    const p = partesDaConta({ faturas: [], contasAno: 'x', viagens: null, livreDoMes: -50, hoje: HOJE })
    expect(p.map(x => [x.id, x.valor])).toEqual([
      ['faturas', 0],
      ['contas', 0],
      ['dia', 0],
      ['viagens', 0],
    ])
  })
})

const partes = partesDaConta({
  faturas: [{ cartao: 'Azul', vencimento: '2026-12-28', total: 7400.1, conferir: true }],
  contasAno: [conta({})],
  viagens: [viagem({})],
  livreDoMes: 2600.2,
  hoje: HOJE,
})

describe('o dinheiro da conta', () => {
  it('as partes mais o livre dão sempre o saldo, no centavo', () => {
    const m = mapaDaConta(20000.35, partes)
    expect(m.comDono).toBe(17000.3)
    expect(m.livre).toBe(3000.05)
    expect(m.falta).toBe(0)
  })

  it('se as partes passam do saldo, nada está livre e mostra quanto falta', () => {
    expect(mapaDaConta(15000, partes)).toMatchObject({ livre: 0, falta: 2000.3 })
  })

  it('a compra tira primeiro do livre e deixa as faturas por último', () => {
    const m = mapaDaConta(20000.3, partes)
    expect(deOndeSai(2000, m, partes)).toEqual({ doLivre: 2000, tira: [] })
    expect(deOndeSai(8000, m, partes)).toEqual({
      doLivre: 3000,
      tira: [
        { id: 'viagens', valor: 4000 },
        { id: 'dia', valor: 1000 },
      ],
    })
    const tudo = deOndeSai(20000.3, m, partes)
    expect(tudo.tira[tudo.tira.length - 1]).toEqual({ id: 'faturas', valor: 7400.1 })
  })
})

describe('o efeito em 2029', () => {
  const e: FuturoEntrada = {
    hoje: HOJE,
    saldo_caixa: 100_000_000,
    aplicacoes: [],
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: 1_000_000,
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
  }

  it('gastar mais hoje tira mais de 2029, e não mexe no plano original', () => {
    const copia = JSON.stringify(e)
    const pouco = perdeEm2029(e, 10000)
    const muito = perdeEm2029(e, 50000)
    expect(pouco).toBeGreaterThan(0)
    expect(muito).toBeGreaterThan(pouco * 4)
    expect(perdeEm2029(e, 0)).toBe(0)
    expect(JSON.stringify(e)).toBe(copia)
  })
})
