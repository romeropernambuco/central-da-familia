// Família sem meta (regra do dono, 22/11/2026: "o sistema tem que identificar"): quando daria para viver do que rende.
import { describe, expect, it } from 'vitest'
import { futuro, proximoMes, type Desejo, type FuturoEntrada, type LinhaMes } from './futuro'
import { fraseViverDeRenda, quandoViveDeRenda } from './viverDeRenda'

const linhaCom = (ini: number, sobra: number, meses: number, rende = 0): LinhaMes[] =>
  Array.from({ length: meses }, (_, i) => {
    const m = `2027-${String(i + 1).padStart(2, '0')}`
    const s0 = ini + i * (sobra + rende)
    return {
      mes: m,
      saldo_inicial: s0,
      rendimento: rende,
      recebimentos: 0,
      teto: 0,
      compromissos: 0,
      dividas: 0,
      desvios: 0,
      retornos: 0,
      saldo_final: s0 + sobra + rende,
      piso: 0,
      fica_devendo: 0,
      devendo_ate: null,
    }
  })

describe('quando a família viveria do que rende, sem meta escolhida', () => {
  it('a sobra média sai da linha do plano, sem o rendimento', () => {
    const v = quandoViveDeRenda(linhaCom(10_000_000, 200_000, 12, 50_000), {
      gasto: 500_000,
      taxaRealAnual: 0.04,
      margem: 0.1,
      alugueis: 0,
    })!
    expect(v.sobraMes).toBe(200_000)
    expect(v.jaCobre).toBe(false)
    // precisa de ~R$ 5.500 por mês a 4% real: perto de R$ 1,68 milhão; com R$ 100 mil e R$ 2 mil de sobra, leva décadas
    expect(v.mes! > '2050-01').toBe(true)
    expect(fraseViverDeRenda(v)).toMatch(
      /^Sem meta escolhida: gastando R\$ 5\.000 por mês e guardando R\$ 2\.000, daria para viver do que rende em [a-z]{3}\/20\d\d\./,
    )
  })

  it('aluguel ajuda: com os aluguéis cobrindo quase tudo, chega bem antes', () => {
    const base = { gasto: 500_000, taxaRealAnual: 0.04, margem: 0.1 }
    const sem = quandoViveDeRenda(linhaCom(10_000_000, 200_000, 12), { ...base, alugueis: 0 })!
    const com = quandoViveDeRenda(linhaCom(10_000_000, 200_000, 12), { ...base, alugueis: 400_000 })!
    expect(com.mes! < sem.mes!).toBe(true)
  })

  it('já cobre hoje', () => {
    const v = quandoViveDeRenda(linhaCom(300_000_000, 0, 3), {
      gasto: 500_000,
      taxaRealAnual: 0.04,
      margem: 0.1,
      alugueis: 0,
    })!
    expect(v.jaCobre).toBe(true)
    expect(fraseViverDeRenda(v)).toContain('já dá para viver do que rende')
  })

  it('sem sobra e sem guardado que chegue: não chega em 40 anos', () => {
    const v = quandoViveDeRenda(linhaCom(1_000_000, -10_000, 6), {
      gasto: 500_000,
      taxaRealAnual: 0.04,
      margem: 0.1,
      alugueis: 0,
    })!
    expect(v.mes).toBeNull()
    expect(fraseViverDeRenda(v)).toContain('não daria para viver do que rende em 40 anos')
  })

  it('sem linha, sem gasto ou sem taxa: nada a dizer', () => {
    expect(quandoViveDeRenda([], { gasto: 1, taxaRealAnual: 0.04, margem: 0, alugueis: 0 })).toBeNull()
    expect(quandoViveDeRenda(linhaCom(1, 1, 1), { gasto: 0, taxaRealAnual: 0.04, margem: 0, alugueis: 0 })).toBeNull()
  })
})

// Decisão do dono (21/12/2026): "contar uma vez só. A venda entra apenas no mês dela, sem ser espalhada na média."
describe('dinheiro que entra ou sai uma vez só não entra no "guardando por mês"', () => {
  const mesesDe = (de: string, ate: string) => {
    const out: string[] = []
    for (let m = de; m <= ate; m = proximoMes(m)) out.push(m)
    return out
  }
  const recebe = (id: string, mes: string, valor: number) => ({
    id,
    dono: 'Teste',
    valor,
    mes_previsto: mes,
    mes_novo: null,
    certo: true,
    recebido: false,
  })
  const salario = mesesDe('2027-01', '2028-12').map(m => recebe(`renda:1@${m}`, m, 1_800_000))
  const venda = recebe('venda', '2027-06', 60_000_000)
  const compra: Desejo = {
    id: 'carro',
    dono: 'Teste',
    valor: 9_000_000,
    mes: '2027-09',
    volta_de: 'nada',
    volta: 0,
    volta_mes: null,
    antecipado: null,
    volta_certa: false,
    situacao: 'pensando',
  }
  const familia = (extra: Partial<FuturoEntrada> = {}): FuturoEntrada => ({
    hoje: '2026-12-23',
    saldo_caixa: 80_000_000,
    aplicacoes: [],
    recebimentos: salario,
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: [],
    parametros: {
      mes_base: '2026-12',
      virada: '2029-01',
      gasto_2029_hoje: 1_500_000,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
      ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
      aliq_proj: '0.225',
      piso_meses: 6,
      teto_mes: 1_500_000,
      mes_reajuste: 1,
    },
    ...extra,
  })
  const medir = (e: FuturoEntrada) =>
    quandoViveDeRenda(futuro(e).linha, { gasto: 1_500_000, taxaRealAnual: 0.04, margem: 0.1, alugueis: 0 })!
  const base = medir(familia())

  it('só salário: o que se repete continua na conta', () => {
    expect(base.sobraMes).toBeGreaterThan(0)
  })

  it('venda única: o "guardando por mês" não muda, e a data melhora porque a venda conta no mês dela', () => {
    const v = medir(familia({ recebimentos: [...salario, venda] }))
    expect(v.sobraMes).toBe(base.sobraMes)
    expect(v.mes! < base.mes!).toBe(true)
  })

  it('compra única: o "guardando por mês" não muda, e a data piora', () => {
    const v = medir(familia({ desejos: [compra] }))
    expect(v.sobraMes).toBe(base.sobraMes)
    expect(v.mes! > base.mes!).toBe(true)
  })

  it('compra com volta certa: a saída e a volta ficam fora da média', () => {
    const comVolta: Desejo = { ...compra, volta_de: 'venda', volta: 4_000_000, volta_mes: '2027-11', volta_certa: true }
    expect(medir(familia({ desejos: [comVolta] })).sobraMes).toBe(base.sobraMes)
  })

  it('receita mensal cadastrada (id e id@mês) se repete: fica na média', () => {
    const mensal = mesesDe('2027-01', '2028-12').map((m, i) => recebe(i ? `empresa@${m}` : 'empresa', m, 300_000))
    expect(medir(familia({ recebimentos: [...salario, ...mensal] })).sobraMes).toBe(base.sobraMes + 300_000)
  })

  it('com 1 mês de linha, o salário não vira "uma vez só"', () => {
    const e = familia({ hoje: '2028-11-10', recebimentos: [recebe('renda:1@2028-12', '2028-12', 1_800_000)] })
    expect(futuro(e).linha).toHaveLength(1)
    expect(medir(e).sobraMes).toBeGreaterThan(0)
  })
})
