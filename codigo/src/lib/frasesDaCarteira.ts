// As frases da sugestão na Carteira: o aviso de 2029, o recado do alto e as 3 respostas. A tela só mostra.
import { mesLongo, reais } from './formato'
import type { SituacaoReserva } from './mapaCarteira'
import { gastoAMais, type Linha, type Modo, type PedidoDoMes, type TotaisDaCarteira } from './sugestaoCarteira'
import type { MudancaNoPlano } from './tudoQueRende'

export type EfeitoEm2029 = (m: MudancaNoPlano) => number | null
/** Valores do motor são estimativa: a tela mostra sem centavos. */
const cheio = (v: number) => reais(Math.round(Math.abs(v)))
const somar = (l: number[]) => l.reduce((s, x) => s + x, 0)
const numero = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const mesesTexto = (n: number) => `${numero(n)} ${n === 1 ? 'mês' : 'meses'}`

export interface MudancaDeGasto {
  valor: number
  modo: Modo
}
export const mudancaDa = (l: Pick<Linha, 'destinos' | 'sug' | 'modo'>): MudancaDeGasto => ({
  valor: gastoAMais(l.destinos, l.sug),
  modo: l.modo,
})

/** Quanto piora (ou melhora) 2029 com o que o casal mudou. null = nada mudou no gasto. */
export function avisoDaMudanca(mudancas: readonly MudancaDeGasto[], em2029: EfeitoEm2029) {
  const mudaram = mudancas.filter(m => m.valor !== 0)
  const valor = somar(mudaram.map(m => m.valor))
  const porMes = somar(mudaram.filter(m => m.modo === 'mes').map(m => m.valor))
  // um gasto a mais todo mês e outro a menos só desta vez empatam agora, mas não em 2029
  if (!valor && !porMes) return null
  const efeito = em2029({ agora: -valor, porMes })
  const quando = !porMes ? 'só desta vez' : porMes === valor ? 'todo mês' : 'parte todo mês e parte só desta vez'
  const mudou = valor
    ? `Gastar ${reais(Math.abs(valor))} a ${valor > 0 ? 'mais' : 'menos'}, ${quando}`
    : `Gastar o mesmo agora, mas ${reais(Math.abs(porMes))} a ${porMes > 0 ? 'mais' : 'menos'} todo mês`
  if (efeito === null)
    return { tom: 'alerta', forte: 'O efeito em 2029 não pôde ser calculado agora.', resto: `${mudou}.` }
  if (Math.abs(efeito) < 0.5) return { tom: 'neutro', forte: 'Quase não muda 2029.', resto: `${mudou}.` }
  return efeito < 0
    ? { tom: 'alerta', forte: 'Isso piora 2029.', resto: `${mudou}, tira ${cheio(efeito)} por mês de 2029.` }
    : { tom: 'bom', forte: 'Isso melhora 2029.', resto: `${mudou}, dá ${cheio(efeito)} por mês a mais em 2029.` }
}

export function recadoDaCarteira(linhas: readonly Linha[], t: TotaisDaCarteira) {
  if (linhas.every(l => l.situacao === 'depois'))
    return {
      forte: `${linhas.length === 1 ? 'Entrou' : 'Entraram'} ${reais(t.entrou)}, ainda sem destino.`,
      resto: 'Quando quiserem, a sugestão está logo abaixo.',
    }
  const combinado = linhas.every(l => l.situacao === 'ok')
  const salarios = somar(Object.values(t.salarios))
  const semSaldo = linhas.some(l => l.situacao !== 'depois' && l.sug.bolsa === 'sem-saldo')
  const antes = [t.contas && `${reais(t.contas)} para as contas`, salarios && `${reais(salarios)} para os salários`]
  const saem = antes.filter(Boolean).join(' e ')
  const forte = t.guarda
    ? `${combinado ? 'Combinado: guardar' : 'Dá para guardar'} ${reais(t.guarda)} dos ${reais(t.entrou)} que entraram.`
    : semSaldo
      ? 'Falta informar o saldo da conta para saber quanto dá para guardar.'
      : 'Desta vez não sobra nada para guardar.'
  // dinheiro sem nada para guardar não tem o botão "Já guardamos": ele não pode deixar o recado preso em "falta"
  const doCombinado = t.guardaPorFazer
    ? 'Está anotado. Falta vocês moverem o dinheiro no banco.'
    : t.guarda
      ? 'Vocês já fizeram no banco.'
      : 'Está anotado.'
  const resto = combinado ? doCombinado : saem && `Antes vão ${saem}.`
  return { forte, resto: resto || '' }
}

/** Os meses da reserva hoje e depois do que vai ser guardado. */
export function fraseDaReserva(hoje: SituacaoReserva, depois: SituacaoReserva, meses: number, guarda: number) {
  return {
    titulo: depois.completa
      ? `Reserva: meta de ${mesesTexto(meses)} coberta`
      : `Reserva: ${numero(depois.aguenta)} de ${mesesTexto(meses)}`,
    texto: guarda
      ? `Hoje cobre ${mesesTexto(hoje.aguenta)}. Se ${reais(guarda)} forem para ela, cobre ${mesesTexto(depois.aguenta)}.`
      : `Hoje ela cobre ${mesesTexto(hoje.aguenta)}.`,
  }
}

// ---------------------------------------------------------------- Pergunte à Carteira

export const PERGUNTAS = {
  todo: 'E se a gente guardar todo mês?',
  salario: 'E se o salário de cada um subir?',
  reserva: 'Quando a reserva chega à meta?',
} as const
export type Pergunta = keyof typeof PERGUNTAS
/** Quanto a pergunta do salário simula a mais para cada um. */
export const AUMENTO_SIMULADO = 500

export interface DadosDaResposta {
  linhas: readonly Linha[]
  pedido: PedidoDoMes
  hoje: string
  em2029: EfeitoEm2029
  guardarTodoMes: (valor: number) => number | null
  /** a reserva depois do que vai ser guardado; null = falta informar o custo do mês */
  reserva: SituacaoReserva | null
}

const SEM_CONTA = 'O efeito em 2029 não pôde ser calculado agora.'
/** O que sobrou para guardar da renda de todo mês; o extra fica de fora. */
const guardadoDaRenda = (linhas: readonly Linha[]) =>
  somar(linhas.filter(l => !l.entrada.extra && l.situacao !== 'depois').map(l => l.destinos.guarda))

export function responderCarteira(p: Pergunta, d: DadosDaResposta): { frases: string[]; fonte: string } {
  const v = guardadoDaRenda(d.linhas)
  if (p === 'todo') {
    const fonte = 'Fato: o que sobrou agora. Estimativa: que sobre igual todo mês, e o efeito em 2029.'
    if (!v) return { frases: ['Agora não sobra nada da renda certa para repetir todo mês.'], fonte }
    const efeito = d.guardarTodoMes(v)
    return {
      frases: [
        efeito === null ? SEM_CONTA : `2029 ganha ${cheio(efeito)} por mês.`,
        `É guardando ${reais(v)} todo mês, do mês que vem até dezembro de 2028. O dinheiro extra ficou de fora.`,
      ],
      fonte,
    }
  }
  if (p === 'salario') {
    const n = d.pedido.salarios.length
    const fonte = 'Fato: quantos salários existem. Estimativa: o efeito em 2029.'
    if (!n) return { frases: ['Falta informar o limite de cada um no Orçamento.'], fonte }
    const efeito = d.em2029({ porMes: AUMENTO_SIMULADO * n })
    return {
      frases: [
        efeito === null
          ? SEM_CONTA
          : `Com ${reais(AUMENTO_SIMULADO)} a mais para cada um, 2029 perde ${cheio(efeito)} por mês.`,
        `São ${reais(AUMENTO_SIMULADO * n)} a mais de gasto todo mês, agora e em 2029.`,
      ],
      fonte,
    }
  }
  const fonte = 'Fato: a reserva e o custo do mês de hoje. Estimativa: que sobre igual todo mês. Sem contar rendimento.'
  if (!d.reserva) return { frases: ['Falta informar quanto custa um mês protegido, no cartão da reserva.'], fonte }
  const { falta, meta } = d.reserva
  if (!falta) return { frases: ['Com o que vocês guardarem agora, ela já chega à meta.'], fonte }
  const quantos = v ? Math.ceil(falta / v) : 0
  return {
    frases: [
      v
        ? `Em ${mesesTexto(quantos)}, contando de ${mesLongo(d.hoje)}.`
        : `Faltam ${reais(falta)}. Sem guardar, ela não chega.`,
      `A meta é ${reais(meta)}. Depois do que vocês guardarem agora, faltam ${reais(falta)}.` +
        (v ? ` A conta é guardando ${reais(v)} por mês.` : ''),
    ],
    fonte,
  }
}
