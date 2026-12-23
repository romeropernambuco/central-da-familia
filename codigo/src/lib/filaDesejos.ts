// Fila de desejos do casal (decisão do dono, 23/12/2026): cada desejo mostra o mês em que cabe, contando os que estão
// na frente. Só escolhe a ordem e pergunta ao motor (cabeDesejo). Nenhuma conta de 2029 é feita aqui.
import { cabeDesejo, compararMes, mesDaData, type Desejo, type FuturoEntrada, type Mes } from './futuro'

export interface LugarNaFila {
  id: string
  /** o mês em que cabe; null = não cabe até a virada, com o que está na frente */ mes: Mes | null
  /** cabe só depois do mês que a pessoa queria */ depois: boolean
  /** o caixa já fica apertado mesmo sem este desejo */ apertado: boolean
  /** quanto tira por mês da renda de 2029, em centavos; negativo = soma; null = sem conta */ tira: number | null
}

/** Põe os ids na ordem guardada. Quem é novo vai para o fim; quem saiu da lista é ignorado. */
export function ordenarFila(ids: string[], guardada: unknown): string[] {
  const antes = Array.isArray(guardada) ? guardada.filter((x): x is string => typeof x === 'string') : []
  const naOrdem = [...new Set(antes)].filter(id => ids.includes(id))
  return [...naOrdem, ...ids.filter(id => !naOrdem.includes(id))]
}

/** Troca com o vizinho de cima (-1) ou de baixo (1). Na ponta, devolve a mesma ordem. */
export function moverNaFila(ordem: string[], id: string, passo: -1 | 1): string[] {
  const i = ordem.indexOf(id)
  const j = i + passo
  if (i < 0 || j < 0 || j >= ordem.length) return ordem
  const nova = [...ordem]
  nova[i] = ordem[j]
  nova[j] = id
  return nova
}

/** `fila` já vem na ordem. Quem não cabe não ocupa lugar: o próximo é conferido como se ele não existisse. */
export function calcularFila(entrada: FuturoEntrada, fila: Desejo[]): LugarNaFila[] {
  const naFila = new Set(fila.map(d => d.id))
  const frente: Desejo[] = entrada.desejos.filter(d => !naFila.has(d.id))
  const hoje = mesDaData(entrada.hoje)
  return fila.map(original => {
    // mês que já passou: ninguém compra no passado, então a conta começa no mês de hoje
    const d = compararMes(original.mes, hoje) < 0 ? { ...original, mes: hoje } : original
    const base = { ...entrada, desejos: frente }
    const c = cabeDesejo(base, d)
    const mes = c.situacao === 'ainda nao cabe' ? c.caberia_em : d.mes
    const depois = mes !== null && mes !== original.mes
    const lugar = {
      id: d.id,
      mes,
      depois,
      apertado: c.situacao === 'apertado sem o desejo',
      // o efeito é o do mês em que cabe, não o do mês que a pessoa queria
      tira: (depois ? cabeDesejo(base, { ...d, mes }) : c).tira_por_mes_2029,
    }
    if (mes !== null) frente.push({ ...d, mes })
    return lugar
  })
}
