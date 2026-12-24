// O efeito de um desejo em 2029, antes e depois de um "ok" (dono, 24/12/2026: todo "ok" mostra 2029 antes de valer).
// Só monta as 2 versões do plano e pergunta ao motor. O número é o mesmo "quanto falta" da Mesa e do Planejamento.
import { emModoRenda, futuro, type Centavos, type Desejo, type FuturoEntrada, type Mes } from './futuro'
import { reais } from './formato'
import { numerosRumo2029 } from './rumo2029'

export interface Efeito2029 {
  /** quanto falta por mês em 2029, com a margem; negativo = sobra */ antes: Centavos
  depois: Centavos
}

/** null = a virada já chegou, o rendimento não repõe a inflação ou falta algum número no plano. */
export function faltaEm2029(e: FuturoEntrada): Centavos | null {
  if (emModoRenda(e)) return null
  try {
    const falta = numerosRumo2029(futuro(e), e).falta_com_margem
    return falta === null ? null : Math.round(falta)
  } catch {
    // falta alguma taxa no plano: a tela diz que não deu para fazer a conta
    return null
  }
}

export const semDesejo = (e: FuturoEntrada, id: string): FuturoEntrada => ({
  ...e,
  desejos: e.desejos.filter(d => d.id !== id),
})

/** O plano com este desejo do jeito novo. Se ele já estava no plano, troca; nunca conta 2 vezes. */
export const comDesejo = (e: FuturoEntrada, d: Desejo): FuturoEntrada => ({
  ...e,
  desejos: [...e.desejos.filter(x => x.id !== d.id), d],
})

/** "faltam R$ 500 por mês", "sobram R$ 200 por mês" ou "a conta fecha". Nunca com sinal de menos. */
export const fraseDaFalta = (falta: Centavos) =>
  falta === 0 ? 'a conta fecha' : `${falta > 0 ? 'faltam' : 'sobram'} ${reais(Math.abs(falta) / 100)} por mês`

/**
 * Dá para levar o desejo para este mês com um toque? Com contrato adiantado, ou quando o dinheiro voltaria antes da
 * compra, a data da volta também precisa ser revista: aí é no Editar.
 */
export const podeUsarOMes = (d: Pick<Desejo, 'volta_de' | 'volta_mes'>, mes: Mes) =>
  d.volta_de === 'nada' || (d.volta_de !== 'contrato' && !!d.volta_mes && d.volta_mes >= mes)
