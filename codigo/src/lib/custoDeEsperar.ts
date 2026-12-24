// Custo de esperar: "se eu decidir um mês depois, o que eu perco?" e "qual é o último mês em que ainda vale?".
// Serve às decisões da Mesa que têm mês (entrada, alugar, vender).
// Nenhuma conta de renda é feita aqui: só troca o mês da decisão e pergunta à Mesa, mês a mês.
import { mesCurto, reais } from './formato'
import { compararMes, type FuturoEntrada, type Mes } from './futuro'
import { montarMesa, type Decisao } from './mesaDecisoes'
import { mesMais } from './plano'

export interface MesDeEspera {
  mes: Mes
  /** quanto a decisão melhora 2029 por mês se for tomada neste mês (centavos); null = não dá para calcular */
  melhora2029: number | null
  /**
   * O que entraria a mais no caixa até a virada. Hoje é sempre null: para medir é preciso aplicar a decisão
   * na entrada do motor, e quem faz isso é uma função interna da Mesa. Copiar a função criaria duas fontes
   * para a mesma regra. Quando a Mesa exportar essa função, este número passa a ser preenchido aqui.
   * Nunca somar com `melhora2029`: um é por mês de 2029, o outro é dinheiro de uma vez até a virada.
   */
  guardadoNaVirada: number | null
  /** o motivo da Mesa para a decisão não valer neste mês */
  erro: string | null
}

export interface Espera {
  /** o id da decisão */
  id: string
  meses: MesDeEspera[]
  /** quanto a melhora de 2029 cai, em média, a cada mês de espera (centavos por mês de 2029; positivo = piora) */
  porMes2029: number | null
  /** último mês olhado em que a decisão vale e ainda melhora 2029; null = nenhum */
  ultimoMesQueVale: Mes | null
  /** melhora no primeiro mês que vale menos a melhora no último que vale; null = menos de dois meses para comparar */
  piorSeEsperar: number | null
}

/** Trava para um `ate` distante não prender o celular: cada mês custa uma rodada inteira da Mesa. */
export const MAXIMO_DE_MESES = 36

const mesValido = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m)
const vale = (m: MesDeEspera): m is MesDeEspera & { melhora2029: number } =>
  m.erro === null && m.melhora2029 !== null && m.melhora2029 > 0

type ComMes = Extract<Decisao, { tipo: 'entrada' | 'alugar' | 'vender' }>
const temMes = (d: Decisao): d is ComMes => d.tipo === 'entrada' || d.tipo === 'alugar' || d.tipo === 'vender'

/** Os meses a olhar: do mês da decisão até `ate`. Mês escrito errado é olhado sozinho, e a Mesa devolve o motivo. */
function mesesAOlhar(inicio: Mes, ate: Mes): Mes[] {
  if (!mesValido(inicio) || !mesValido(ate)) return [inicio]
  const meses: Mes[] = []
  for (let i = 0; i < MAXIMO_DE_MESES; i++) {
    const mes = mesMais(inicio, i)
    if (i > 0 && compararMes(mes, ate) > 0) break
    meses.push(mes)
  }
  return meses
}

function resumo(meses: MesDeEspera[]): Pick<Espera, 'porMes2029' | 'ultimoMesQueVale' | 'piorSeEsperar'> {
  const primeiro = meses.findIndex(vale)
  const ultimo = meses.map(vale).lastIndexOf(true)
  const a = meses[primeiro]
  const b = meses[ultimo]
  if (!a || !b || !vale(a) || !vale(b)) return { porMes2029: null, ultimoMesQueVale: null, piorSeEsperar: null }
  // Com um mês só não existe "esperar": dizer zero seria inventar que esperar não custa nada.
  if (primeiro === ultimo) return { porMes2029: null, ultimoMesQueVale: b.mes, piorSeEsperar: null }
  const piorSeEsperar = a.melhora2029 - b.melhora2029
  return { porMes2029: Math.round(piorSeEsperar / (ultimo - primeiro)), ultimoMesQueVale: b.mes, piorSeEsperar }
}

/**
 * O que a decisão perde a cada mês de espera, do mês dela até o último mês antes da virada (ou `ate`).
 * null para decisão sem mês (gastar menos, guardar, desistir) e para adiar, que já é uma espera.
 * A entrada `oficial` não é alterada.
 */
export function custoDeEsperar(oficial: FuturoEntrada, d: Decisao, ate?: Mes): Espera | null {
  if (!temMes(d)) return null
  const fim = ate ?? mesMais(oficial.parametros.virada, -1)
  const meses = mesesAOlhar(d.mes, fim).map((mes): MesDeEspera => {
    const naMesa = montarMesa(oficial, [{ ...d, mes }], []).decisoes[0]
    return { mes, melhora2029: naMesa?.sozinha ?? null, guardadoNaVirada: null, erro: naMesa?.erro ?? null }
  })
  return { id: d.id, meses, ...resumo(meses) }
}

/** Todas as decisões com mês, da que mais perde por esperar para a que menos perde. Sem número vai para o fim. */
export function filaDeEspera(oficial: FuturoEntrada, decisoes: Decisao[]): Espera[] {
  const esperas = decisoes.flatMap(d => custoDeEsperar(oficial, d) ?? [])
  const peso = (e: Espera) => e.piorSeEsperar ?? Number.NEGATIVE_INFINITY
  // sort é estável: no empate fica a ordem em que as decisões chegaram
  return esperas.sort((a, b) => (peso(b) === peso(a) ? 0 : peso(b) > peso(a) ? 1 : -1))
}

/** Até quando vale. Só diz "não conta mais" se a conta olhou um mês depois e viu que não contava. */
function fraseDoLimite(e: Espera, ultimo: Mes): string {
  const olhouDepois = e.meses.some(m => compararMes(m.mes, ultimo) > 0)
  return olhouDepois
    ? `Depois de ${mesCurto(ultimo)} não conta mais em 2029.`
    : `Vale pelo menos até ${mesCurto(ultimo)}, o último mês olhado.`
}

/** Frase curta para a tela. `nome` é como a pessoa chama a decisão: "Alugar a sala". */
export function fraseDaEspera(e: Espera, nome: string): string {
  const ultimo = e.ultimoMesQueVale
  if (ultimo === null) {
    const motivo = e.meses.find(m => m.erro)?.erro
    return `${nome}: não dá para calcular o custo de esperar.${motivo ? ` ${motivo}` : ''}`
  }
  const limite = fraseDoLimite(e, ultimo)
  if (e.piorSeEsperar === null || e.porMes2029 === null)
    return `${nome}: não dá para calcular o custo de esperar, porque só um mês vale. ${limite}`
  if (e.piorSeEsperar === 0) return `${nome}: esperar não muda 2029; decidir cedo só ajuda o caixa de agora. ${limite}`
  // A média pode arredondar para zero centavo: aí vale mais dizer o total do que "R$ 0".
  if (e.porMes2029 === 0) {
    const total = reais(Math.abs(e.piorSeEsperar) / 100)
    const verbo = e.piorSeEsperar > 0 ? 'tira' : 'soma'
    return `${nome}: esperar até ${mesCurto(ultimo)} ${verbo} ${total} por mês de 2029. ${limite}`
  }
  const verbo = e.porMes2029 > 0 ? 'tira' : 'soma'
  return `${nome}: cada mês de espera ${verbo} ${reais(Math.abs(e.porMes2029) / 100)} por mês de 2029. ${limite}`
}
