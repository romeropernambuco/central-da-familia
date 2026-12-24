// As frases do Dinheiro que escapa (dono, 23/12/2026): o recado do alto e as 3 respostas. A tela só mostra.
import type { Lancamento } from '../api/tipos'
import {
  AUMENTO_MINIMO,
  type DinheiroQueEscapa as Achados,
  type MesDoGasto,
  type MesesQueFaltam,
  type SaiTodoMes,
  type Subiu,
} from './dinheiroQueEscapa'
import { centavos, mesLongo, reais } from './formato'
import { textoPrivado } from './olho'

/** { pergunta: resposta }, como o casal deixou guardado */
export type Escolhas = Record<string, string>
/** o gasto de todo mês já está dentro do grupo que subiu? */
export type Dentro = (gasto: SaiTodoMes, grupo: Subiu) => boolean
/** Quanto um gasto a menos por mês devolve a 2029, em reais por mês. null = não dá para calcular. */
export type Efeito = (porMes: number) => number | null

export const chaveSubiu = (mes: string, x: Subiu) => `subiu:${mes}:${x.nome}`
export const chaveTodoMes = (x: SaiTodoMes) => `todomes:${x.nome.toLowerCase()}`
export const chaveDobro = ([a, b]: [Lancamento, Lancamento]) => `dobro:${a.id}:${b.id}`
const somar = (l: number[]) => centavos(l.reduce((s, x) => s + x, 0))
const assinaturas = (a: Achados) => (a.todoMes ?? []).filter(x => x.jeito === 'assinatura')

/** Quanto sai a menos por mês. O que está nas duas listas conta uma vez só: vale o maior dos dois cortes. */
function corteEscolhido(a: Achados, mes: string, escolhas: Escolhas, dentro: Dentro): number {
  const voltam = (a.subiu ?? []).filter(x => escolhas[chaveSubiu(mes, x)] === 'volta')
  const cancelados = assinaturas(a).filter(x => escolhas[chaveTodoMes(x)] === 'cancela')
  const soltos = cancelados.filter(x => !voltam.some(g => dentro(x, g)))
  return somar([
    ...voltam.map(g => Math.max(g.aumento, somar(cancelados.filter(x => dentro(x, g)).map(x => x.porMes)))),
    ...soltos.map(x => x.porMes),
  ])
}

const meses = (n: number) => (n === 1 ? '1 mês completo' : `${n} meses completos`)
/** Quantos meses completos já há, quantos faltam e quando chega. */
function oQueFalta({ completos, chega, pelaMetade }: MesesQueFaltam, sabeTodoMes: boolean): string {
  const faltam = (n: number) => (n === 1 ? 'falta 1' : `faltam ${n}`)
  return [
    completos ? `Vocês já têm ${meses(completos)}.` : 'Ainda não há nenhum mês completo anotado.',
    sabeTodoMes
      ? ''
      : `Para dizer o que sai todo mês, preciso de 3 meses completos: ${faltam(3 - completos)}, e chega em ${mesLongo(chega.todoMes)}.`,
    `Para dizer o que subiu, preciso de 4 meses completos: ${faltam(4 - completos)}, e chega em ${mesLongo(chega.subiu)}.`,
    'Isso se vocês anotarem desde o começo de cada mês.',
    pelaMetade
      ? textoPrivado(
          `Não contei ${mesLongo(pelaMetade.mes)}: a primeira anotação é do dia ${pelaMetade.dia}, e um mês incompleto pode parecer aumento no mês seguinte.`,
        )
      : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** O recado do alto: uma frase que decide e uma que explica. */
export function recadoDoEscapa(
  a: Achados,
  mes: string,
  { escolhas, em2029, dentro = () => false }: { escolhas: Escolhas; em2029: Efeito; dentro?: Dentro },
) {
  const subiu = a.subiu ?? []
  const corte = corteEscolhido(a, mes, escolhas, dentro)
  const abertos = subiu.filter(x => !escolhas[chaveSubiu(mes, x)])
  const aumento = somar(abertos.map(x => x.aumento))
  const efeito = em2029(corte || aumento)
  const valor = efeito === null ? '' : reais(Math.round(efeito))
  // com corte marcado, o aumento sem resposta continua à vista: só está bom quando não falta nenhum
  const semResposta = abertos.length
    ? `Falta responder sobre ${abertos.length === 1 ? 'um gasto que subiu' : `${abertos.length} gastos que subiram`} ${reais(aumento)} por mês.`
    : ''
  if (corte)
    return {
      tom: abertos.length ? 'alerta' : 'bom',
      forte: valor ? `2029 ganha ${valor} por mês.` : `Saem ${reais(corte)} a menos por mês.`,
      resto: [
        semResposta,
        valor && `Com as escolhas de vocês, saem ${reais(corte)} a menos por mês. O valor de 2029 é uma estimativa.`,
      ]
        .filter(Boolean)
        .join(' '),
    }
  if (abertos.length)
    return {
      tom: 'alerta',
      forte: `${abertos.length === 1 ? 'Um gasto subiu' : `${abertos.length} gastos subiram`} ${reais(aumento)} por mês.`,
      resto: valor ? `Se continuar assim, 2029 perde ${valor} por mês, numa estimativa.` : '',
    }
  if (a.subiu)
    return {
      tom: 'bom',
      forte: subiu.length ? 'Vocês já decidiram sobre o que subiu.' : 'Nenhum gasto subiu de um jeito que preocupe.',
      resto: `Comparei ${mesLongo(mes)} com os 3 meses de antes. Aviso quando passa de R$ ${AUMENTO_MINIMO} por mês.`,
    }
  return {
    tom: 'falta',
    forte: a.todoMes ? 'Falta informar só a comparação.' : 'Falta informar.',
    resto: a.falta
      ? oQueFalta(a.falta, !!a.todoMes)
      : `${a.todoMes ? '' : 'Para dizer o que sai todo mês, preciso de 3 meses completos anotados. '}Para dizer o que subiu, preciso de 4 meses completos.`,
  }
}

export const PERGUNTAS = {
  comeco: 'Por onde eu começo?',
  motivo: 'Ficou mais caro ou compramos mais?',
  ano: 'Quanto as assinaturas custam em um ano?',
} as const
export type Pergunta = keyof typeof PERGUNTAS

/** As respostas às 3 perguntas, só com o que está anotado. */
export function responderGastos(
  pergunta: Pergunta,
  achados: Achados,
  historia: (nome: string) => MesDoGasto[],
  em2029: Efeito,
): string[] {
  const subiu = achados.subiu ?? []
  const fixas = assinaturas(achados)
  if (pergunta === 'ano') {
    const porMes = somar(fixas.map(x => x.porMes))
    return fixas.length
      ? [`${reais(centavos(porMes * 12))} em um ano.`, `Hoje são ${reais(porMes)} por mês.`]
      : ['Não achei assinatura nos últimos 3 meses.']
  }
  if (!subiu.length) return ['Nenhum gasto subiu mais do que o combinado. Não há por onde cortar com pressa.']
  if (pergunta === 'comeco') {
    const efeito = em2029(subiu[0].aumento)
    return [
      `Comece por: ${textoPrivado(subiu[0].nome)}.`,
      `É o que mais subiu.${efeito === null ? '' : ` Voltar ao que era devolve ${reais(Math.round(efeito))} por mês a 2029.`}`,
    ]
  }
  return subiu.map(x => {
    const meses = historia(x.nome)
    const ultimo = meses[meses.length - 1]
    const vezes = meses.slice(0, -1).reduce((s, m) => s + m.vezes, 0) / (meses.length - 1)
    const frase =
      x.motivo === 'mais vezes'
        ? `compraram mais. Eram cerca de ${Math.round(vezes)} por mês; no último mês foram ${ultimo.vezes}.`
        : `ficou mais caro. Cada compra foi de ${reais(Math.round(x.antes / vezes))} para ${reais(Math.round(ultimo.total / ultimo.vezes))}.`
    return textoPrivado(`${x.nome}: ${frase}`)
  })
}
