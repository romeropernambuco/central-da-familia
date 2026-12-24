// O mês inteiro na conta (23/12/2026). O motor de 2029 começa no mês que vem e supõe que o de hoje já acabou. No meio
// do mês isso mente: dia 5 ainda tem na conta o dinheiro do mês todo, e 2029 "melhora" sem nada ter mudado.
// Aqui o saldo vira o do fim do mês: sai o que falta gastar e a fatura aberta, entra o que ainda não caiu.
// Falta um dado? Devolve o que falta informar. Nunca supõe zero, porque a comparação sairia errada.
import type { Cartao, ControleReceitas, FaturaBanco, FontesReceita, Lancamento, RecebimentoTela } from '../api/tipos'
import { cadernoNovo, semReceberNoMes, vencimento, type Caderno } from './aluguel'
import {
  aluguelLiquidoMes,
  aluguelNoMes,
  diasDoMes,
  mesDaData,
  PADROES_ECONOMISTA,
  proximoMes,
  rendimentoMes,
  type FuturoEntrada,
} from './futuro'
import { donosComSalario, salariosAteAVirada } from './futuroSalario'
import { gastosDoMes, mesFatura, mesMais } from './plano'
import { saldoDasContas, type SaldoConta } from './resumo/saldos'
import { viagensNoPlano } from './viagem'

/** O que a família já anotou. Valores em reais, como a tela lê (menos o controle de receitas, em centavos). */
export interface DadosDoMes {
  saldos: SaldoConta[]
  /** deste mês e dos 11 anteriores, por causa das parcelas */
  lancamentos: Lancamento[]
  cartoes: Cartao[]
  faturasBanco: FaturaBanco[]
  recebimentos: RecebimentoTela[]
  fontes: FontesReceita
  controle: ControleReceitas
  caderno: Caderno
  /** configurações como vieram do banco */
  rendas: unknown
  entradas: unknown
  viagens: unknown
}
export type LugarDoDado = 'saldo' | 'plano2029' | 'gastos' | 'cartoes' | 'imoveis' | 'rendas'
export interface DadoQueFalta {
  /** completa a frase "Falta informar ..." */ texto: string
  lugar: LugarDoDado
}
export type MesFechado = { entrada: FuturoEntrada; falta: null } | { entrada: null; falta: DadoQueFalta }

/** Do dia 3 em diante, mês sem nenhum gasto anotado é falta de anotação, e não economia. */
const DIA_DE_TER_GASTO = 3
const cent = (reais: number) => Math.round(reais * 100)
const diaDe = (data: string) => Number(data.slice(8, 10))
const lista = (v: unknown) =>
  (Array.isArray(v) ? v : []).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')

class Falta extends Error {
  constructor(
    readonly texto: string,
    readonly lugar: LugarDoDado,
  ) {
    super(texto)
  }
}

/** O dia do saldo. Tudo é medido nele: o que aconteceu depois ainda não está no saldo. */
function diaDoSaldo(e: FuturoEntrada, d: DadosDoMes): string {
  const dias = new Set(d.saldos.map(s => s.conferidoEm.slice(0, 10)))
  const [dia] = dias
  if (!dia || dia.slice(0, 7) !== mesDaData(e.hoje) || dia > e.hoje.slice(0, 10))
    throw new Falta('o saldo da conta neste mês', 'saldo')
  if (dias.size > 1) throw new Falta('o saldo de todas as contas no mesmo dia', 'saldo')
  // a entrada e os saldos são lidos em separado: enquanto não batem, uma das duas leituras está velha
  if (cent(saldoDasContas(d.saldos).valor) !== e.saldo_caixa) throw new Falta('o saldo da conta neste mês', 'saldo')
  return dia
}

/** O que falta sair: o resto do que o mês planejou e as compras no cartão que a conta ainda não pagou. */
function faltaSair(e: FuturoEntrada, d: DadosDoMes, dia: string): number {
  const mes = mesDaData(e.hoje)
  const cartoes = new Map(d.cartoes.map(c => [c.id, c]))
  const feitos = d.lancamentos.filter(l => !l.apagado_em && !l.parcela && l.data.slice(0, 10) <= dia)
  const primeiraFatura = (l: Pick<Lancamento, 'cartao_id' | 'data'>) => {
    if (!l.cartao_id) return null
    const c = cartoes.get(l.cartao_id)
    if (!c?.dia_fechamento || !c.dia_vencimento)
      throw new Falta('o dia em que cada cartão fecha e o dia em que vence', 'cartoes')
    return mesFatura(l.data, c.dia_fechamento, c.dia_vencimento)
  }
  const paga = (cartao: string, fatura: string) => {
    const quando = d.faturasBanco.find(b => b.cartao_id === cartao && b.mes === fatura)?.paga_em
    if (quando) return quando.slice(0, 10) <= dia
    if (fatura !== mes) return fatura < mes
    if (vencimento(fatura, cartoes.get(cartao)!.dia_vencimento!) > dia) return false
    throw new Falta('se a fatura do cartão que venceu neste mês foi paga', 'cartoes')
  }

  const p = e.parametros
  if (p.teto_mes > 0 && diaDe(dia) >= DIA_DE_TER_GASTO && !feitos.some(l => l.data.slice(0, 7) === mes))
    throw new Falta('os gastos deste mês', 'gastos')
  const viagens = viagensNoPlano(d.viagens, mesMais(mes, -1)) // a entrada só traz viagem do mês que vem em diante
  const doMes = [...e.compromissos, ...e.dividas, ...e.desvios, ...viagens.compromissos, ...viagens.desvios]
  const planejado = p.teto_mes + doMes.filter(x => x.mes === mes).reduce((s, x) => s + x.valor, 0)
  const conta = gastosDoMes(feitos, mes, primeiraFatura)
  const gasto = cent(conta.parcelas + Object.values(conta.porDia).reduce((s, v) => s + v, 0))

  let devendo = 0
  for (const l of feitos) {
    const fatura = primeiraFatura(l)
    if (!fatura) continue
    const n = Math.max(1, l.parcelas ?? 1)
    // à vista é gasto do dia da compra, mesmo com a fatura no mês que vem; a parcela futura é gasto do mês dela
    for (let i = 0; i < n; i++) {
      const m = mesMais(fatura, i)
      if ((n === 1 || m <= mes) && !paga(l.cartao_id!, m)) devendo += cent(l.valor / n)
    }
  }
  return Math.max(0, planejado - gasto) + devendo
}

/** O salário deste mês que ainda não caiu: vale o que foi anotado como renda e, sem anotação, o dia de cada um. */
function salarioQueFalta(e: FuturoEntrada, d: DadosDoMes, dia: string): number {
  const mes = mesDaData(e.hoje)
  const donos = donosComSalario(d.recebimentos, d.fontes)
  const salarios = salariosAteAVirada(d.rendas, mesMais(mes, -1), proximoMes(mes), donos)
  const total = salarios.reduce((s, r) => s + r.valor, 0)
  const anotado = lista(d.entradas)
    .filter(x => x.destino === 'renda' && typeof x.data === 'string')
    .filter(x => String(x.data).slice(0, 7) === mes && String(x.data).slice(0, 10) <= dia)
    .reduce((s, x) => s + cent(Number(x.valor) || 0), 0)
  if (anotado >= total) return 0
  const dias = new Map(lista(d.rendas).map(r => [`renda:${String(r.id ?? '')}@${mes}`, Number(r.dia)]))
  let porVir = 0
  for (const r of salarios) {
    const cai = dias.get(r.id)
    if (!cai || !Number.isInteger(cai) || cai < 1 || cai > 31)
      throw new Falta('o dia em que cai cada salário', 'rendas')
    if (vencimento(mes, cai) > dia) porVir += r.valor
  }
  return Math.min(porVir, total - anotado)
}

/** Recebimentos: o certo deste mês entra já; o que chegou depois do dia do saldo também ainda não está nele. */
function recebimentosDoMes(e: FuturoEntrada, d: DadosDoMes, dia: string) {
  const mes = mesDaData(e.hoje)
  let entra = 0
  const recebimentos = e.recebimentos.map(r => {
    if (!r.recebido) {
      if (!r.certo || (r.mes_novo ?? r.mes_previsto) !== mes) return r
      entra += r.valor
      return { ...r, recebido: true }
    }
    const base = r.id.split('@')[0]
    const tela = r.id === base ? d.recebimentos.find(x => x.id === base) : undefined
    const vez = d.controle[base]?.recebidas?.[r.mes_previsto]
    const quando = tela?.recebido_em ?? vez?.data
    if (quando && quando.slice(0, 10) > dia)
      entra += tela?.recebido_em ? cent(tela.valor_recebido ?? tela.valor) : vez!.valor
    return r
  })
  return { entra, recebimentos }
}

/** Aluguel com contrato. O plano conta o valor sem custo e imposto: o que chegou cheio ainda deve essa parte. */
function aluguelDoMes(e: FuturoEntrada, d: DadosDoMes, dia: string): number {
  const mes = mesDaData(e.hoje)
  let entra = 0
  for (const i of e.imoveis ?? []) {
    if (i.venda_contrato && i.venda_mes === mes && i.venda_valor)
      throw new Falta('se o dinheiro da venda do imóvel já caiu', 'imoveis')
    const liquido = aluguelLiquidoMes(i, e.parametros.aliq_aluguel ?? PADROES_ECONOMISTA.aliq_aluguel)
    if (liquido <= 0 || !aluguelNoMes(i, mes)) continue
    const c = d.caderno[i.id]
    if (!c || cadernoNovo(c)) throw new Falta('o dia em que cai o aluguel', 'imoveis')
    if (semReceberNoMes(c, mes)) continue
    const chegou = c.recebimentos.find(r => r.mes === mes)
    if (chegou && chegou.data.slice(0, 10) <= dia) entra -= i.aluguel_bruto - liquido
    else if (chegou || vencimento(mes, c.dia_vencimento) > dia) entra += liquido
    else throw new Falta('se o aluguel deste mês entrou', 'imoveis')
  }
  return entra
}

/** A mesma entrada do Plano 2029, com o mês de hoje já terminado como o plano prevê. */
export function fecharMes(e: FuturoEntrada, d: DadosDoMes): MesFechado {
  try {
    const dia = diaDoSaldo(e, d)
    const mes = mesDaData(e.hoje)
    const r = recebimentosDoMes(e, d, dia)
    const semJuros =
      e.saldo_caixa + r.entra + salarioQueFalta(e, d, dia) + aluguelDoMes(e, d, dia) - faltaSair(e, d, dia)
    // o que o guardado ainda rende até o fim do mês, pela mesma taxa que o motor usa
    const taxa = e.parametros.taxa_bruta_ano[Number(mes.slice(0, 4))]
    if (taxa === undefined) throw new Falta('o rendimento deste ano', 'plano2029')
    const rende = (valor: number, desde: string) =>
      rendimentoMes(valor, taxa, e.parametros.aliq_proj, diasDoMes(mes) - diaDe(desde))
    const aplicado = e.aplicacoes.reduce((s, a) => s + a.saldo, 0)
    const saldo_caixa = semJuros + rende(semJuros, dia) + rende(aplicado, e.hoje)
    return { entrada: { ...e, saldo_caixa, recebimentos: r.recebimentos }, falta: null }
  } catch (x) {
    if (x instanceof Falta) return { entrada: null, falta: { texto: x.texto, lugar: x.lugar } }
    throw x
  }
}
