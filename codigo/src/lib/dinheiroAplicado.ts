// A regra do dinheiro aplicado (desenho aprovado pelo dono em 23/12/2026): o que está guardado está rendendo. Toda
// retirada mostra quanto deixa de render e o efeito em 2029; outro investimento é comparado com o que o banco já paga.
// Só conta, sem tela e sem rede. Valores em reais. Compara e avisa: nunca recomenda e não impede.
import type { GuardadoHoje, TipoAplicacao } from '../api/tipos'
import { centavos, diasEntre, somaDias } from './formato'
import { futuro, type FuturoEntrada } from './futuro'
import {
  CDI_DIA_PADRAO,
  cdiAnoDoDia,
  cdiDiaDoAno,
  DIAS_UTEIS_ANO,
  faixaIR,
  liquido,
  rendeEmDias,
  tipoIsento,
} from './guardado'
import { liberacao } from './liberacao'
import { numerosRumo2029 } from './rumo2029'

const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const MAXIMO_DO_CDI = 300
const MAXIMO_AO_ANO = 100

// ---------------------------------------------------------------- o que a família guarda

export interface TaxaInformada {
  /** % da taxa dos bancos; 0 só entra quando o casal confirmou que não rende */
  pct: number
  em: string
}
/** Guardado em config_familia, chave 'dinheiro_aplicado'. */
export interface RegraDaCasa {
  /** { id da aplicação, ou ID_DA_CONTA: taxa } */
  taxas: Record<string, TaxaInformada>
  /** { id do membro: dia em que marcou "Entendi" } */
  entendi: Record<string, string>
}
export const ID_DA_CONTA = 'conta'

/** O que veio estragado fica de fora: taxa que não faz sentido volta a ser "falta informar". */
export function lerRegra(cru: unknown): RegraDaCasa {
  const o = objeto(cru) ? cru : {}
  const taxas: RegraDaCasa['taxas'] = {}
  for (const [id, t] of Object.entries(objeto(o.taxas) ? o.taxas : {}))
    if (objeto(t) && typeof t.pct === 'number' && t.pct >= 0 && t.pct <= MAXIMO_DO_CDI)
      taxas[id] = { pct: t.pct, em: String(t.em ?? '') }
  const lidos = Object.entries(objeto(o.entendi) ? o.entendi : {}).filter(([, dia]) => typeof dia === 'string')
  return { taxas, entendi: Object.fromEntries(lidos) as Record<string, string> }
}
const trocar = <T>(antes: Record<string, T>, id: string, novo: T | null) => {
  const { [id]: _velho, ...resto } = antes
  return novo === null ? resto : { ...resto, [id]: novo }
}
/** null = desfaz: a taxa volta a faltar. */
export const comTaxa = (r: RegraDaCasa, id: string, pct: number | null, em: string): RegraDaCasa => ({
  ...r,
  taxas: trocar(r.taxas, id, pct === null ? null : { pct, em }),
})
/** null = desfaz o "Entendi" desta pessoa. */
export const comEntendi = (r: RegraDaCasa, membro: string, em: string | null): RegraDaCasa => ({
  ...r,
  entendi: trocar(r.entendi, membro, em),
})

/** "100", "100,5" ou "100.5". null = vazio; NaN = fora do que faz sentido. */
export function lerTaxa(texto: string, maximo = MAXIMO_DO_CDI): number | null {
  const s = texto.replace('%', '').trim().replace(',', '.')
  if (!s) return null
  return /^\d{1,3}(\.\d{0,2})?$/.test(s) && Number(s) <= maximo ? Number(s) : NaN
}
export type Unidade = 'cdi' | 'ano'
export const maximoDa = (u: Unidade) => (u === 'cdi' ? MAXIMO_DO_CDI : MAXIMO_AO_ANO)

// ---------------------------------------------------------------- quanto cada dinheiro rende

export interface Dinheiro {
  id: string
  nome: string
  banco: string
  tipo: TipoAplicacao | 'conta'
  saldo: number
  /** % da taxa dos bancos; null = falta informar, ou a poupança, que tem regra própria */
  pct: number | null
  /** quanto rende em 1 dia útil, antes do imposto (fração); null = falta informar */
  porDia: number | null
  informada: boolean
  isento: boolean
  /** imposto de hoje sobre o que render, em % */
  imposto: number
  /** há quantos dias está aplicado */
  dias: number
  podeSair: boolean
  venceEm: string | null
}

/** 0,5% ao mês em 21 dias úteis, a mesma estimativa de lib/guardado.ts. */
const POUPANCA_POR_DIA = Math.pow(1.005, 1 / 21) - 1
const DIAS_NO_MES = 21
const DIAS_DA_FAIXA: Record<number, number> = { 22.5: 0, 20: 181, 17.5: 361, 15: 721 }

/** A taxa dos bancos de 1 dia. Se ela não chegou, vale a última conhecida do app, e a tela avisa. */
export function taxaDosBancos(g: Pick<GuardadoHoje, 'cdi_usado'>) {
  const dia = cdiDiaDoAno(Number(g.cdi_usado?.pct_ano))
  const chegou = Number.isFinite(dia) && dia > 0
  const usada = chegou ? dia : CDI_DIA_PADRAO
  return { dia: usada, ano: cdiAnoDoDia(usada), chegou }
}

/**
 * Zero no cadastro não é "não rende": o cadastro transforma taxa vazia em 0. Só vale como zero o que o casal confirmou.
 * O Tesouro Selic rende sempre a taxa cheia, como o banco de dados calcula.
 */
function taxaDe(tipo: TipoAplicacao, cadastro: number, informada: TaxaInformada | undefined) {
  if (cadastro > 0) return { pct: cadastro, informada: false }
  if (tipo === 'tesouro_selic') return { pct: 100, informada: false }
  return informada ? { pct: informada.pct, informada: true } : { pct: null, informada: false }
}

export function dinheirosAplicados(d: {
  guardado: Pick<GuardadoHoje, 'cdi_usado' | 'aplicacoes'>
  /** as aplicações do plano: de lá vêm o dia em que o dinheiro entrou e se paga imposto */
  doPlano: readonly { id: string; isenta: boolean; aplicada_em: string }[]
  /** null = falta informar o saldo da conta */
  saldoDaConta: number | null
  regra: RegraDaCasa
  hoje: string
}): Dinheiro[] {
  const banco = taxaDosBancos(d.guardado)
  const plano = new Map(d.doPlano.map(a => [a.id, a]))
  const lista = d.guardado.aplicacoes
    .filter(a => a.saldo > 0)
    .map((a): Dinheiro => {
      const doPlano = plano.get(a.id)
      const isento = doPlano?.isenta ?? tipoIsento(a.tipo)
      const dias = doPlano ? Math.max(0, diasEntre(doPlano.aplicada_em, d.hoje)) : (DIAS_DA_FAIXA[a.ir_faixa] ?? 0)
      const poupanca = a.tipo === 'poupanca'
      const taxa = poupanca ? { pct: null, informada: false } : taxaDe(a.tipo, a.pct_cdi, d.regra.taxas[a.id])
      return {
        id: a.id,
        nome: a.nome,
        banco: a.banco,
        tipo: a.tipo,
        saldo: a.saldo,
        ...taxa,
        porDia: poupanca ? POUPANCA_POR_DIA : taxa.pct === null ? null : (banco.dia * taxa.pct) / 100,
        isento,
        imposto: isento ? 0 : a.ir_faixa || faixaIR(dias),
        dias,
        podeSair: liberacao([a], d.hoje).livre > 0,
        venceEm: a.vence_em,
      }
    })
  if (!d.saldoDaConta || d.saldoDaConta <= 0) return lista
  const pct = d.regra.taxas[ID_DA_CONTA]?.pct ?? null
  // o dinheiro da conta gira: o imposto é o de quem acabou de guardar
  const conta: Dinheiro = {
    id: ID_DA_CONTA,
    nome: 'Saldo na conta',
    banco: '',
    tipo: 'conta',
    saldo: d.saldoDaConta,
    pct,
    porDia: pct === null ? null : (banco.dia * pct) / 100,
    informada: pct !== null,
    isento: false,
    imposto: faixaIR(0),
    dias: 0,
    podeSair: true,
    venceEm: null,
  }
  return [...lista, conta]
}

/** Quanto `valor` rende em um mês, já sem imposto: a conta de rendeNoMesEstimado, para um dinheiro só. */
export const rendePorMes = (d: Pick<Dinheiro, 'imposto' | 'saldo'>, porDia: number, valor = d.saldo) =>
  centavos(liquido(rendeEmDias(valor, porDia, 100, DIAS_NO_MES), d.imposto))

export function resumoDoAplicado(lista: readonly Dinheiro[]) {
  const somar = (l: readonly Dinheiro[], f: (d: Dinheiro) => number) => centavos(l.reduce((s, d) => s + f(d), 0))
  const rendem = lista.filter(d => d.porDia !== null && d.porDia > 0)
  return {
    rendendo: somar(rendem, d => d.saldo),
    porMes: somar(rendem, d => rendePorMes(d, d.porDia!)),
    falta: somar(
      lista.filter(d => d.porDia === null),
      d => d.saldo,
    ),
    naoRende: somar(
      lista.filter(d => d.porDia === 0),
      d => d.saldo,
    ),
  }
}

// ---------------------------------------------------------------- outro investimento

export const PRAZOS = {
  livre: { rotulo: 'A qualquer hora', quando: 'em 1 ano', dias: 365 },
  meses6: { rotulo: 'Em 6 meses', quando: 'em 6 meses', dias: 183 },
  ano1: { rotulo: 'Em 1 ano', quando: 'em 1 ano', dias: 365 },
  anos2: { rotulo: 'Em 2 anos', quando: 'em 2 anos', dias: 730 },
  anos3: { rotulo: 'Só em 3 anos', quando: 'em 3 anos', dias: 1096 },
} as const
export type Prazo = keyof typeof PRAZOS

export interface OutroInvestimento {
  unidade: Unidade
  taxa: number
  isento: boolean
  dias: number
}
export interface Comparacao {
  fica: number
  vai: number
  /** quanto o outro rende a mais; negativo = rende menos */
  diferenca: number
  /** a taxa, na mesma medida, em que os dois empatam */
  empate: number
  /** imposto do outro, em % */
  imposto: number
}
const porAnoDe = (o: Pick<OutroInvestimento, 'unidade' | 'taxa'>, bancoDia: number) =>
  o.unidade === 'cdi' ? cdiAnoDoDia((bancoDia * o.taxa) / 100) / 100 : o.taxa / 100

/** Mesmo valor e mesmo prazo, já sem imposto. No outro, o imposto recomeça do primeiro dia. */
export function comparar(
  valor: number,
  d: Pick<Dinheiro, 'isento' | 'dias'> & { porDia: number },
  o: OutroInvestimento,
  bancoDia: number,
): Comparacao {
  const uteis = (o.dias * DIAS_UTEIS_ANO) / 365
  const fica = liquido(rendeEmDias(valor, d.porDia, 100, uteis), d.isento ? 0 : faixaIR(d.dias + o.dias))
  const imposto = o.isento ? 0 : faixaIR(o.dias)
  const vai = liquido(
    o.unidade === 'cdi'
      ? rendeEmDias(valor, bancoDia, o.taxa, uteis)
      : valor * (Math.pow(1 + o.taxa / 100, o.dias / 365) - 1),
    imposto,
  )
  const cresce = 1 + fica / (1 - imposto / 100) / valor
  const empate =
    o.unidade === 'cdi'
      ? ((Math.pow(cresce, 1 / uteis) - 1) / bancoDia) * 100
      : (Math.pow(cresce, 365 / o.dias) - 1) * 100
  return {
    fica: centavos(fica),
    vai: centavos(vai),
    diferenca: centavos(centavos(vai) - centavos(fica)),
    empate,
    imposto,
  }
}

/**
 * Quanto 2029 melhora por mês (negativo = piora) se `valor` for para o outro investimento em vez de ficar onde está.
 * Os dois lados rendem com a própria taxa até a véspera de 2029, num lote separado do resto do plano, que não muda.
 */
export function efeitoDaTroca(
  e: FuturoEntrada,
  valor: number,
  d: Pick<Dinheiro, 'id' | 'isento' | 'dias'> & { porDia: number },
  o: OutroInvestimento,
  bancoDia: number,
): number | null {
  const v = Math.round(valor * 100)
  const daConta = d.id === ID_DA_CONTA
  const falta = (taxaAno: number, isenta: boolean, aplicada_em: string) => {
    const com: FuturoEntrada = {
      ...e,
      saldo_caixa: e.saldo_caixa - (daConta ? v : 0),
      aplicacoes: [
        ...e.aplicacoes.map(a => (a.id === d.id ? { ...a, saldo: a.saldo - v } : a)),
        {
          id: 'simular:troca',
          titular: null,
          titulares: [],
          banco: '',
          saldo: v,
          taxa_bruta_anual: taxaAno.toFixed(8),
          isenta,
          aplicada_em,
          resgate_previsto: somaDias(`${e.parametros.virada}-01`, -1),
          fgc: false,
          destino_no_vencimento: 'referencia_familia',
        },
      ],
    }
    return numerosRumo2029(futuro(com), com).falta_com_margem
  }
  const fica = falta(cdiAnoDoDia(d.porDia) / 100, d.isento, somaDias(e.hoje, -d.dias))
  const vai = falta(porAnoDe(o, bancoDia), o.isento, e.hoje)
  return fica === null || vai === null ? null : Math.round(fica - vai) / 100
}
