// Dados INVENTADOS e contas do desenho antes-de-tirar.html. Vira ideias/antes-de-tirar.js (global Tirar).
// Rendimento e imposto: funções reais do app (lib/guardado.ts). Efeito em 2029: ideias/motor.js (global Central).
// Dinheiro em centavos; dias corridos. Nada aqui é dado da família real.
import { cdiDiaDoAno, faixaIR, liquido, rendeEmDias, tipoIsento } from '../codigo/src/lib/guardado'
import { dataBr, diasEntre, textoParaValor } from '../codigo/src/lib/formato'
import type { FuturoEntrada } from '../codigo/src/lib/futuro'
import type * as Motor from './exemplo.entrada'

declare const Central: typeof Motor

export { dataBr }
export const HOJE = '2026-12-23'
/** Taxa do CDI de EXEMPLO, em % ao ano, parada até 2029. */
export const CDI_ANO = 12
const CDI_DIA = cdiDiaDoAno(CDI_ANO)
/** Extra do mês: o que o casal combinou e o que já usou. */
export const EXTRA = { combinado: 500_000, usado: 150_000 }

export interface Dinheiro {
  id: string
  nome: string
  curto: string
  banco: string
  tipo: 'caixinha' | 'cdb' | 'lci_lca' | 'tesouro_selic'
  saldo: number
  /** % do CDI; null = falta informar (vazio, ou 0% em conta que ninguém confirmou) */
  pct: number | null
  desde: string
  vence: string | null
  duvida?: string
}
export const DINHEIROS: Dinheiro[] = [
  { id: 'tesouro', nome: 'Tesouro Selic', curto: 'Tesouro', banco: 'Banco Exemplo A', tipo: 'tesouro_selic', saldo: 316_000_000, pct: 100, desde: '2026-01-10', vence: null },
  { id: 'cdb', nome: 'CDB', curto: 'CDB', banco: 'Banco Exemplo A', tipo: 'cdb', saldo: 20_000_000, pct: 105, desde: '2026-01-10', vence: null },
  { id: 'lci', nome: 'LCI', curto: 'LCI', banco: 'Banco Exemplo B', tipo: 'lci_lca', saldo: 11_000_000, pct: 92, desde: '2026-08-16', vence: '2027-08-16' },
  { id: 'caixinha', nome: 'Caixinha', curto: 'Caixinha', banco: 'Banco Exemplo B', tipo: 'caixinha', saldo: 9_000_000, pct: null, desde: '2026-08-03', vence: null, duvida: 'A taxa ficou em branco no cadastro.' },
  { id: 'conta', nome: 'Saldo na conta', curto: 'Saldo na conta', banco: 'Banco Exemplo A', tipo: 'caixinha', saldo: 4_000_000, pct: null, desde: '2026-10-01', vence: null, duvida: 'Está com 0%, mas muita conta rende sozinha.' },
]
export const isento = (d: Dinheiro) => tipoIsento(d.tipo)
const impostoHoje = (d: Dinheiro) => (isento(d) ? 0 : faixaIR(diasEntre(d.desde, HOJE)))

/** Quanto rende em um mês (21 dias úteis), já sem imposto. A mesma conta de rendeNoMesEstimado, do app. */
export const porMes = (d: Dinheiro, pct: number, valor = d.saldo) =>
  Math.round(liquido(rendeEmDias(valor, CDI_DIA, pct, 21), impostoHoje(d)))

/** "10.000" ou "10.000,50" vira centavos. null = vazio; NaN = não é um valor. */
export function lerValor(t: string): number | null {
  const s = t.trim().replace(/^R\$\s*/i, '')
  if (!s) return null
  if (!/^(\d{1,9}|\d{1,3}(\.\d{3}){1,2})(,\d{0,2})?$/.test(s)) return NaN
  return Math.round(textoParaValor(s) * 100)
}
/** "100", "100,5" ou "100.5". null = vazio; NaN = fora do que faz sentido. */
export function lerTaxa(t: string, max = 300): number | null {
  const s = t.trim().replace('%', '').trim().replace(',', '.')
  if (!s) return null
  return /^\d{1,3}(\.\d{0,2})?$/.test(s) && Number(s) <= max ? Number(s) : NaN
}

// ------------------------------------------------ 2029
const anual = (pct: number) => String((pct * CDI_ANO) / 1e4)
const lote = (id: string, d: Dinheiro, saldo: number, taxa: string, semImposto = isento(d), desde = d.desde) => ({
  id, titular: 'ana', titulares: ['ana'], banco: d.banco, saldo, taxa_bruta_anual: taxa, isenta: semImposto, aplicada_em: desde, resgate_previsto: null, fgc: false,
})
/** A família do motor com estes dinheiros no lugar dos dela, cada um com a sua taxa. O Tesouro paga os gastos do mês. */
function base(taxas: Record<string, number | null>, fora?: { id: string; valor: number }): FuturoEntrada {
  const e = Central.copia()
  e.saldo_caixa = 0
  e.parametros.taxa_individual_sem_vencimento = true
  e.parametros.taxa_bruta_ano = { 2026: '0.12', 2027: '0.12', 2028: '0.12' }
  e.aplicacoes = DINHEIROS.map(d => {
    const l = lote(d.id, d, d.saldo - (fora?.id === d.id ? fora.valor : 0), anual(taxas[d.id] ?? 0))
    return d.id === 'tesouro' ? { ...l, taxa_bruta_anual: undefined } : l
  })
  if (fora) {
    const d = DINHEIROS.find(x => x.id === fora.id)!
    e.aplicacoes.push(lote('x', d, fora.valor, anual(taxas[d.id] ?? 0)))
  }
  return e
}
type Taxas = Record<string, number | null>
/** Quanto 2029 perde por mês se este valor sair e for gasto. */
export const perde2029 = (taxas: Taxas, id: string, valor: number) =>
  -Central.efeito2029(e => { e.aplicacoes = e.aplicacoes.filter(a => a.id !== 'x') }, base(taxas, { id, valor })).por_mes
/** Quanto o rendimento informado vale por mês em 2029, contra não render nada. */
export const vale2029 = (taxas: Taxas, id: string, pct: number) =>
  Central.efeito2029(e => { e.aplicacoes.find(a => a.id === id)!.taxa_bruta_anual = anual(pct) }, base({ ...taxas, [id]: 0 })).por_mes
/** Tirar o mesmo valor todo mês, de janeiro de 2027 a dezembro de 2028, do Tesouro. */
export const todoMes2029 = (taxas: Taxas, valor: number) =>
  -Central.efeito2029(e => {
    for (const a of [2027, 2028]) for (let m = 1; m <= 12; m++) e.desvios.push({ mes: `${a}-${String(m).padStart(2, '0')}`, valor, origem: 'simulação' })
  }, base(taxas)).por_mes

// ------------------------------------------------ outro investimento
export interface Outro { unidade: 'cdi' | 'ano'; taxa: number; isento: boolean; dias: number }
/** Mesmo valor, mesmo prazo, já sem imposto. O imposto do novo recomeça do primeiro dia. */
export function comparar(valor: number, id: string, pct: number, o: Outro) {
  const d = DINHEIROS.find(x => x.id === id)!
  const uteis = (o.dias * 252) / 365
  const fica = liquido(rendeEmDias(valor, CDI_DIA, pct, uteis), isento(d) ? 0 : faixaIR(diasEntre(d.desde, HOJE) + o.dias))
  const ir = o.isento ? 0 : faixaIR(o.dias)
  const bruto = o.unidade === 'cdi' ? rendeEmDias(valor, CDI_DIA, o.taxa, uteis) : valor * (Math.pow(1 + o.taxa / 100, o.dias / 365) - 1)
  const g = 1 + fica / (1 - ir / 100) / valor
  const empate = o.unidade === 'cdi' ? ((Math.pow(g, 1 / uteis) - 1) / CDI_DIA) * 100 : (Math.pow(g, 365 / o.dias) - 1) * 100
  return { fica: Math.round(fica), vai: Math.round(liquido(bruto, ir)), empate, ir }
}
/** 2029 com o dinheiro no outro investimento, contra deixar onde está. Positivo = 2029 melhora. */
export const troca2029 = (taxas: Taxas, id: string, valor: number, o: Outro) =>
  Central.efeito2029(e => {
    const x = e.aplicacoes.find(a => a.id === 'x')!
    x.taxa_bruta_anual = o.unidade === 'cdi' ? anual(o.taxa) : String(o.taxa / 100)
    x.isenta = o.isento
    x.aplicada_em = HOJE
  }, base(taxas, { id, valor })).por_mes
