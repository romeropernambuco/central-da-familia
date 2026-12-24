// O roteiro da viagem (aba Viagens, pedido do dono em 03/12/2026): "viagem é algo constante em nossas vidas, mas requer
// planejamento; pensar sempre à frente e resolver antes de chegar". Aqui mora o que o plano de dinheiro (lib/viagem.ts)
// não guarda: as datas, quem vai, o orçamento por categoria, as compras à parte, o que ainda volta (revenda, imposto
// devolvido) e a lista "antes de ir" com prazo. A viagem feita vira régua para a próxima.
// Fica na chave `viagens_roteiro`; a chave `viagens` (o plano) não muda. Valores em reais.
import { diasEntre, somaDias } from './formato'

export const CATEGORIAS = [
  ['passagens', 'Passagens'],
  ['hospedagem', 'Hospedagem'],
  ['comida', 'Comida'],
  ['transporte', 'Transporte lá'],
  ['passeios', 'Passeios e ingressos'],
  ['taxas', 'Taxas e imprevistos'],
  ['seguro', 'Seguro e chip'],
] as const
export type Categoria = (typeof CATEGORIAS)[number][0]
export type Valores = Partial<Record<Categoria, number>>

export interface TarefaViagem {
  id: string
  texto: string
  /** até quando (AAAA-MM-DD); null = sem prazo */
  ate: string | null
  feita: boolean
}
export interface AReceber {
  id: string
  nome: string
  valor: number
  recebido: boolean
}
export interface ComprasViagem {
  /** a viagem conta com compras? (o normal é não) */
  ligado: boolean
  teto: number
  gasto: number
}
export interface RoteiroViagem {
  id: string
  nome: string
  ida: string
  volta: string
  pessoas: number
  /** quartos (ou 1 para apartamento): a hospedagem cresce por quarto, não por pessoa */
  quartos: number
  situacao: 'planejando' | 'feita'
  /** o previsto por categoria */
  orcado: Valores
  /** planejando: o que já está pago; feita: o que custou de verdade */
  pago: Valores
  compras: ComprasViagem
  aReceber: AReceber[]
  tarefas: TarefaViagem[]
}

const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const c2 = (v: number) => Math.round(v * 100) / 100
const dinheiro = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? c2(Math.min(n, 99_999_999)) : 0
}
const inteiro = (v: unknown, min: number, max: number, padrao: number) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao
}
const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const dia = (v: unknown) => (typeof v === 'string' && DIA.test(v) ? v : null)
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}

function lerValores(v: unknown): Valores {
  const o = obj(v),
    out: Valores = {}
  for (const [k] of CATEGORIAS) if (dinheiro(o[k])) out[k] = dinheiro(o[k])
  return out
}
const lista = <T>(v: unknown, f: (x: Record<string, unknown>) => T | null, max: number): T[] =>
  (Array.isArray(v) ? v : [])
    .map(x =>
      x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string'
        ? f(x as Record<string, unknown>)
        : null,
    )
    .filter((x): x is T => !!x)
    .slice(0, max)

/** O que veio da configuração: só passa roteiro com datas certas; o resto é consertado ou descartado. */
export function lerRoteiros(v: unknown): RoteiroViagem[] {
  return lista<RoteiroViagem>(
    v,
    o => {
      const ida = dia(o.ida),
        volta = dia(o.volta)
      if (!ida || !volta || volta < ida) return null
      const compras = obj(o.compras)
      return {
        id: o.id as string,
        nome: texto(o.nome, 60) || 'Viagem',
        ida,
        volta,
        pessoas: inteiro(o.pessoas, 1, 30, 2),
        quartos: inteiro(o.quartos, 1, 15, 1),
        situacao: o.situacao === 'feita' ? 'feita' : 'planejando',
        orcado: lerValores(o.orcado),
        pago: lerValores(o.pago),
        compras: { ligado: compras.ligado === true, teto: dinheiro(compras.teto), gasto: dinheiro(compras.gasto) },
        aReceber: lista<AReceber>(
          o.aReceber,
          a =>
            dinheiro(a.valor)
              ? {
                  id: a.id as string,
                  nome: texto(a.nome, 60) || 'A receber',
                  valor: dinheiro(a.valor),
                  recebido: a.recebido === true,
                }
              : null,
          20,
        ),
        tarefas: lista<TarefaViagem>(
          o.tarefas,
          t =>
            texto(t.texto, 120)
              ? { id: t.id as string, texto: texto(t.texto, 120), ate: dia(t.ate), feita: t.feita === true }
              : null,
          60,
        ),
      }
    },
    40,
  )
}

export const noitesDe = (r: Pick<RoteiroViagem, 'ida' | 'volta'>) => diasEntre(r.ida, r.volta)
export const diasDe = (r: Pick<RoteiroViagem, 'ida' | 'volta'>) => noitesDe(r) + 1
const soma = (v: Valores) => c2(CATEGORIAS.reduce((s, [k]) => s + (v[k] || 0), 0))

export interface TotaisRoteiro {
  /** a viagem, sem as compras */
  orcado: number
  pago: number
  falta: number
  /** só as compras: o teto (planejando) ou o gasto (feita) */
  compras: number
  /** o que ainda volta para o bolso (revenda, imposto devolvido) */
  aReceber: number
  jaRecebido: number
  /** a conta inteira: viagem (+ compras, se pedidas) menos tudo o que volta */
  total: number
}
/**
 * `comCompras` é o botão da tela: "sem compras" mostra a viagem pura (o normal); "com compras" soma as compras e tira
 * o que volta. Planejando, a viagem vale o maior entre o previsto e o já pago (pagar mais que o previsto não some).
 */
export function totaisDoRoteiro(r: RoteiroViagem, comCompras: boolean): TotaisRoteiro {
  const feita = r.situacao === 'feita'
  const pago = soma(r.pago)
  const orcado = feita ? pago : Math.max(soma(r.orcado), pago)
  const compras = !r.compras.ligado ? 0 : feita ? r.compras.gasto : Math.max(r.compras.teto, r.compras.gasto)
  const aReceber = c2(r.aReceber.reduce((s, a) => s + a.valor, 0))
  const jaRecebido = c2(r.aReceber.reduce((s, a) => s + (a.recebido ? a.valor : 0), 0))
  return {
    orcado,
    pago,
    falta: c2(Math.max(0, orcado - pago)),
    compras,
    aReceber,
    jaRecebido,
    total: comCompras ? c2(Math.max(0, orcado + compras - aReceber)) : orcado,
  }
}

export interface PerguntasDaLista {
  /** sai do Brasil: documento, seguro, câmbio e chip */
  fora: boolean
  criancas: boolean
  /** o voo de ida chega de madrugada */
  chegaDeMadrugada: boolean
  /** o voo de volta sai de madrugada */
  saiDeMadrugada: boolean
}
/**
 * A lista "antes de ir", de trás para frente a partir da ida. Cada prazo é o último dia bom para resolver com folga;
 * prazo que já passou vira hoje (a tarefa não nasce atrasada). As duas de madrugada vêm da última viagem de avião à
 * noite: quarto que só libera à tarde e família sem quarto na última noite.
 */
export function tarefasSugeridas(
  r: Pick<RoteiroViagem, 'ida' | 'volta' | 'pessoas'>,
  p: PerguntasDaLista,
  hoje: string,
): TarefaViagem[] {
  const ate = (diasAntes: number) => {
    const d = somaDias(r.ida, -diasAntes)
    return d < hoje ? hoje : d
  }
  const t: [string, string, number, boolean][] = [
    [
      'doc',
      p.criancas
        ? 'Conferir o documento de cada um (foto de criança envelhece rápido)'
        : 'Conferir o documento de cada um',
      150,
      p.fora,
    ],
    ['mala', 'Ver no bilhete se a mala está incluída e comprar a que faltar', 120, true],
    ['teto', 'Combinar o teto de gasto da viagem', 120, true],
    ['hotel', 'Reservar a hospedagem com cancelamento grátis', 90, true],
    ['vespera', 'Reservar o quarto desde a véspera: o voo chega de madrugada', 90, p.chegaDeMadrugada],
    [
      'ultima',
      'Pagar a última noite ou garantir a saída tardia por escrito: o voo sai de madrugada',
      90,
      p.saiDeMadrugada,
    ],
    ['assento', p.criancas ? 'Marcar os assentos juntos (criança ao lado de adulto)' : 'Marcar os assentos', 60, true],
    ['passeio', 'Comprar os ingressos que esgotam', 45, true],
    ['seguro', 'Fazer o seguro viagem', 30, p.fora],
    [
      'carro',
      r.pessoas > 4
        ? 'Reservar o carro do aeroporto: o grupo não cabe em um só'
        : 'Combinar a ida e a volta do aeroporto',
      21,
      true,
    ],
    ['chip', 'Resolver a internet e o cartão que vai usar lá', 14, p.fora],
    ['roupa', 'Separar a roupa do clima de lá (comprar aqui sai mais barato)', 14, true],
    ['copia', 'Guardar cópia dos documentos e das reservas no celular', 3, true],
  ]
  return t.filter(x => x[3]).map(([id, texto, dias]) => ({ id, texto, ate: ate(dias), feita: false }))
}

export type EstadoTarefa = 'feita' | 'atrasada' | 'perto' | 'depois'
/** "perto" = vence em até 14 dias (âmbar); "atrasada" = o prazo passou. */
export function estadoDaTarefa(t: TarefaViagem, hoje: string): EstadoTarefa {
  if (t.feita) return 'feita'
  if (!t.ate) return 'depois'
  if (t.ate < hoje) return 'atrasada'
  return diasEntre(hoje, t.ate) <= 14 ? 'perto' : 'depois'
}
/** As tarefas na ordem de fazer: abertas pelo prazo (sem prazo no fim), feitas por último. */
export function tarefasEmOrdem(r: RoteiroViagem): TarefaViagem[] {
  const peso = (t: TarefaViagem) => (t.feita ? '2' : '1') + (t.ate || '9999-99-99')
  return [...r.tarefas].sort((a, b) => (peso(a) < peso(b) ? -1 : peso(a) > peso(b) ? 1 : 0))
}
export const proximaTarefa = (r: RoteiroViagem) => tarefasEmOrdem(r).find(t => !t.feita) || null

/** A próxima viagem: a que ainda não acabou e sai primeiro. */
export function proximaViagem(l: readonly RoteiroViagem[], hoje: string): RoteiroViagem | null {
  return (
    l
      .filter(r => r.situacao === 'planejando' && r.volta >= hoje)
      .sort((a, b) => (a.ida < b.ida ? -1 : a.ida > b.ida ? 1 : 0))[0] || null
  )
}

export interface Regua {
  /** em quantas viagens feitas a régua se apoia */
  viagens: number
  /** hospedagem por quarto por noite */
  porNoite: number
  /** comida, transporte lá e passeios, por pessoa por dia */
  porPessoaDia: number
  /** taxas e imprevistos sobre o resto da viagem (%) */
  imprevisto: number
}
/**
 * A régua das viagens feitas: quanto custou de verdade a noite e o dia. Passagens e seguro ficam de fora (mudam com o
 * destino, não com o jeito de viajar). Sem viagem feita com noites e gasto, não há régua.
 */
export function reguaDasFeitas(l: readonly RoteiroViagem[]): Regua | null {
  let noites = 0,
    hosp = 0,
    pessoaDias = 0,
    diaADia = 0,
    taxas = 0,
    resto = 0,
    n = 0
  for (const r of l) {
    if (r.situacao !== 'feita' || noitesDe(r) < 1) continue
    const v = r.pago
    const dd = (v.comida || 0) + (v.transporte || 0) + (v.passeios || 0)
    if (!(v.hospedagem || 0) && !dd) continue
    n++
    if (v.hospedagem) {
      noites += noitesDe(r) * r.quartos
      hosp += v.hospedagem
    }
    pessoaDias += diasDe(r) * r.pessoas
    diaADia += dd
    taxas += v.taxas || 0
    resto += soma(v) - (v.taxas || 0)
  }
  if (!n) return null
  return {
    viagens: n,
    porNoite: noites ? c2(hosp / noites) : 0,
    porPessoaDia: pessoaDias ? c2(diaADia / pessoaDias) : 0,
    imprevisto: resto ? Math.round((taxas / resto) * 100) : 0,
  }
}

/**
 * O que a régua sugere para uma viagem nova, só no que ela mede: hospedagem por quarto e noite, o dia a dia (comida,
 * transporte lá e passeios juntos) por pessoa e dia, e a reserva de imprevistos. É ponto de partida, não cotação.
 */
export function sugestaoDaRegua(regua: Regua, r: Pick<RoteiroViagem, 'ida' | 'volta' | 'pessoas' | 'quartos'>) {
  const hospedagem = c2(regua.porNoite * r.quartos * noitesDe(r))
  const diaADia = c2(regua.porPessoaDia * r.pessoas * diasDe(r))
  const taxas = c2(((hospedagem + diaADia) * regua.imprevisto) / 100)
  return { hospedagem, diaADia, taxas, total: c2(hospedagem + diaADia + taxas) }
}

/** O link do mapa da família (um item à parte na mesma chave): só passa endereço https. */
export const ID_MAPA = '_mapa'
export function lerLinkDoMapa(v: unknown): string {
  const m = (Array.isArray(v) ? v : []).find(x => obj(x).id === ID_MAPA)
  const link = texto(obj(m).link, 300)
  return /^https:\/\/[^\s"'<>]+$/.test(link) ? link : ''
}
/** Regrava a lista inteira: os roteiros e, se houver, o link do mapa. */
export const paraGuardar = (roteiros: readonly RoteiroViagem[], linkMapa: string): unknown[] => [
  ...roteiros,
  ...(linkMapa ? [{ id: ID_MAPA, link: linkMapa }] : []),
]

export interface PassagemComprada {
  id: string
  nome: string
  ida: string
  volta: string
  pessoas: number
  /** O que já foi pago em passagens, em reais. */
  pago: number
  porPessoa: number
}
/** As passagens já pagas das viagens que ainda vão acontecer, da mais próxima para a mais distante. */
export function passagensCompradas(roteiros: RoteiroViagem[]): PassagemComprada[] {
  return roteiros
    .filter(r => r.situacao === 'planejando' && (r.pago.passagens || 0) > 0)
    .sort((a, b) => (a.ida < b.ida ? -1 : a.ida > b.ida ? 1 : 0))
    .map(r => {
      const pago = r.pago.passagens || 0
      return {
        id: r.id,
        nome: r.nome,
        ida: r.ida,
        volta: r.volta,
        pessoas: r.pessoas,
        pago,
        porPessoa: c2(pago / Math.max(1, r.pessoas)),
      }
    })
}
