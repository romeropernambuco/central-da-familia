// A conta de 2029 da aba Desejos: a lista INTEIRA por cima do número oficial do Planejamento, antes e depois da mudança.
// Mexer em um desejo do salário pode fazer outro caber ou deixar de caber no limite; por isso nunca se olha um desejo só.
import { cabemNoLimite, type QuemPaga } from './desejosDoSalario'
import { faltaEm2029, type Efeito2029 } from './efeitoDoDesejo'
import type { Centavos, Desejo, FuturoEntrada } from './futuro'

export type MudancaNaLista = { situacao: NonNullable<Desejo['situacao']> } | { apagar: true } | { mes: string }

const foraDaConta = (d: Desejo) => d.situacao === 'feito' || d.situacao === 'desisti'

/** O plano com estes desejos: sem os que já saíram e sem os do salário que cabem no limite (já é descontado). */
export function planoComALista(
  base: FuturoEntrada,
  lista: Desejo[],
  quemPaga: Record<string, QuemPaga>,
  limites: Record<string, number>,
): FuturoEntrada {
  const cabem = cabemNoLimite(
    lista.map(d => ({ ...d, centavos: d.valor })),
    quemPaga,
    limites,
  )
  return { ...base, desejos: lista.filter(d => !foraDaConta(d) && !cabem.has(d.id)) }
}

/** A lista como fica se a mudança valer. */
export const comAMudanca = (lista: Desejo[], id: string, m: MudancaNaLista): Desejo[] =>
  'apagar' in m ? lista.filter(d => d.id !== id) : lista.map(d => (d.id === id ? { ...d, ...m } : d))

export interface ContaDosDesejos {
  /** todos os desejos de hoje, no formato do motor */ lista: Desejo[]
  /** quem paga cada um hoje */ quemPaga: Record<string, QuemPaga>
  /** por que o número ainda pode mudar; vazio = está em dia */ aviso?: string
  /** 2029 com cada lista; null = não há conta para mostrar */
  comparar: (antes: Desejo[], depois: Desejo[], quemDepois?: Record<string, QuemPaga>) => Efeito2029 | null
}

export function contaDosDesejos(
  base: FuturoEntrada,
  lista: Desejo[],
  quemPaga: Record<string, QuemPaga>,
  limites: Record<string, number>,
): ContaDosDesejos {
  // a tela pergunta o mesmo "antes" para cada desejo e a cada letra digitada: cada plano roda o motor uma vez só
  const feitas = new Map<string, Centavos | null>()
  const falta = (l: Desejo[], quem: Record<string, QuemPaga>) => {
    const plano = planoComALista(base, l, quem, limites)
    const chave = JSON.stringify(plano.desejos)
    if (!feitas.has(chave)) feitas.set(chave, faltaEm2029(plano))
    return feitas.get(chave) ?? null
  }
  return {
    lista,
    quemPaga,
    comparar(antes, depois, quemDepois = quemPaga) {
      const a = falta(antes, quemPaga)
      const d = a === null ? null : falta(depois, quemDepois)
      return a === null || d === null ? null : { antes: a, depois: d }
    },
  }
}
