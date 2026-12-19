import type { Envelope } from '../../api/tipos'

/**
 * 19/12: por que o cartão "Semana e mês" está sem conteúdo? Segue as mesmas regras do RitmoMes:
 * - a semana só aparece com `ate_domingo`. Hoje só o modo de exemplo calcula esse número: o banco real (resumo_hoje)
 *   não manda e a tela não deriva. É cálculo que falta fazer, não dado da família que falta; a tela diz isso.
 * - o mês aparece do dia 2 em diante com limite > 0 (limite_base, senão limite_mes).
 * Devolve null quando há o que mostrar.
 */
export type RitmoVazio = 'sem_limite' | 'dia_1'

export function motivoRitmoVazio(
  e: Pick<Envelope, 'ate_domingo' | 'limite_base' | 'limite_mes'>,
  hoje: string,
): RitmoVazio | null {
  if (e.ate_domingo != null) return null
  const lim = e.limite_base ?? e.limite_mes
  if (!(lim > 0)) return 'sem_limite'
  return Number(hoje.slice(8, 10)) >= 2 ? null : 'dia_1'
}
