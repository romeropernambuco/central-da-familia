// As frases do Custo da casa (dono, 23/12/2026): o recado do alto e as 3 respostas. A tela só mostra.
import {
  aliviarSemana,
  folhaDaCasa,
  mediaPorMes,
  mudouDeMes,
  somar,
  type Falta,
  type FontesDaCasa,
  type Gasto,
  type MesDaCasa,
  type MudouDeMes,
  type Onde,
  type Semana,
  type Teste,
} from './custoDaCasa'
import { centavos, mesAnterior, mesLongo, plural, reais } from './formato'
import { textoPrivado, valoresOcultos } from './olho'

const diaDe = (iso: string) => Number(iso.slice(8))
export const nomeDaSemana = (s: Pick<Semana, 'de' | 'ate'>) =>
  s.de === s.ate ? `dia ${diaDe(s.de)}` : `${diaDe(s.de)} a ${diaDe(s.ate)}`
export const juntar = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`)
export const nomeDoMes = (mes: string) => mesLongo(`${mes}-01`)

export const LUGAR: Record<Onde, string> = {
  servicos: 'Abrir Serviços',
  folha: 'Abrir Folha',
  orcamento: 'Abrir o Orçamento',
  contador: 'Abrir o Contador',
  planejamento: 'Abrir as Contas do ano',
}
/** Uma linha por lugar: a pessoa abre cada tela uma vez só. */
export function faltasPorLugar(faltas: Falta[]) {
  const lugares = [...new Set(faltas.map(f => f.onde))]
  return lugares.map(onde => ({ onde, itens: faltas.filter(f => f.onde === onde) }))
}

/** O que pesa numa semana, sem repetir nome. */
function oQueJunta(gastos: Gasto[]): string {
  const nomes = (tipo: Gasto['tipo']) => [
    ...new Map(gastos.filter(g => g.tipo === tipo).map(g => [g.id, g.nome])).values(),
  ]
  const contas = nomes('conta')
  const resto = [...nomes('feira'), ...nomes('servico')]
  if (!contas.length) return `É a semana com mais gastos juntos: ${juntar(resto)}.`
  const vence = `É quando ${contas.length > 1 ? 'vencem' : 'vence'} ${juntar(contas)}`
  return resto.length ? `${vence}, junto com ${juntar(resto)}.` : `${vence}.`
}
export function porqueAperta(m: MesDaCasa): string {
  if (m.apertam.length !== 1) return ''
  return textoPrivado(oQueJunta(m.apertam[0].gastos))
}

/** O recado do alto: quanto custa e qual semana aperta. */
export function recadoDaCasa(m: MesDaCasa) {
  if (m.total === null)
    return {
      forte: 'Falta informar.',
      resto: 'Ainda não há nenhum gasto da casa com valor. Veja abaixo onde informar.',
    }
  if (valoresOcultos()) return { forte: 'Valores escondidos.', resto: '' }
  const valor = `${reais(m.total)} em ${nomeDoMes(m.mes)}, sem a folha.`
  if (!m.apertam.length) return { forte: valor, resto: 'Nenhum gasto tem dia marcado para dizer qual semana aperta.' }
  if (m.apertam.length > 1)
    return {
      forte: valor,
      resto: `As semanas de ${juntar(m.apertam.map(nomeDaSemana))} empatam: ${reais(m.apertam[0].total)} em cada uma.`,
    }
  return {
    forte: `${valor} A semana de ${nomeDaSemana(m.apertam[0])} aperta: ${reais(m.apertam[0].total)}.`,
    resto: porqueAperta(m),
  }
}

const vezesDe = (x: MudouDeMes, n: number) =>
  plural(n, x.tipo === 'feira' ? 'feira' : 'visita', x.tipo === 'feira' ? 'feiras' : 'visitas')
export function porqueMudou(x: MudouDeMes, mes: string): string {
  if (x.tipo === 'conta') return ''
  return `${vezesDe(x, x.vezesAgora)}. Em ${nomeDoMes(mesAnterior(mes))}, ${x.vezesAntes}.`
}
export function resumoDaMudanca(linhas: MudouDeMes[], mes: string): string {
  if (valoresOcultos()) return 'Valores escondidos.'
  const dif = centavos(somar(linhas.map(x => x.agora)) - somar(linhas.map(x => x.antes)))
  const nome = nomeDoMes(mes)
  const Nome = nome[0].toUpperCase() + nome.slice(1)
  if (!dif) return `${Nome} custa o mesmo.`
  return `${Nome} custa ${reais(Math.abs(dif))} a ${dif > 0 ? 'mais' : 'menos'}.`
}

export const PERGUNTAS = {
  aliviar: 'Dá para aliviar a semana que aperta sem cortar nada?',
  motivo: 'Mudou o preço ou foi o calendário?',
  ano: 'Quanto a casa custa em um ano?',
} as const
export type Pergunta = keyof typeof PERGUNTAS

/** As respostas às 3 perguntas, já com a frequência em teste. */
export function responderCasa(pergunta: Pergunta, f: FontesDaCasa, m: MesDaCasa, teste: Teste): string[] {
  if (m.total === null) return ['Falta informar os gastos da casa para responder.']
  if (valoresOcultos()) return ['Resposta escondida.']
  if (pergunta === 'aliviar') {
    const a = aliviarSemana(m)
    if (!a) return ['Trocar o dia de uma conta não alivia o mês.']
    return [
      `Sim. Peça para a conta ${a.conta.nome} vencer na semana de ${nomeDaSemana(a.para)}.`,
      `A semana mais pesada cai de ${reais(a.de)} para ${reais(a.ate)}. O mês custa o mesmo e 2029 não muda. A empresa precisa aceitar a data.`,
    ]
  }
  if (pergunta === 'motivo') {
    const mudaram = mudouDeMes(f, m.mes, teste).filter(x => x.agora !== x.antes)
    return [
      mudaram.length
        ? `Foi o calendário${Object.keys(teste).length ? ', junto com a mudança em teste' : ''}: ${juntar(mudaram.map(x => `${x.nome} tem ${vezesDe(x, x.vezesAgora)}, e eram ${x.vezesAntes}`))}.`
        : 'Nada mudou.',
      'O preço usado é o mesmo nos dois meses. Se uma conta subiu, corrija o valor no Contador.',
    ]
  }
  const media = mediaPorMes(f, teste)
  const folha = folhaDaCasa(f)
  return [
    `Perto de ${reais(Math.round(media * 12))} em um ano, sem a folha.`,
    `Dá ${reais(Math.round(media))} por mês, em média.${folha ? ` Com a folha, são ${reais(Math.round((media + folha.total) * 12))} em um ano.` : ''}`,
  ]
}
