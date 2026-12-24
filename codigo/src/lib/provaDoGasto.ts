// Prova do número (pedido do dono, 24/12/2026): o "gasto por mês em 2029" é digitado à mão; aqui ele é conferido com o
// que a família gastou de verdade. Média de até 12 meses fechados. Conta do ano e compra grande entram divididas por 12.
// Com menos de 3 meses de dado, a resposta é "ainda é cedo", sem diferença. Entram lançamentos em reais; sai em centavos.
import { mesAnterior } from './formato'

/** Compra grande: valor total a partir daqui entra dividida por 12 (decisão do dono, 24/12/2026). Em reais. */
export const COMPRA_GRANDE = 3000
export const MINIMO_DE_MESES = 3
export const JANELA_DE_MESES = 12

export interface LancamentoDaProva {
  data: string
  valor: number
  descricao?: string | null
  parcelas?: number | null
  parcela?: unknown
  apagado_em?: unknown
}

export type Prova =
  | { estado: 'cedo'; meses: number; faltam: number }
  | {
      estado: 'pronto'
      /** meses fechados com dado que entraram na média */
      meses: number
      /** gasto de verdade por mês (centavos) */
      realizado: number
      partes: { diaADia: number; contasDoAno: number; comprasGrandes: number }
      /** o número digitado (centavos); null = campo vazio ou zero */
      informado: number | null
      /** realizado − informado (centavos); positivo = gasta mais do que o número digitado */
      diferenca: number | null
      /** diferença sobre o número digitado, em %, com 1 casa */
      pct: number | null
    }

/** Os meses fechados antes de hoje, do mais antigo para o mais novo ('AAAA-MM'). O mês de hoje fica de fora. */
export function mesesFechados(hoje: string, quantos = JANELA_DE_MESES): string[] {
  const out: string[] = []
  let m = hoje.slice(0, 7)
  for (let i = 0; i < quantos; i++) out.unshift((m = mesAnterior(m)))
  return out
}

const limpo = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
const indice = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7))
const pct1 = (parte: number, todo: number) => Math.round((parte / todo) * 1000) / 10

export function provaDoGasto(x: {
  /** gasto_2029_hoje em centavos; null = campo vazio */
  informado: number | null
  lancamentos: readonly LancamentoDaProva[]
  /** nomes das contas do ano cadastradas (IPTU, IPVA...) */
  contasDoAno: readonly string[]
  hoje: string
  compraGrande?: number
}): Prova {
  const corte = x.compraGrande ?? COMPRA_GRANDE
  const janela = mesesFechados(x.hoje)
  const fim = indice(janela[janela.length - 1])
  const nomes = x.contasDoAno.map(limpo).filter(n => n.length >= 3)
  const vistos = new Set<unknown>()
  const validos = x.lancamentos.filter(l => {
    if (!l || l.parcela || l.apagado_em || typeof l.data !== 'string' || vistos.has(l)) return false
    vistos.add(l)
    return janela.includes(l.data.slice(0, 7)) && Number.isFinite(Number(l.valor))
  })
  if (!validos.length) return { estado: 'cedo', meses: 0, faltam: MINIMO_DE_MESES }
  const primeiro = validos.reduce((m, l) => (l.data.slice(0, 7) < m ? l.data.slice(0, 7) : m), '9999-12')
  const meses = fim - indice(primeiro) + 1
  if (meses < MINIMO_DE_MESES) return { estado: 'cedo', meses, faltam: MINIMO_DE_MESES - meses }
  let comum = 0,
    anuais = 0,
    grandes = 0
  for (const l of validos) {
    const v = Number(l.valor)
    const d = limpo(l.descricao ?? '')
    if (d && nomes.some(n => d.includes(n))) anuais += v
    else if (v >= corte) grandes += v
    else {
      // parcelada conta só as parcelas que caem em mês fechado, como no "gasto do mês" (lib/separacao.ts)
      const n = Number.isInteger(l.parcelas) && (l.parcelas as number) > 1 ? (l.parcelas as number) : 1
      const cabem = Math.min(n, fim - indice(l.data.slice(0, 7)) + 1)
      comum += (v / n) * cabem
    }
  }
  const c = (reais: number) => Math.round(reais * 100)
  const partes = { diaADia: c(comum / meses), contasDoAno: c(anuais / 12), comprasGrandes: c(grandes / 12) }
  const realizado = partes.diaADia + partes.contasDoAno + partes.comprasGrandes
  const informado = x.informado != null && x.informado > 0 ? Math.round(x.informado) : null
  const diferenca = informado === null ? null : realizado - informado
  return {
    estado: 'pronto',
    meses,
    realizado,
    partes,
    informado,
    diferenca,
    pct: informado === null ? null : pct1(diferenca!, informado),
  }
}
