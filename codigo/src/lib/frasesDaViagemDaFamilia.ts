// As frases da Viagem da família (dono, 23/12/2026) e a leitura do que a pessoa digita. A tela só mostra.
import {
  compararCompra,
  MAXIMO_DE_PARCELAS,
  type CompraEmEstudo,
  type Saida,
  type SaidaComparada,
} from './antesDeComprar'
import type { Centavos, FuturoEntrada, Mes } from './futuro'
import { mesLongo, NBSP, plural, reais, textoParaValor, valorDigitadoValido } from './formato'
import {
  estudarViagem,
  precoQueEmpata,
  reservaComAsDuas,
  VALOR_MAXIMO,
  type CofrinhoCalculado,
  type CofrinhoPlanejado,
  type Estudo,
  type Reserva,
  type Teto,
} from './viagemDaFamilia'

export const TITULO: Record<Saida, string> = {
  agora: 'Pagar agora',
  parcelar: 'Parcelar',
  esperar: 'Esperar 6 meses',
}
const FACAM: Record<Saida, string> = { agora: 'Paguem agora', parcelar: 'Parcelem', esperar: 'Esperem 6 meses' }

export const dinheiro = (c: Centavos) => reais(c / 100)
/** Estimativa: sem centavos. */
export const arredondado = (c: Centavos) => reais(Math.round(c / 100))
/** Quanto tira por mês de 2029. */
export const quantoTira = (c: Centavos) => (c < 50 ? `menos de R$${NBSP}1` : arredondado(c))
export const mesDeAno = (m: Mes) => `${mesLongo(`${m}-01`)} de ${m.slice(0, 4)}`
/** A reserva que o plano da família usa. */
export const nomeDaReserva = (e: FuturoEntrada) =>
  e.parametros.piso_meses > 0 ? `a reserva de ${plural(e.parametros.piso_meses, 'mês', 'meses')} de gastos` : 'a conta'
const naReserva = (e: FuturoEntrada) => `n${nomeDaReserva(e)}`

/* ---------- o que a pessoa digita ---------- */

export type Lido<T> = { valor: T; erro?: undefined } | { valor?: undefined; erro: string }

/** Texto do campo vira centavos, ou a frase que diz o que falta. */
export function lerDinheiro(texto: string, oque: string, zeroPode = false): Lido<Centavos> {
  if (!texto.trim()) return { erro: `Falta informar ${oque}.` }
  if (textoParaValor(texto) * 100 > VALOR_MAXIMO || /^\d{10,}/.test(texto))
    return { erro: `Número grande demais. Confiram os zeros em ${oque}.` }
  if (!valorDigitadoValido(texto)) return { erro: `Não entendi ${oque}. Usem só números e uma vírgula.` }
  const valor = Math.round(textoParaValor(texto) * 100)
  return valor || zeroPode ? { valor } : { erro: `Confiram ${oque}: precisa ser maior que zero.` }
}
export function lerParcelas(texto: string): Lido<number> {
  const n = Number(texto)
  return /^\d+$/.test(texto.trim()) && n >= 1 && n <= MAXIMO_DE_PARCELAS
    ? { valor: n }
    : { erro: `Falta informar as parcelas: de 1 a ${MAXIMO_DE_PARCELAS}. Usem 1 para pagar de uma vez.` }
}
export interface CamposDaViagem {
  valor: string
  parcelas: string
  depois: string
}
export function lerCompra(c: CamposDaViagem): Lido<CompraEmEstudo> {
  const valor = lerDinheiro(c.valor, 'quanto custa a viagem')
  if (valor.erro !== undefined) return valor
  const parcelas = lerParcelas(c.parcelas)
  if (parcelas.erro !== undefined) return parcelas
  const compra = { valor: valor.valor, parcelas: parcelas.valor }
  if (!c.depois.trim()) return { valor: compra }
  const depois = lerDinheiro(c.depois, 'o preço daqui a 6 meses')
  return depois.erro !== undefined ? depois : { valor: { ...compra, valorDepois: depois.valor } }
}
export interface CamposDoCofrinho {
  meta: string
  ja: string
  porMes: string
}
export function lerCamposDoCofrinho(c: CamposDoCofrinho): Lido<CofrinhoPlanejado> {
  const meta = lerDinheiro(c.meta, 'a meta do cofrinho')
  if (meta.erro !== undefined) return meta
  const ja = lerDinheiro(c.ja.trim() || '0', 'quanto já está guardado', true)
  if (ja.erro !== undefined) return ja
  const porMes = lerDinheiro(c.porMes, 'quanto guardar por mês', true)
  if (porMes.erro !== undefined) return porMes
  return { valor: { meta: meta.valor, ja: ja.valor, porMes: porMes.valor } }
}

/* ---------- antes de comprar ---------- */

export interface Recado {
  tom: 'bom' | 'alerta' | 'ruim'
  forte: string
  resto: string[]
}

function porQue({ comparacao, compra, melhor }: Estudo, m: SaidaComparada, reserva: string): string {
  const cabem = comparacao.saidas.filter(s => s.caixa === 'cabe')
  if (comparacao.saidas.length > 1 && cabem.length === 1) return `É a única saída que não mexe ${reserva}.`
  const subiu = (compra.valorDepois ?? 0) > compra.valor
  const motivo =
    m.saida === 'esperar'
      ? (compra.valorDepois ?? compra.valor) < compra.valor
        ? 'O preço cai, e o dinheiro rende por mais tempo antes de sair.'
        : 'O dinheiro rende por mais tempo antes de sair.'
      : m.saida === 'parcelar'
        ? `O dinheiro sai aos poucos e rende enquanto isso.${subiu ? ' Esperar sairia mais caro.' : ''}`
        : subiu
          ? 'Esperar sairia mais caro.'
          : 'As saídas dão quase no mesmo.'
  if (cabem.length < 2) return motivo
  const pior = Math.max(...cabem.map(s => s.tira!))
  const diferenca = Math.round(pior / 100) - Math.round(melhor!.tira! / 100)
  if (!diferenca) return `${motivo} A diferença entre as saídas é menor que R$${NBSP}1 por mês.`
  return `${motivo} A diferença para a pior saída é de ${reais(diferenca)} por mês.`
}

/** A resposta do alto: o que fazer, em que mês, quanto tira de 2029 e por quê. */
export function recadoDaViagem(e: FuturoEntrada, estudo: Estudo, limite: Centavos | null): Recado {
  const { comparacao, melhor: m, empate, caberia } = estudo
  if (!m) {
    if (comparacao.saidas.some(s => s.caixa === 'cabe'))
      return {
        tom: 'alerta',
        forte: 'Cabe, mas não dá para dizer quanto tira de 2029.',
        resto: ['Hoje o rendimento do plano não repõe a inflação.'],
      }
    if (comparacao.saidas.some(s => s.caixa === 'ja apertado'))
      return {
        tom: 'ruim',
        forte: `Esperem. Mesmo sem a viagem, já falta dinheiro para ${nomeDaReserva(e)}.`,
        resto: [],
      }
    return {
      tom: 'ruim',
      forte: 'Ainda não cabe.',
      resto: [
        `Todas as saídas mexem ${naReserva(e)}.`,
        caberia
          ? `De uma vez, caberia em ${mesDeAno(caberia)}.`
          : 'Pagando de uma vez, também não cabe até dezembro de 2028.',
      ],
    }
  }
  const quando = m.de === m.ate ? `em ${mesDeAno(m.de)}` : `de ${mesDeAno(m.de)} a ${mesDeAno(m.ate)}`
  return {
    tom: 'bom',
    forte: `${FACAM[m.saida]}. Cabe ${quando} e tira ${quantoTira(m.tira!)} por mês de 2029.`,
    resto: [
      porQue(estudo, m, naReserva(e)),
      ...(empate
        ? [`Se o preço passar de ${dinheiro(empate.preco)}, ${TITULO[empate.outra].toLowerCase()} fica melhor.`]
        : []),
      ...(limite !== null && m.tira! > limite
        ? [`Atenção: passa do limite de ${dinheiro(limite)} por mês que vocês escolheram.`]
        : []),
    ],
  }
}

export const comoPaga = (s: SaidaComparada) =>
  s.de === s.ate
    ? `${dinheiro(s.total)} em ${mesDeAno(s.de)}.`
    : `${dinheiro(s.total)} em parcelas de até ${dinheiro(s.porMes)}, de ${mesDeAno(s.de)} a ${mesDeAno(s.ate)}.`
export const seCabe = (s: SaidaComparada) =>
  s.caixa === 'cabe'
    ? 'Cabe.'
    : s.caixa === 'aperta'
      ? `Aperta a reserva em ${mesDeAno(s.mesQueAperta!)}.`
      : 'A reserva já aperta sem a viagem.'

/** Como 2029 está antes desta viagem. */
export const frase2029 = (falta: Centavos) =>
  falta > 0
    ? `Mesmo sem esta viagem, já faltam ${arredondado(falta)} por mês em 2029. A viagem aumenta essa falta.`
    : `Sem esta viagem, 2029 tem sobra de ${arredondado(-falta)} por mês.`

/* ---------- o teto ---------- */

const COMO: Record<Saida, (n: number) => string> = {
  agora: () => 'pagando agora',
  parcelar: n => `parcelando em ${n} vezes`,
  esperar: () => 'esperando 6 meses',
}
export const comoNoTeto = (t: Teto, parcelas: number) => COMO[t.saida](parcelas)
export const quemSegura = (e: FuturoEntrada, t: Teto) => (t.segura === '2029' ? 'o limite de 2029' : nomeDaReserva(e))
export const maiorTeto = (tetos: Teto[]) => tetos.reduce((a, b) => (b.valor > a.valor ? b : a))
export function porQueDoTeto(e: FuturoEntrada, t: Teto, limite: Centavos): string {
  if (!t.valor)
    return t.segura === '2029'
      ? `Com esse limite, não dá para gastar nem R$${NBSP}100 na viagem.`
      : `Não dá para gastar nem R$${NBSP}100 sem mexer ${naReserva(e)}.`
  return t.segura === '2029'
    ? `Acima disso, a viagem tira mais de ${dinheiro(limite)} por mês de 2029.`
    : `Acima disso, falta dinheiro para ${nomeDaReserva(e)}.`
}

/* ---------- pergunte à viagem ---------- */

export const PERGUNTAS_DA_VIAGEM = {
  sobe: 'E se o preço subir enquanto a gente espera?',
  menos: 'E se a viagem custar 10% menos?',
  duas: 'E se fizermos a viagem e o cruzeiro?',
} as const
export type PerguntaDaViagem = keyof typeof PERGUNTAS_DA_VIAGEM

function seSubir(e: FuturoEntrada, { compra }: Estudo): string[] {
  const semPreco = compararCompra(e, { valor: compra.valor, parcelas: compra.parcelas })
  if (!semPreco?.saidas.some(s => s.saida === 'esperar')) return ['O plano só enxerga até dezembro de 2028.']
  const empate = precoQueEmpata(e, semPreco)
  if (!empate)
    return [
      'Pagar agora ou parcelar não cabe.',
      'Então esperar é o caminho, mesmo que o preço suba. Confiram o preço de novo daqui a 6 meses.',
    ]
  const aMais = empate.preco - compra.valor
  return [
    `Esperar só vale até ${dinheiro(empate.preco)}.`,
    `${aMais > 0 ? `São ${dinheiro(aMais)} a mais que hoje. ` : ''}Se subir mais que isso, ${TITULO[empate.outra].toLowerCase()} tira menos de 2029.`,
  ]
}

function seCustarMenos(e: FuturoEntrada, { compra, melhor }: Estudo): string[] {
  const menos = (v: Centavos) => Math.round(v * 0.9)
  const novo = estudarViagem(e, {
    ...compra,
    valor: menos(compra.valor),
    ...(compra.valorDepois ? { valorDepois: menos(compra.valorDepois) } : {}),
  })
  if (!novo) return ['O valor é pequeno demais para esta conta.']
  if (!novo.melhor) return [`Por ${dinheiro(novo.compra.valor)}, ainda não cabe.`]
  const ganho = melhor ? Math.round(melhor.tira! / 100) - Math.round(novo.melhor.tira! / 100) : 0
  return [
    !melhor
      ? 'Aí passa a caber.'
      : ganho > 0
        ? `2029 perde ${reais(ganho)} a menos por mês.`
        : `Muda menos de R$${NBSP}1 por mês em 2029.`,
    `A viagem sairia por ${dinheiro(novo.melhor.total)}. A melhor saída: ${TITULO[novo.melhor.saida].toLowerCase()}.`,
  ]
}

function seForemAsDuas(
  e: FuturoEntrada,
  { compra, melhor: m }: Estudo,
  cofre: (CofrinhoCalculado & { meta: Centavos }) | null,
  limite: Centavos | null,
): string[] {
  if (!m) return ['Primeiro a viagem precisa caber.']
  if (!cofre?.cheio || cofre.uso?.tira == null)
    return ['Falta o cofrinho encher.', 'Preencham a meta e quanto guardar por mês no cofrinho do cruzeiro.']
  const total = m.tira! + cofre.uso.tira
  const viagem = { valor: m.total, vezes: m.saida === 'parcelar' ? compra.parcelas : 1, de: m.de }
  const reserva = reservaComAsDuas(e, viagem, cofre.meta, cofre.cheio)
  return [
    `Juntas, tiram ${quantoTira(total)} por mês de 2029.`,
    ...(limite === null
      ? []
      : [
          total > limite
            ? `Passa do limite de ${dinheiro(limite)} para uma viagem.`
            : `Fica dentro do limite de ${dinheiro(limite)}.`,
        ]),
    reserva === 'cabe'
      ? `Com as duas, ${nomeDaReserva(e)} continua inteira.`
      : `Com as duas, falta dinheiro para ${nomeDaReserva(e)}.`,
  ]
}

export function responderViagem(
  pergunta: PerguntaDaViagem,
  e: FuturoEntrada,
  estudo: Estudo,
  cofre: (CofrinhoCalculado & { meta: Centavos }) | null,
  limite: Centavos | null,
): string[] {
  if (pergunta === 'sobe') return seSubir(e, estudo)
  if (pergunta === 'menos') return seCustarMenos(e, estudo)
  return seForemAsDuas(e, estudo, cofre, limite)
}

/* ---------- o cofrinho ---------- */

export const fraseDaReserva = (e: FuturoEntrada, r: Reserva) =>
  r === 'cabe'
    ? `Nesse mês, ${nomeDaReserva(e)} continua inteira.`
    : r === 'aperta'
      ? `Nesse mês, falta dinheiro para ${nomeDaReserva(e)}.`
      : `Mesmo sem o cruzeiro, já falta dinheiro para ${nomeDaReserva(e)}.`
