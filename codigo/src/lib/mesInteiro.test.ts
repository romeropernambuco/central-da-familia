// O Pulso não pode dizer que 2029 melhorou ou piorou só porque o dia do mês mudou (defeito de 23/12/2026).
import { describe, expect, it } from 'vitest'
import type { Cartao, Lancamento, RecebimentoTela } from '../api/tipos'
import { recadoDoPulso } from './frasesDoPulso'
import { futuro, rendimentoMes, type FuturoEntrada } from './futuro'
import { salariosAteAVirada } from './futuroSalario'
import { fecharMes, type DadosDoMes } from './mesInteiro'
import { mesMais } from './plano'
import { comFotoDoMes, lerPulso, mudouMesmo, tirarFoto, type Fotos } from './pulso2029'
import { numerosRumo2029 } from './rumo2029'

// Família inventada: ganha 20 mil, gasta 12 mil, em reais. Os meses de outubro a dezembro de 2026.
const ULTIMO: Record<string, number> = { '2026-10': 31, '2026-11': 30, '2026-12': 31 }
const dataDe = (mes: string, dia: number) => `${mes}-${String(dia).padStart(2, '0')}`
const DEZEMBRO = Array.from({ length: 31 }, (_, i) => dataDe('2026-12', i + 1))
const TAXAS = { 2026: '0.14', 2027: '0.12', 2028: '0.10' }
const CARTAO = { id: 'k', nome: 'Azul', dia_fechamento: 28, dia_vencimento: 8 } as Cartao

interface Vida {
  gasto: number
  /** dia em que o salário cai */ dia: number
  /** parte do gasto que vai no cartão (fecha dia 28, vence dia 8) */ noCartao: boolean
  /** dinheiro nas aplicações, em centavos */ aplicado: number
  decimo: number
  /** a partir de dezembro */ muda: { salario?: number; teto?: number; gasto?: number }
}
const VIDA: Vida = { gasto: 12_000, dia: 5, noCartao: false, aplicado: 0, decimo: 0, muda: {} }

/** O que a família teria anotado em `hoje`, com a vida correndo sempre igual. O guardado rende como o plano prevê. */
function nesteDia(hoje: string, op: Partial<Vida> = {}): { e: FuturoEntrada; d: DadosDoMes } {
  const v = { ...VIDA, ...op }
  const mes = hoje.slice(0, 7)
  const muda = mes === '2026-12' ? v.muda : {}
  let caixa = 3_400_000 // com a sobra de outubro e novembro, dá perto de 50 mil no fim de novembro
  let aplicado = v.aplicado
  const lancamentos: Lancamento[] = []
  const faturas: Record<string, number> = {}
  const faturasBanco: DadosDoMes['faturasBanco'] = []
  for (const m of Object.keys(ULTIMO)) {
    if (m > mes) break
    const ate = m === mes ? Number(hoje.slice(8)) : ULTIMO[m]
    const inicio = [caixa, aplicado]
    const gasto = (m === '2026-12' && v.muda.gasto) || v.gasto
    for (let dia = 1; dia <= ate; dia++) {
      // gasto em centavos que soma exatamente o do mês
      const soma = (n: number) => Math.round((gasto * 100 * n) / ULTIMO[m])
      const valor = soma(dia) - soma(dia - 1)
      const data = dataDe(m, dia)
      lancamentos.push({
        id: data,
        envelope_id: 'x',
        cartao_id: v.noCartao ? 'k' : null,
        valor: valor / 100,
        data,
        descricao: null,
        apagado_em: null,
        criado_em: data,
      })
      if (v.noCartao) {
        const fatura = mesMais(m, dia < 28 ? 1 : 2)
        faturas[fatura] = (faturas[fatura] ?? 0) + valor
        if (dia === 8 && faturas[m]) {
          caixa -= faturas[m]
          faturasBanco.push({ cartao_id: 'k', mes: m, valor_banco: null, paga_em: data })
        }
      } else caixa -= valor
      if (dia === v.dia) caixa += 2_000_000
      if (v.decimo && m === '2026-12' && dia === 20) {
        caixa -= v.decimo
        lancamentos.push({ ...lancamentos[0], id: '13', cartao_id: null, valor: v.decimo / 100, data })
      }
    }
    caixa += rendimentoMes(inicio[0], TAXAS[2026], '0.225', ate)
    aplicado += rendimentoMes(inicio[1], TAXAS[2026], '0.225', ate)
  }
  const teto = (muda.teto ?? 12_000) * 100
  const rendas = [{ id: 's', nome: 'Salário', valor: muda.salario ?? 20_000, dia: v.dia }]
  const e: FuturoEntrada = {
    hoje,
    saldo_caixa: caixa,
    aplicacoes: v.aplicado
      ? [
          {
            id: 'a',
            titular: null,
            titulares: [],
            banco: 'Banco',
            saldo: aplicado,
            isenta: false,
            aplicada_em: '2026-01-02',
            resgate_previsto: null,
            fgc: true,
          },
        ]
      : [],
    recebimentos: salariosAteAVirada(rendas, mes, '2029-01'),
    compromissos: v.decimo ? [{ mes: '2026-12', valor: v.decimo, tipo: 'folha_13' }] : [],
    dividas: [],
    desvios: [],
    desejos: [],
    parametros: {
      mes_base: '2026-11',
      virada: '2029-01',
      gasto_2029_hoje: teto + 300_000, // 15 mil por mês
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: TAXAS,
      ipca_ano: { 2026: '0.045', 2027: '0.04', 2028: '0.04' },
      aliq_proj: '0.225',
      piso_meses: 6,
      teto_mes: teto,
      mes_reajuste: 1,
    },
  }
  const d: DadosDoMes = {
    saldos: [{ id: 'c', nome: 'Conta', valor: caixa / 100, conferidoEm: hoje }],
    lancamentos,
    cartoes: [CARTAO],
    faturasBanco,
    recebimentos: [],
    fontes: {},
    controle: {},
    caderno: {},
    rendas,
    entradas: [],
    viagens: [],
  }
  return { e, d }
}
const fechado = (hoje: string, op?: Partial<Vida>) => {
  const { e, d } = nesteDia(hoje, op)
  const r = fecharMes(e, d)
  if (!r.entrada) throw new Error(`falta ${r.falta.texto}`)
  return r.entrada
}
const guardadas = new Map<string, Fotos>()
const fotoDe = (dia: string, op?: Partial<Vida>): Fotos => {
  const chave = JSON.stringify([dia, op])
  if (!guardadas.has(chave)) guardadas.set(chave, comFotoDoMes({}, tirarFoto(fechado(dia, op))!))
  return guardadas.get(chave)!
}
const FOTOS = ['2026-11-01', '2026-11-15', '2026-11-30']
/** Os dias de dezembro em que o Pulso afirma melhora ou piora, com o valor. */
const afirma = (foto: string, op: Partial<Vida> = {}) => {
  const fotos = fotoDe(foto, op)
  const antes = Math.round(fotos['2026-11'].falta / 100)
  return DEZEMBRO.flatMap(hoje => {
    const e = fechado(hoje, op)
    const mudou = antes - Math.round(numerosRumo2029(futuro(e), e).falta_com_margem! / 100)
    return mudouMesmo(mudou) ? [[hoje, mudou] as const] : []
  })
}

describe('nada mudou na vida: nenhum dia do mês dá melhora ou piora', () => {
  it('o defeito: sem fechar o mês, a mesma família "melhora" no dia 5', () => {
    const fotos = comFotoDoMes({}, tirarFoto(nesteDia('2026-11-30', { dia: 1 }).e)!)
    expect(lerPulso(nesteDia('2026-12-05', { dia: 1 }).e, fotos)!.antes!.mudou).toBeGreaterThan(30)
  })
  const VIDAS: [string, Partial<Vida>][] = [
    ['salário no dia 1', { dia: 1 }],
    ['salário no dia 5', {}],
    ['salário no dia 20', { dia: 20 }],
    ['tudo no cartão, fatura no dia 8', { noCartao: true }],
    ['R$ 500 mil aplicados rendendo todo dia', { aplicado: 50_000_000 }],
    ['13º da folha pago no dia 20', { decimo: 180_000 }],
  ]
  for (const [nome, op] of VIDAS)
    it.each(FOTOS)(`${nome}, foto em %s`, foto => {
      expect(afirma(foto, op)).toEqual([])
    })
})

it.each(DEZEMBRO)('o recado de %s, do começo ao fim: 2029 ficou igual', hoje => {
  const p = lerPulso(nesteDia(hoje).e, fotoDe('2026-11-30'), fechado(hoje))!
  expect(recadoDoPulso(p)).toMatchObject({ tom: 'neutro', titulo: '2029 ficou igual.' })
})

describe('mudança de verdade aparece em qualquer dia de dezembro', () => {
  it.each(FOTOS)('limite e gasto sobem R$ 1.000 por mês, foto em %s: piorou todos os dias', foto => {
    const l = afirma(foto, { muda: { teto: 13_000, gasto: 13_000 } })
    expect(l).toHaveLength(31)
    expect(l.every(([, v]) => v < -30)).toBe(true)
  })
  it.each(FOTOS)('salário sobe R$ 1.000 por mês, foto em %s: melhorou todos os dias', foto => {
    const l = afirma(foto, { muda: { salario: 21_000 } })
    expect(l).toHaveLength(31)
    expect(l.every(([, v]) => v > 30)).toBe(true)
  })
  it('gastou mais sem mudar o limite: aparece assim que passa do limite do mês', () => {
    const l = afirma('2026-11-30', { muda: { gasto: 16_000 } })
    expect(l.every(([dia, v]) => dia > '2026-12-23' && v < 0)).toBe(true)
    expect(l.length).toBeGreaterThanOrEqual(6)
  })
})

describe('estouro de verdade não fica escondido no começo do mês', () => {
  const comEstouro = (hoje: string, quando: string, valor: number) => {
    const x = nesteDia(hoje)
    if (quando <= hoje) {
      x.d.lancamentos.push({ ...x.d.lancamentos[0], id: 'estouro', valor, data: quando })
      x.d.saldos[0].valor = (x.e.saldo_caixa - valor * 100) / 100
      x.e.saldo_caixa -= valor * 100
    }
    return { e: x.e, fechada: fecharMes(x.e, x.d).entrada! }
  }
  const mudou = (hoje: string, quando: string, valor: number) => {
    const x = comEstouro(hoje, quando, valor)
    return lerPulso(x.e, fotoDe('2026-11-15'), x.fechada)!.antes!.mudou
  }
  it('R$ 5 mil a mais em novembro, depois da foto: piorou desde o dia 1 de dezembro', () => {
    for (const hoje of DEZEMBRO) expect(mudou(hoje, '2026-11-20', 5000)).toBeLessThan(-10)
    // a conta antiga, no mesmo dia 5, dizia que melhorou
    const antiga = comFotoDoMes({}, tirarFoto(nesteDia('2026-11-30').e)!)
    expect(lerPulso(comEstouro('2026-12-05', '2026-11-20', 5000).e, antiga)!.antes!.mudou).toBeGreaterThan(0)
  })
  it('compra de R$ 17 mil no dia 2 de dezembro, com limite de R$ 12 mil: piorou já no dia 2', () => {
    for (const hoje of DEZEMBRO.slice(1)) expect(mudou(hoje, '2026-12-02', 17_000)).toBeLessThan(-10)
  })
})

describe('o número principal é o do quadro Plano 2029', () => {
  it.each(DEZEMBRO)('em %s, comparando ou não', hoje => {
    const { e } = nesteDia(hoje)
    const quadro = Math.round(numerosRumo2029(futuro(e), e).falta_com_margem! / 100)
    const p = lerPulso(e, fotoDe('2026-11-15'), fechado(hoje))!
    expect(p.antes).not.toBeNull()
    expect(p.falta).toBe(quadro)
    expect(lerPulso(e, fotoDe('2026-11-15'), null)).toEqual({ falta: quadro, antes: null })
  })
})

describe('falta dado: diz o que falta e não fecha o mês', () => {
  const falta = (muda: (x: ReturnType<typeof nesteDia>) => void, hoje = '2026-12-10') => {
    const x = nesteDia(hoje)
    muda(x)
    const r = fecharMes(x.e, x.d)
    expect(r.entrada).toBeNull()
    return r.falta!.texto
  }
  const sala = {
    id: 'i',
    dono: '',
    apelido: 'Sala',
    valor: 40_000_000,
    uso: 'aluga' as const,
    aluguel_bruto: 300_000,
    custos_mes: 0,
    vacancia: '0',
    tem_contrato: true,
    contrato_ate: '2029-12',
    venda_valor: null,
    venda_mes: null,
    venda_contrato: false,
  }
  it('saldo sem conferir neste mês, em dias diferentes, ou que não bate com o plano', () => {
    expect(falta(x => void (x.d.saldos = []))).toBe('o saldo da conta neste mês')
    expect(falta(x => void (x.d.saldos[0].conferidoEm = '2026-11-28'))).toBe('o saldo da conta neste mês')
    expect(falta(x => void (x.e.saldo_caixa += 1))).toBe('o saldo da conta neste mês')
    expect(falta(x => void x.d.saldos.push({ id: 'z', nome: 'Z', valor: 0, conferidoEm: '2026-12-01' }))).toBe(
      'o saldo de todas as contas no mesmo dia',
    )
  })
  it('gastos, dia do salário, cartão e aluguel', () => {
    expect(falta(x => void (x.d.lancamentos = []))).toBe('os gastos deste mês')
    expect(falta(x => void (x.d.rendas = [{ id: 's', valor: 20_000 }]))).toBe('o dia em que cai cada salário')
    expect(
      falta(x => {
        x.d.lancamentos.forEach(l => (l.cartao_id = 'k'))
        x.d.faturasBanco = []
      }),
    ).toBe('se a fatura do cartão que venceu neste mês foi paga')
    expect(falta(x => void (x.e.imoveis = [sala]))).toBe('o dia em que cai o aluguel')
    expect(
      falta(x => {
        x.e.imoveis = [sala]
        x.d.caderno = { i: { dia_vencimento: 5, recebimentos: [], despesas: [], desde: '2026-10' } }
      }),
    ).toBe('se o aluguel deste mês entrou')
  })
  it('foto tirada sem fechar o mês não volta do banco', async () => {
    const { lerFotos } = await import('./pulso2029')
    const { mes_inteiro: _m, ...velha } = fotoDe('2026-11-30')['2026-11']
    expect(lerFotos({ '2026-11': velha })).toEqual({})
  })
})

describe('o que ainda não caiu na conta', () => {
  const caixa = (x: ReturnType<typeof nesteDia>) => fecharMes(x.e, x.d).entrada!.saldo_caixa
  it('saldo conferido dias atrás vale pelo dia dele, e não por hoje', () => {
    const x = nesteDia('2026-12-04')
    const depois = nesteDia('2026-12-15')
    depois.d.saldos = x.d.saldos
    depois.e.saldo_caixa = x.e.saldo_caixa
    expect(caixa(depois)).toBe(caixa(x))
  })
  it('salário anotado antes do dia não conta duas vezes', () => {
    const x = nesteDia('2026-12-04')
    const antes = caixa(x)
    x.d.entradas = [{ data: '2026-12-03', valor: 20_000, destino: 'renda' }]
    x.d.saldos[0].valor += 20_000
    x.e.saldo_caixa += 2_000_000
    expect(caixa(x)).toBe(antes)
  })
  it('recebimento certo do mês: igual antes e depois de chegar', () => {
    const r = { id: 'r', dono: '', valor: 500_000, mes_previsto: '2026-12', mes_novo: null, certo: true }
    const x = nesteDia('2026-12-10')
    x.e.recebimentos.push({ ...r, recebido: false })
    const antes = caixa(x)
    expect(futuro(fecharMes(x.e, x.d).entrada!).linha[0].recebimentos).toBe(2_000_000) // não entra de novo em janeiro
    const y = nesteDia('2026-12-10')
    y.e.recebimentos.push({ ...r, recebido: true })
    y.d.recebimentos = [{ id: 'r', valor: 5000, valor_recebido: null, recebido_em: '2026-12-10' } as RecebimentoTela]
    y.d.saldos[0].valor += 5000
    y.e.saldo_caixa += 500_000
    expect(caixa(y)).toBe(antes)
  })
})
