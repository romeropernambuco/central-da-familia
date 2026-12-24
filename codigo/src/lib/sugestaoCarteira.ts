// Para onde vai cada dinheiro que entrou no mês (desenho aprovado pelo dono em 23/12/2026): contas, salário de cada um
// do casal e, por último, guardar. Só conta, sem tela e sem rede. Valores em reais.
// Duas regras que não se quebram: a soma dos destinos é sempre o que entrou; e o que se sugere guardar nunca passa do
// que está livre no mapa da conta (lib/mapaCarteira.ts), para o mesmo dinheiro não ter dois donos.
import type { ControleReceitas, Envelope, FontesReceita, RecebimentoTela } from '../api/tipos'
import type { Caderno } from './aluguel'
import { centavos } from './formato'
import type { MapaDaConta, Parte } from './mapaCarteira'

const somar = (l: readonly number[]) => centavos(l.reduce((s, x) => s + x, 0))
const menos = (a: number, b: number) => Math.max(0, centavos(a - b))
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const valorValido = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

// ---------------------------------------------------------------- o que entrou

export interface EntradaDoMes {
  id: string
  nome: string
  /** 'AAAA-MM-DD' */
  data: string
  valor: number
  /** não é renda certa: vale só para este mês */
  extra: boolean
}
interface Anotada {
  id?: string
  data: string
  valor: number
  de?: string
  destino?: string
}
/** Estes já nasceram com dono em "Entrou dinheiro": não recebem outra sugestão. */
const JA_TEM_DESTINO = ['gasto combinado', 'reserva']

/** As mesmas fontes do "Entrou" do Início e de Gastos (lib/resumo/movimentacao.ts), uma por uma. */
export function entradasDoMes(
  mes: string,
  hoje: string,
  d: {
    recebimentos: readonly RecebimentoTela[]
    fontes: FontesReceita
    controle: ControleReceitas
    anotadas: readonly Anotada[]
    caderno: Caderno
    apelidos: Readonly<Record<string, string>>
  },
): { lista: EntradaDoMes[]; jaTemDestino: number } {
  const noMes = (data: string) => data.slice(0, 7) === mes && data.slice(0, 10) <= hoje
  const lista: EntradaDoMes[] = []
  for (const r of d.recebimentos) {
    const repete = !!d.fontes[r.id] && d.fontes[r.id].recorrencia !== 'unica'
    const extra = !repete && (r.tipo === 'retorno' || r.tipo === 'outro')
    const chegou = (ocorrencia: string, data: string, valor: number) =>
      lista.push({ id: `rec:${r.id}:${ocorrencia}`, nome: r.descricao, data: data.slice(0, 10), valor, extra })
    if (r.recebido_em && noMes(r.recebido_em)) chegou(r.mes_previsto, r.recebido_em, r.valor_recebido ?? r.valor)
    for (const [ocorrencia, c] of Object.entries(d.controle[r.id]?.recebidas ?? {})) {
      if (ocorrencia === r.mes_previsto && r.recebido_em) continue
      if (noMes(c.data)) chegou(ocorrencia, c.data, c.valor / 100)
    }
  }
  for (const [imovel, c] of Object.entries(d.caderno))
    for (const r of c.recebimentos)
      if (noMes(r.data)) {
        const nome = d.apelidos[imovel] ? `Aluguel: ${d.apelidos[imovel]}` : 'Aluguel'
        lista.push({ id: `alu:${imovel}:${r.mes}`, nome, data: r.data.slice(0, 10), valor: r.valor, extra: false })
      }
  const anotadas = d.anotadas.filter(e => noMes(e.data))
  const comDestino = anotadas.filter(e => JA_TEM_DESTINO.includes(e.destino ?? ''))
  anotadas.forEach((e, i) => {
    if (comDestino.includes(e)) return
    const extra = e.destino !== 'renda'
    const nome = e.de || 'Dinheiro que entrou'
    lista.push({ id: `ent:${e.id ?? `${e.data}:${i}`}`, nome, data: e.data.slice(0, 10), valor: e.valor, extra })
  })
  return {
    lista: lista
      .filter(e => e.valor > 0)
      .map(e => ({ ...e, valor: centavos(e.valor) }))
      .sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id)),
    jaTemDestino: somar(comDestino.map(e => e.valor)),
  }
}

// ---------------------------------------------------------------- o que o mês ainda pede

export interface SalarioDoMes {
  /** id do limite (envelope) da pessoa */
  id: string
  nome: string
  /** o que ainda resta do limite dela no mês */
  valor: number
}
export interface PedidoDoMes {
  contas: number
  salarios: SalarioDoMes[]
  /** o que pode ser guardado; null = falta informar o saldo da conta */
  livre: number | null
  /** quanto falta na conta para as contas e os salários; null = falta informar o saldo */
  falta: number | null
}

/**
 * Contas = faturas, contas com data, viagens e o que resta dos limites da Casa e dos filhos. O limite de cada um do
 * casal sai à parte, como salário. O mapa da conta só soma o limite de quem está olhando; aqui entram os dois, então o
 * livre daqui pode ser menor que o do mapa, nunca maior.
 */
export function pedidoDoMes(
  partes: readonly Parte[],
  envelopes: readonly Pick<Envelope, 'id' | 'nome' | 'livre' | 'casa' | 'dono' | 'dono_id' | 'dono_papel'>[],
  mapa: MapaDaConta | null,
): PedidoDoMes {
  const doCasal = envelopes.filter(e => !e.casa && e.dono_id && e.dono_papel === 'casal')
  const resto = (e: { livre: number }) => Math.max(0, e.livre)
  const salarios = doCasal.map(e => ({ id: e.id, nome: e.dono || e.nome, valor: centavos(resto(e)) }))
  const contas = somar([
    ...partes.filter(p => p.id !== 'dia').map(p => p.valor),
    ...envelopes.filter(e => !doCasal.includes(e)).map(resto),
  ])
  if (!mapa) return { contas, salarios, livre: null, falta: null }
  const sobra = centavos(mapa.saldo - contas - somar(salarios.map(s => s.valor)))
  return { contas, salarios, livre: Math.max(0, Math.min(sobra, mapa.livre)), falta: Math.max(0, -sobra) }
}

// ---------------------------------------------------------------- a sugestão e a decisão

export interface Destinos {
  contas: number
  salarios: Record<string, number>
  guarda: number
  /** o que não pode ser chamado de livre: já saiu da conta, já tem dono, ou falta informar o saldo */
  sobra: number
}
/** De onde sai um salário maior: do que seria guardado, do que está sem destino (falta o saldo), ou de lugar nenhum. */
export type Bolsa = 'livre' | 'sem-saldo' | 'falta'
export type Sugestao = Destinos & { bolsa: Bolsa }
/** Uma mudança vale todo mês ou só desta vez. */
export type Modo = 'mes' | 'vez'
export interface Combinado extends Destinos {
  s: 'ok'
  sug: Sugestao
  modo: Modo
  /** dia em que o casal confirmou */
  em: string
  /** dia em que o casal disse que já moveu o dinheiro no banco */
  feito?: string
}
export type Decisao = Combinado | { s: 'depois'; em: string }
/** Guardado em config_familia, chave 'carteira_decisoes': { id da entrada: decisão }. */
export type Decisoes = Record<string, Decisao>

export const somaDosDestinos = (d: Destinos) => somar([d.contas, ...Object.values(d.salarios), d.guarda, d.sobra])

const destinosValidos = (v: unknown, valor: number): v is Destinos =>
  objeto(v) &&
  [v.contas, v.guarda, v.sobra].every(valorValido) &&
  objeto(v.salarios) &&
  Object.values(v.salarios).every(valorValido) &&
  somaDosDestinos(v as unknown as Destinos) === valor

/** A decisão só vale se fechar com o que entrou: valor corrigido depois, ou dado estragado, volta a ser sugestão. */
export function decisaoDe(cru: unknown, entrada: EntradaDoMes): Decisao | null {
  const d = objeto(cru) ? cru[entrada.id] : null
  if (!objeto(d) || typeof d.em !== 'string') return null
  if (d.s === 'depois') return { s: 'depois', em: d.em }
  const bolsa = objeto(d.sug) && ['livre', 'sem-saldo', 'falta'].includes(String(d.sug.bolsa))
  if (d.s !== 'ok' || !bolsa || !destinosValidos(d, entrada.valor) || !destinosValidos(d.sug, entrada.valor))
    return null
  return { ...(d as unknown as Combinado), modo: d.modo === 'vez' ? 'vez' : 'mes' }
}

export interface Linha {
  entrada: EntradaDoMes
  situacao: 'sugere' | 'ok' | 'depois'
  destinos: Destinos
  sug: Sugestao
  modo: Modo
  feito: boolean
}

const salarioMudou = (d: Combinado, id: string) => (d.salarios[id] ?? 0) !== (d.sug.salarios[id] ?? 0)

/**
 * Enche na ordem contas, salário de cada um e guardar. O que já foi confirmado conta primeiro; depois, do dinheiro mais
 * antigo para o mais novo. "Agora não" fica sem destino e não ocupa lugar.
 */
export function linhasDaCarteira(
  entradas: readonly EntradaDoMes[],
  pedido: PedidoDoMes,
  cru: unknown,
  saldoConferidoEm: string | null,
): Linha[] {
  const decisoes = new Map(entradas.map(e => [e.id, decisaoDe(cru, e)]))
  const bolsa: Bolsa = pedido.livre === null ? 'sem-saldo' : pedido.falta ? 'falta' : 'livre'
  const falta = { contas: pedido.contas, salarios: new Map(pedido.salarios.map(s => [s.id, s.valor])) }
  let livre = pedido.livre ?? 0
  const ocupar = (d: Destinos, reservado: number) => {
    falta.contas = menos(falta.contas, d.contas)
    for (const [id, v] of falta.salarios) falta.salarios.set(id, menos(v, d.salarios[id] ?? 0))
    livre = menos(livre, reservado)
  }
  for (const d of decisoes.values()) {
    if (d?.s !== 'ok') continue
    // o dinheiro só deixa de ocupar o livre quando saiu da conta e o saldo foi conferido depois disso
    const jaSaiu = !!d.feito && !!saldoConferidoEm && saldoConferidoEm > d.feito
    ocupar(d, jaSaiu ? 0 : d.sug.guarda)
    // vocês escolheram outro salário: o próximo dinheiro não completa sozinho
    for (const id of falta.salarios.keys()) if (salarioMudou(d, id)) falta.salarios.set(id, 0)
  }
  return entradas.map(entrada => {
    const d = decisoes.get(entrada.id)
    if (d?.s === 'ok') return { entrada, situacao: 'ok', destinos: d, sug: d.sug, modo: d.modo, feito: !!d.feito }
    let resta = entrada.valor
    const tirar = (quanto: number) => {
      const v = Math.min(resta, quanto)
      resta = centavos(resta - v)
      return v
    }
    const contas = tirar(falta.contas)
    const salarios = Object.fromEntries([...falta.salarios].map(([id, v]) => [id, tirar(v)]))
    const guarda = tirar(livre)
    const sug: Sugestao = { contas, salarios, guarda, sobra: resta, bolsa }
    if (!d) ocupar(sug, guarda)
    return { entrada, situacao: d ? 'depois' : 'sugere', destinos: sug, sug, modo: 'mes', feito: false }
  })
}

/** Quanto a mais (ou a menos, negativo) se gasta contra a sugestão. Conta a menos não é economia: é conta sem dinheiro. */
export function gastoAMais(d: Pick<Destinos, 'contas' | 'salarios'>, sug: Sugestao): number {
  const ids = new Set([...Object.keys(d.salarios), ...Object.keys(sug.salarios)])
  const salarios = [...ids].map(id => (d.salarios[id] ?? 0) - (sug.salarios[id] ?? 0))
  return centavos(somar(salarios) + Math.max(0, d.contas - sug.contas))
}

/**
 * Os destinos com as contas e os salários que o casal escolheu; a soma nunca muda. Salário menor vira guardado; conta
 * menor fica sem destino, porque a conta continua existindo. null = não há de onde tirar.
 */
export function comMudanca(sug: Sugestao, novo: Pick<Destinos, 'contas' | 'salarios'>): Destinos | null {
  const aMais = gastoAMais(novo, sug)
  if (sug.bolsa === 'falta' && aMais > 0) return null
  const doGuardado = sug.bolsa === 'livre' ? aMais : 0
  const guarda = centavos(sug.guarda - doGuardado)
  const sobra = centavos(sug.sobra + Math.max(0, sug.contas - novo.contas) - (aMais - doGuardado))
  if ([novo.contas, guarda, sobra, ...Object.values(novo.salarios)].some(v => v < 0)) return null
  return { contas: novo.contas, salarios: novo.salarios, guarda, sobra }
}

/** De quanto em quanto os botões de mais e menos mexem. */
export const passoDe = (valor: number) => (valor >= 5000 ? 500 : 100)

/** Um toque em mais ou menos. `quem` = 'contas' ou o id do salário. null = não dá para mexer mais. */
export function mexer(atual: Destinos, sug: Sugestao, quem: string, sentido: 1 | -1, passo: number): Destinos | null {
  const antes = quem === 'contas' ? atual.contas : (atual.salarios[quem] ?? 0)
  const sugerido = quem === 'contas' ? sug.contas : (sug.salarios[quem] ?? 0)
  // o toque para na sugestão, para "mais" desfazer exatamente o que "menos" fez
  const cheio = Math.max(0, centavos(antes + sentido * passo))
  const passou = (antes < sugerido && cheio > sugerido) || (antes > sugerido && cheio < sugerido)
  const alvo = passou ? sugerido : cheio
  if (alvo === antes) return null
  const com = (v: number) =>
    comMudanca(
      sug,
      quem === 'contas' ? { ...atual, contas: v } : { ...atual, salarios: { ...atual.salarios, [quem]: v } },
    )
  const inteiro = com(alvo)
  if (inteiro || sentido < 0 || sug.bolsa === 'falta') return inteiro
  const resto = sug.bolsa === 'livre' ? atual.guarda : atual.sobra
  return resto > 0 ? com(centavos(antes + Math.min(passo, resto))) : null
}

/** Tira do que está guardado o que é de outro mês e grava a decisão desta entrada (null = volta a ser sugestão). */
export function comDecisao(cru: unknown, id: string, decisao: Decisao | null, mes: string): Decisoes {
  const antigas = objeto(cru) ? (cru as Decisoes) : {}
  const novas = Object.fromEntries(
    Object.entries(antigas).filter(([k, d]) => k !== id && objeto(d) && String(d.em).slice(0, 7) === mes),
  )
  return decisao ? { ...novas, [id]: decisao } : novas
}

export interface TotaisDaCarteira {
  entrou: number
  contas: number
  salarios: Record<string, number>
  guarda: number
  /** o que vai ser guardado e ainda não saiu da conta */
  guardaPorFazer: number
  /** sem destino: a sobra de cada entrada e o que ficou em "Agora não" */
  sobra: number
  /** o que o casal tirou das contas */
  contaSemDinheiro: number
}
export function totaisDaCarteira(linhas: readonly Linha[]): TotaisDaCarteira {
  const ativas = linhas.filter(l => l.situacao !== 'depois')
  const ids = new Set(ativas.flatMap(l => Object.keys(l.destinos.salarios)))
  const de = (f: (l: Linha) => number, onde = ativas) => somar(onde.map(f))
  return {
    entrou: de(l => l.entrada.valor, [...linhas]),
    contas: de(l => l.destinos.contas),
    salarios: Object.fromEntries([...ids].map(id => [id, de(l => l.destinos.salarios[id] ?? 0)])),
    guarda: de(l => l.destinos.guarda),
    guardaPorFazer: de(l => (l.feito ? 0 : l.destinos.guarda)),
    sobra: centavos(de(l => l.destinos.sobra) + de(l => (l.situacao === 'depois' ? l.entrada.valor : 0), [...linhas])),
    contaSemDinheiro: de(l => Math.max(0, l.sug.contas - l.destinos.contas)),
  }
}
