// O mapa do dinheiro na Carteira (docs/PLANO-CARTEIRA.md): a reserva aguenta quantos meses, e o dinheiro da conta já tem dono?
// Só conta, sem tela e sem rede. Valores em reais; o que vai para o motor de 2029 em centavos.
// A reserva de emergência daqui NÃO é a "reserva combinada" do orçamento (envelopes.colchao), que sai do gasto do dia.
import type { Fatura } from '../api/tipos'
import { contasParaLembrar, lerContasDoAno } from './contasDoAno'
import { centavos } from './formato'
import { futuro, type FuturoEntrada } from './futuro'
import type { Liberacao } from './liberacao'
import { custosDaViagem, lerViagens } from './viagem'

// ---------------------------------------------------------------- reserva

export interface ReservaEmergencia {
  /** quantos meses a reserva deve segurar */
  meses: number
  /** quanto custa um mês do que protege o patrimônio, em reais; null = falta informar */
  custoMes: number | null
}
/** Decisão do dono em 23/12/2026: 6 meses. */
export const MESES_DA_RESERVA = 6
export const MAXIMO_DE_MESES = 24

/** O que veio da configuração: meses inteiros de 1 a 24 e custo maior que zero. O resto vira o padrão. */
export function lerReserva(v: unknown): ReservaEmergencia {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const meses = Number(o.meses)
  const custo = Number(o.custoMes)
  return {
    meses: Number.isInteger(meses) && meses >= 1 && meses <= MAXIMO_DE_MESES ? meses : MESES_DA_RESERVA,
    custoMes: Number.isFinite(custo) && custo > 0 ? centavos(custo) : null,
  }
}

export interface SituacaoReserva {
  meta: number
  /** o que pode ser sacado hoje */
  livre: number
  /** meses que o livre segura, com 1 casa, sempre para baixo (nunca promete a mais) */
  aguenta: number
  falta: number
  completa: boolean
}

/** Quanto da reserva o dinheiro livre já cobre. Sem o custo do mês não há conta: devolve null. */
export function situacaoReserva(r: ReservaEmergencia, l: Pick<Liberacao, 'livre'>): SituacaoReserva | null {
  if (r.custoMes === null) return null
  const meta = centavos(r.custoMes * r.meses)
  const livre = Math.max(0, l.livre)
  const falta = centavos(Math.max(0, meta - livre))
  return { meta, livre, aguenta: Math.floor((livre / r.custoMes) * 10 + 1e-9) / 10, falta, completa: falta === 0 }
}

// ---------------------------------------------------------------- dinheiro da conta

export type IdParte = 'faturas' | 'contas' | 'dia' | 'viagens'
export interface ItemParte {
  nome: string
  valor: number
  /** 'AAAA-MM-DD'; sem dia = não tem data */
  dia?: string
  /** a fatura ainda não foi conferida com o banco: o valor pode mudar */
  conferir?: boolean
}
export interface Parte {
  id: IdParte
  valor: number
  itens: ItemParte[]
}

type FaturaDoMapa = Pick<Fatura, 'cartao' | 'vencimento' | 'total'> & { conferir?: boolean }
const parte = (id: IdParte, itens: ItemParte[]): Parte => ({
  id,
  valor: centavos(itens.reduce((s, i) => s + i.valor, 0)),
  itens,
})

/** As contas do ano que vencem em até 30 dias, ou venceram há até 30 e ninguém marcou como paga. Parcelada: só 1 parcela. */
export function contasComData(cru: unknown, hoje: string): ItemParte[] {
  return contasParaLembrar(lerContasDoAno(cru), hoje)
    .map(p => ({ nome: p.conta.nome, valor: centavos(p.conta.valor / p.conta.parcelas), dia: p.vence }))
    .sort((a, b) => a.dia.localeCompare(b.dia))
}

/** O que já deveria estar no cofrinho de cada viagem até este mês. Viagem feita ou de mês passado não entra. */
export function cofrinhosAteHoje(cru: unknown, hoje: string): ItemParte[] {
  const mes = hoje.slice(0, 7)
  return lerViagens(cru)
    .filter(v => v.situacao !== 'feita' && v.mes >= mes)
    .map(v => ({
      nome: v.nome,
      valor: centavos(
        custosDaViagem(v, v.criada && v.criada < mes ? v.criada : mes)
          .filter(c => c.mes <= mes)
          .reduce((s, c) => s + c.cofrinho, 0),
      ),
    }))
    .filter(i => i.valor > 0)
}

/** As partes que já têm dono, na ordem em que o dinheiro sai. Parte vazia continua na lista, com zero. */
export function partesDaConta(d: {
  faturas: readonly FaturaDoMapa[]
  contasAno: unknown
  viagens: unknown
  /** o que ainda resta dos limites do mês */
  livreDoMes: number
  hoje: string
}): Parte[] {
  const dia = centavos(Math.max(0, d.livreDoMes))
  return [
    parte(
      'faturas',
      d.faturas.map(f => ({ nome: f.cartao, valor: f.total, dia: f.vencimento, conferir: !!f.conferir })),
    ),
    parte('contas', contasComData(d.contasAno, d.hoje)),
    parte('dia', dia > 0 ? [{ nome: 'O que resta dos limites do mês', valor: dia }] : []),
    parte('viagens', cofrinhosAteHoje(d.viagens, d.hoje)),
  ]
}

export interface MapaDaConta {
  saldo: number
  comDono: number
  livre: number
  /** quanto falta na conta para cobrir tudo o que já tem dono */
  falta: number
}
export function mapaDaConta(saldo: number, partes: readonly Parte[]): MapaDaConta {
  const comDono = centavos(partes.reduce((s, p) => s + p.valor, 0))
  const resto = centavos(saldo - comDono)
  return { saldo, comDono, livre: Math.max(0, resto), falta: Math.max(0, -resto) }
}

/** De onde uma compra à vista sairia: primeiro do livre; as faturas, que têm dia certo, por último. */
const ORDEM: readonly IdParte[] = ['viagens', 'dia', 'contas', 'faturas']
export function deOndeSai(
  valor: number,
  mapa: MapaDaConta,
  partes: readonly Parte[],
): { doLivre: number; tira: { id: IdParte; valor: number }[] } {
  const doLivre = centavos(Math.min(Math.max(0, valor), mapa.livre))
  let resta = centavos(Math.max(0, valor) - doLivre)
  const tira: { id: IdParte; valor: number }[] = []
  for (const id of ORDEM) {
    const t = centavos(Math.min(resta, partes.find(p => p.id === id)?.valor ?? 0))
    if (t > 0) tira.push({ id, valor: t })
    resta = centavos(resta - t)
  }
  return { doLivre, tira }
}

/** Quanto a renda de 2029 perde por mês, em centavos, se `valor` (reais) sair da conta hoje. Estimativa do motor do plano. */
export function perdeEm2029(e: FuturoEntrada, valor: number): number {
  if (!(valor > 0)) return 0
  const depois = futuro({ ...e, saldo_caixa: e.saldo_caixa - Math.round(valor * 100) })
  return Math.max(0, futuro(e).renda_sustentavel - depois.renda_sustentavel)
}
