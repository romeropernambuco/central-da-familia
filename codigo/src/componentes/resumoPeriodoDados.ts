import type { Lancamento } from '../api/tipos'
import { centavos, diasNoMes, fimDoMes } from '../lib/formato'
import { gastosRealizados } from '../lib/resumo/movimentacao'
import { somaPorTipo, type TipoDoMes } from './ComprasDoMes'
import { gastosQueSeRepetem, type GastoRepetido } from './GastosQueSeRepetem'

/**
 * Resumo do mês e retrospectiva do ano (25/12/2026). Conta pura, sem tela: dá para testar sozinha.
 * O que saiu usa a mesma regra do Início (gastosRealizados): sem gasto apagado e sem parcela de compra antiga.
 * O que entrou vem pronto de quem chama (a conta mora em lib/resumo/movimentacao.ts); `null` é "sem esse dado".
 */
const soma = (ls: Lancamento[]) => centavos(ls.reduce((s, l) => s + l.valor, 0))
const mesDe = (ano: number, m: number) => `${ano}-${String(m).padStart(2, '0')}`

/** O último mês fechado: em 25/12/2026 é 2026-11; em 05/01/2027 é 2026-12. */
export function mesFechado(hoje: string): string {
  const a = +hoje.slice(0, 4),
    m = +hoje.slice(5, 7)
  return m === 1 ? mesDe(a - 1, 12) : mesDe(a, m - 1)
}
export const mesAntesDe = (mes: string) => mesFechado(mes + '-01')

export type GastoDePessoa = { id: string; nome: string; valor: number }
export type ResumoMes = {
  mes: string
  saiu: number
  compras: number
  entrou: number | null
  /** entrou menos saiu; negativo é "faltou". */
  sobrou: number | null
  saiuAnterior: number
  diferenca: number
  porPessoa: GastoDePessoa[]
  tipos: TipoDoMes[]
  diasAnotados: number
  diasDoMes: number
}

export function resumoDoMes(
  mes: string,
  hoje: string,
  lanc: Lancamento[],
  lancAnterior: Lancamento[],
  entrou: number | null,
  limites: { id: string; nome: string }[],
): ResumoMes {
  const gastos = gastosRealizados(mes, hoje, lanc)
  const saiu = soma(gastos)
  const saiuAnterior = soma(gastosRealizados(mesAntesDe(mes), hoje, lancAnterior))
  const porId = new Map<string, number>()
  for (const l of gastos) porId.set(l.envelope_id, centavos((porId.get(l.envelope_id) || 0) + l.valor))
  const porPessoa = [...porId.entries()]
    .map(([id, valor]) => ({ id, nome: limites.find(e => e.id === id)?.nome || 'Outro limite', valor }))
    .sort((a, b) => b.valor - a.valor)
  return {
    mes,
    saiu,
    compras: gastos.length,
    entrou,
    sobrou: entrou == null ? null : centavos(entrou - saiu),
    saiuAnterior,
    diferenca: centavos(saiu - saiuAnterior),
    porPessoa,
    tipos: somaPorTipo(gastos, '', 3),
    diasAnotados: new Set(gastos.map(l => l.data)).size,
    diasDoMes: diasNoMes(mes + '-01'),
  }
}

export type MesDoAno = { mes: string; saiu: number; entrou: number | null; futuro: boolean }
export type Retrospectiva = {
  ano: number
  /** Último dia que entra na conta: hoje, ou 31/12 quando o ano já fechou. */
  ate: string
  meses: MesDoAno[]
  saiu: number
  compras: number
  entrou: number | null
  sobrou: number | null
  maisCaro: MesDoAno | null
  maisBarato: MesDoAno | null
  maiorCompra: Lancamento | null
  repetido: GastoRepetido | null
  diasAnotados: number
  mesesComGasto: number
}

/** O ano da retrospectiva: o ano corrente (até hoje). */
export const anoDaRetrospectiva = (hoje: string) => +hoje.slice(0, 4)
export const mesesDoAno = (ano: number) => Array.from({ length: 12 }, (_, i) => mesDe(ano, i + 1))

export function retrospectivaDoAno(
  ano: number,
  hoje: string,
  lancPorMes: Record<string, Lancamento[]>,
  entrouPorMes: Record<string, number> | null,
): Retrospectiva {
  const ate = hoje.slice(0, 4) === String(ano) ? hoje : fimDoMes(`${ano}-12-01`)
  const todos: Lancamento[] = []
  const meses: MesDoAno[] = mesesDoAno(ano).map(mes => {
    const gastos = gastosRealizados(mes, ate, lancPorMes[mes] || [])
    todos.push(...gastos)
    return {
      mes,
      saiu: soma(gastos),
      entrou: entrouPorMes ? centavos(entrouPorMes[mes] || 0) : null,
      futuro: mes > ate.slice(0, 7),
    }
  })
  const comGasto = meses.filter(m => m.saiu > 0)
  // o mês em andamento não concorre a "mais barato": ele ainda não acabou
  const fechados = comGasto.filter(m => fimDoMes(m.mes + '-01') <= ate)
  const saiu = centavos(meses.reduce((s, m) => s + m.saiu, 0))
  const entrou = entrouPorMes ? centavos(meses.reduce((s, m) => s + (m.entrou || 0), 0)) : null
  return {
    ano,
    ate,
    meses,
    saiu,
    compras: todos.length,
    entrou,
    sobrou: entrou == null ? null : centavos(entrou - saiu),
    maisCaro: comGasto.length ? comGasto.reduce((a, b) => (b.saiu > a.saiu ? b : a)) : null,
    maisBarato: fechados.length > 1 ? fechados.reduce((a, b) => (b.saiu < a.saiu ? b : a)) : null,
    maiorCompra: todos.length ? todos.reduce((a, b) => (b.valor > a.valor ? b : a)) : null,
    repetido: gastosQueSeRepetem(todos, 3, 1)[0] ?? null,
    diasAnotados: new Set(todos.map(l => l.data)).size,
    mesesComGasto: comGasto.length,
  }
}
