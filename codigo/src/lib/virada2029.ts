// "O que muda em janeiro de 2029" (pedido do dono, 24/12/2026): a família lista o que some com o fim do trabalho e o que
// aparece. O app não inventa item nem valor. Número sugerido = gasto de verdade − o que some + o que aparece.
// Quem decide o número é o dono: aqui só se sugere. Fica na config 'virada_2029'; valores da lista em reais por mês,
// a preços de hoje. A conta sai em centavos.
import { futuro, type FuturoEntrada } from './futuro'
import { numerosRumo2029 } from './rumo2029'

/** Efeito em 2029 de trocar o gasto digitado por outro número: quanto falta por mês, com margem (centavos; negativo = sobra).
 *  É simulação: a entrada oficial não muda. null = a conta não fecha com esses números. */
export function faltaCom(e: FuturoEntrada, gasto: number): number | null {
  if (!(gasto > 0)) return null
  try {
    const e2 = { ...e, parametros: { ...e.parametros, gasto_2029_hoje: Math.round(gasto) } }
    return numerosRumo2029(futuro(e2), e2).falta_com_margem
  } catch {
    return null
  }
}

export interface ItemDaVirada {
  id: string
  nome: string
  /** reais por mês, a preços de hoje, maior que zero */
  valor: number
  tipo: 'some' | 'aparece'
}

export const MAXIMO_NO_NOME = 60

/** Lista corrompida não é consertada em silêncio: a tela avisa e não grava por cima. */
export function lerVirada(cru: unknown): { itens: ItemDaVirada[]; corrompida: boolean } {
  if (cru == null) return { itens: [], corrompida: false }
  if (!Array.isArray(cru)) return { itens: [], corrompida: true }
  const itens: ItemDaVirada[] = []
  const ids = new Set<string>()
  for (const x of cru as Record<string, unknown>[]) {
    const nome = typeof x?.nome === 'string' ? x.nome.trim() : ''
    const valor = Number(x?.valor)
    if (
      !x ||
      typeof x !== 'object' ||
      typeof x.id !== 'string' ||
      !x.id ||
      ids.has(x.id) ||
      !nome ||
      nome.length > MAXIMO_NO_NOME ||
      typeof x.valor !== 'number' ||
      !Number.isFinite(valor) ||
      !(valor > 0) ||
      (x.tipo !== 'some' && x.tipo !== 'aparece')
    )
      return { itens: [], corrompida: true }
    ids.add(x.id)
    itens.push({ id: x.id, nome, valor: Math.round(valor * 100) / 100, tipo: x.tipo })
  }
  return { itens, corrompida: false }
}

const pct1 = (parte: number, todo: number) => Math.round((parte / todo) * 1000) / 10

export interface Sugestao {
  /** tudo em centavos por mês */
  some: number
  aparece: number
  sugerido: number
  /** dá para usar: maior que zero */
  valido: boolean
  /** o que some e o que aparece, em % do gasto de verdade */
  somePct: number
  aparecePct: number
  /** sugerido − gasto de verdade */
  contraRealizado: { valor: number; pct: number }
  /** sugerido − número digitado; null sem número digitado */
  contraDigitado: { valor: number; pct: number } | null
}

export function sugerirGasto2029(e: {
  /** gasto de verdade por mês, em centavos; null = ainda não dá para dizer */
  realizado: number | null
  /** gasto_2029_hoje, em centavos; null = campo vazio */
  digitado: number | null
  itens: readonly ItemDaVirada[]
}): Sugestao | null {
  if (e.realizado == null || !(e.realizado > 0)) return null
  const soma = (t: ItemDaVirada['tipo']) =>
    e.itens.filter(i => i.tipo === t).reduce((s, i) => s + Math.round(i.valor * 100), 0)
  const some = soma('some'),
    aparece = soma('aparece')
  const sugerido = e.realizado - some + aparece
  return {
    some,
    aparece,
    sugerido,
    valido: sugerido > 0,
    somePct: pct1(some, e.realizado),
    aparecePct: pct1(aparece, e.realizado),
    contraRealizado: { valor: sugerido - e.realizado, pct: pct1(sugerido - e.realizado, e.realizado) },
    contraDigitado:
      e.digitado != null && e.digitado > 0
        ? { valor: sugerido - e.digitado, pct: pct1(sugerido - e.digitado, e.digitado) }
        : null,
  }
}
