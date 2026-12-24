// Plano do mês que vem (dono, 23/12/2026): o que fazer, em que dia e qual funcionário do Escritório cuida.
// As tarefas saem só do que a família já cadastrou. O que falta vira "Falta informar", com o lugar de informar.
// Aprovar não paga nada: só guarda que o casal combinou. O prazo é o dia 25 do mês anterior (dono, 23/12/2026).
import type { Fatura, FaturaBanco, ImovelTela, RecebimentoTela } from '../api/tipos'
import { cadernoNovo, semReceberNoMes, vencimento, type Caderno } from './aluguel'
import { lerContasDoAno, vencimentoNoAno } from './contasDoAno'
import { mesMais } from './plano'

export const DIA_DE_APROVAR = 25

export interface Tarefa {
  id: string
  dia: number
  /** dia do vencimento; null = não atrasa nada se mudar */ limite: number | null
  /** id do funcionário em lib/escritorio/equipe */ quem: string
  /** o que fazer, sem nome nem valor (a tela esconde os dois com o olho fechado) */ acao: string
  nome: string
  /** em reais; null = não tem valor cadastrado */ valor: number | null
  /** a fatura ainda está aberta: o valor vai mudar */ aberta?: boolean
}
export type Lugar = 'contador' | 'imoveis' | 'recebimentos' | 'cartoes'
export interface Falta {
  id: string
  /** o que falta, sem nome */ texto: string
  nome: string
  lugar: Lugar
}
export interface DadosDoPlano {
  faturas: Fatura[]
  faturasBanco: FaturaBanco[]
  recebimentos: RecebimentoTela[]
  imoveis: ImovelTela[]
  caderno: Caderno
  /** configurações como vieram do banco */
  contasFixas: unknown
  contasAno: unknown
  rendas: unknown
  folha: unknown
}

const DIA_DO_SALARIO = 5 // o mesmo dia que a Folha da Casa usa quando a família não escolheu outro
const DIA_DA_GUIA = 7
interface ComDia {
  id: string
  nome: string
  valor: number
  dia: number | null
}
const dia = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 31 ? Number(v) : null)
function lista(cru: unknown, valor: string, campoDia: string): (ComDia & Record<string, unknown>)[] {
  if (!Array.isArray(cru)) return []
  return cru.flatMap((x: Record<string, unknown> | null) =>
    x && typeof x === 'object' && x.id != null && Number(x[valor]) > 0
      ? [{ ...x, id: String(x.id), nome: String(x.nome ?? ''), valor: Number(x[valor]), dia: dia(x[campoDia]) }]
      : [],
  )
}

function contas(d: DadosDoPlano, mes: string, noMes: (dia: number) => number) {
  const tarefas: Tarefa[] = []
  const faltas: Falta[] = []
  const fixas = lista(d.contasFixas, 'valor', 'dia')
  const doAno = lerContasDoAno(d.contasAno)
  for (const c of fixas) {
    if (c.dia === null) {
      faltas.push({ id: `conta:${c.id}`, texto: 'o dia em que vence a conta', nome: c.nome, lugar: 'contador' })
      continue
    }
    const vence = noMes(c.dia)
    tarefas.push({
      id: `conta:${c.id}`,
      dia: vence,
      limite: vence,
      quem: 'contador',
      acao: 'Pagar a conta',
      nome: c.nome,
      valor: c.valor,
    })
  }
  const ano = Number(mes.slice(0, 4))
  for (const c of doAno)
    for (const a of [ano - 1, ano]) {
      const primeira = vencimentoNoAno(c, a).slice(0, 7)
      const parcela = Array.from({ length: c.parcelas }, (_, i) => mesMais(primeira, i)).indexOf(mes)
      if (parcela < 0 || c.pagas.includes(String(a))) continue
      const vence = noMes(c.dia)
      tarefas.push({
        id: `ano:${c.id}:${a}`,
        dia: vence,
        limite: vence,
        quem: 'contador',
        acao: c.parcelas > 1 ? `Pagar a parcela ${parcela + 1} de ${c.parcelas} da conta` : 'Pagar a conta',
        nome: c.nome,
        valor: Math.round((c.valor / c.parcelas) * 100) / 100,
      })
    }
  if (!fixas.length && !doAno.length)
    faltas.push({ id: 'contas', texto: 'as contas da casa e o dia de cada uma', nome: '', lugar: 'contador' })
  return { tarefas, faltas }
}

function folha(cru: unknown, mes: string, noMes: (dia: number) => number): Tarefa[] {
  const f = (cru && typeof cru === 'object' ? cru : {}) as { pessoas?: unknown; daePaga?: Record<string, boolean> }
  const pessoas = lista(f.pessoas, 'salario', 'diaPagamento')
  const tarefas = pessoas.map((p): Tarefa => {
    const quando = noMes(p.dia ?? DIA_DO_SALARIO)
    return {
      id: `salario:${p.id}`,
      dia: quando,
      limite: quando,
      quem: 'folha',
      acao: 'Pagar o salário de',
      nome: p.nome,
      valor: p.valor,
    }
  })
  if (pessoas.length && !f.daePaga?.[mes])
    tarefas.push({
      id: 'guia',
      dia: DIA_DA_GUIA,
      limite: DIA_DA_GUIA,
      quem: 'folha',
      acao: 'Pagar a guia do governo da folha da casa',
      nome: '',
      valor: null,
    })
  return tarefas
}

function faturas(d: DadosDoPlano, mes: string): Tarefa[] {
  return d.faturas.flatMap((f): Tarefa[] => {
    if (f.vencimento.slice(0, 7) !== mes) return []
    const banco = d.faturasBanco.find(b => b.cartao_id === f.cartao_id && b.mes === f.mes)
    const valor = banco?.valor_banco ?? f.total
    if (banco?.paga_em || !(valor > 0)) return []
    const vence = Number(f.vencimento.slice(8, 10))
    return [
      {
        id: `fatura:${f.cartao_id}`,
        dia: vence,
        limite: vence,
        quem: 'cartao',
        acao: 'Pagar a fatura do cartão',
        nome: f.cartao,
        valor,
        ...(banco?.valor_banco == null && !f.fechada ? { aberta: true } : {}),
      },
    ]
  })
}

function entradas(d: DadosDoPlano, mes: string, noMes: (dia: number) => number) {
  const tarefas: Tarefa[] = []
  const faltas: Falta[] = []
  const esperados = d.recebimentos.filter(r => r.certo && !r.recebido_em && (r.mes_novo ?? r.mes_previsto) === mes)
  for (const r of esperados)
    // o recebimento só tem mês: a conferência fica para o último dia dele
    tarefas.push({
      id: `recebimento:${r.id}`,
      dia: noMes(31),
      limite: null,
      quem: 'tesoureiro',
      acao: 'Ver se entrou',
      nome: r.descricao,
      valor: r.valor,
    })
  for (const r of lista(d.rendas, 'valor', 'dia')) {
    // extra não tem data certa; e a renda que já está em Recebimentos não aparece duas vezes
    if (r.tipo === 'extra' || esperados.some(e => e.descricao.trim() === r.nome.trim())) continue
    if (r.dia === null)
      faltas.push({ id: `renda:${r.id}`, texto: 'o dia em que entra', nome: r.nome, lugar: 'contador' })
    else
      tarefas.push({
        id: `renda:${r.id}`,
        dia: noMes(r.dia),
        limite: null,
        quem: 'tesoureiro',
        acao: 'Ver se entrou',
        nome: r.nome,
        valor: r.valor,
      })
  }
  for (const i of d.imoveis) {
    if (i.uso !== 'aluga' || !(i.aluguel > 0)) continue
    const c = d.caderno[i.id]
    if (!c || cadernoNovo(c)) {
      faltas.push({ id: `aluguel:${i.id}`, texto: 'o dia do aluguel de', nome: i.apelido, lugar: 'imoveis' })
      continue
    }
    if (semReceberNoMes(c, mes) || c.recebimentos.some(r => r.mes === mes)) continue
    tarefas.push({
      id: `aluguel:${i.id}`,
      dia: Number(vencimento(mes, c.dia_vencimento).slice(8, 10)),
      limite: null,
      quem: 'imoveis',
      acao: 'Ver se entrou o aluguel de',
      nome: i.apelido,
      valor: i.aluguel,
    })
  }
  return { tarefas, faltas }
}

export const diasDoMesAno = (mes: string) => new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate()

/** O que o app sabe que precisa ser feito no mês, na ordem dos dias. */
export function montarPlano(d: DadosDoPlano, mes: string): { tarefas: Tarefa[]; faltas: Falta[] } {
  const ultimo = diasDoMesAno(mes)
  const noMes = (n: number) => Math.min(n, ultimo)
  const c = contas(d, mes, noMes)
  const e = entradas(d, mes, noMes)
  const tarefas = [...c.tarefas, ...folha(d.folha, mes, noMes), ...faturas(d, mes), ...e.tarefas]
  const faltas = [...c.faltas, ...e.faltas]
  if (!d.faturas.length)
    faltas.push({ id: 'cartoes', texto: 'os cartões e o dia de cada fatura', nome: '', lugar: 'cartoes' })
  if (!d.recebimentos.length && !lista(d.rendas, 'valor', 'dia').length)
    faltas.push({ id: 'recebimentos', texto: 'o que a família espera receber', nome: '', lugar: 'recebimentos' })
  return { tarefas: naOrdem(tarefas), faltas }
}
const naOrdem = <T extends Tarefa>(l: T[]) => [...l].sort((a, b) => a.dia - b.dia || a.id.localeCompare(b.id))

/** O que o casal decidiu sobre um mês. Só ids e dias: nenhum nome, nenhum valor. */
export interface PlanoGuardado {
  /** dia em que aprovaram e as tarefas que estavam no plano; null = falta aprovar */
  aprovado: { dia: string; tarefas: string[] } | null
  dias: Record<string, number>
  fora: Record<string, boolean>
}
/** { 'AAAA-MM': plano } */
export type Planos = Record<string, PlanoGuardado>
export const PLANO_VAZIO: PlanoGuardado = { aprovado: null, dias: {}, fora: {} }
const MAXIMO_DE_MESES = 13

const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
export function lerPlano(cru: unknown, mes: string): PlanoGuardado {
  const p = objeto(cru) ? cru[mes] : null
  if (!objeto(p)) return PLANO_VAZIO
  const a = objeto(p.aprovado) && typeof p.aprovado.dia === 'string' ? p.aprovado : null
  const dias = Object.entries(objeto(p.dias) ? p.dias : {}).filter(([, v]) => dia(v) !== null)
  const fora = Object.entries(objeto(p.fora) ? p.fora : {}).filter(([, v]) => v === true)
  return {
    aprovado: a && {
      dia: a.dia as string,
      tarefas: Array.isArray(a.tarefas) ? a.tarefas.filter((t): t is string => typeof t === 'string') : [],
    },
    dias: Object.fromEntries(dias) as Record<string, number>,
    fora: Object.fromEntries(fora) as Record<string, boolean>,
  }
}
/** O casal já aprovou ou mexeu no plano deste mês. */
export const temPlano = (cru: unknown, mes: string) => objeto(cru) && objeto(cru[mes])
export function comPlano(cru: unknown, mes: string, plano: PlanoGuardado): Planos {
  const todos = { ...(objeto(cru) ? cru : {}), [mes]: plano } as Planos
  return Object.fromEntries(
    Object.keys(todos)
      .sort()
      .slice(-MAXIMO_DE_MESES)
      .map(m => [m, todos[m]]),
  )
}

export interface TarefaNoPlano extends Tarefa {
  fora: boolean
  passaDoLimite: boolean
  /** apareceu depois que o plano foi aprovado */ nova: boolean
}
export function aplicarMudancas(tarefas: Tarefa[], plano: PlanoGuardado, mes: string): TarefaNoPlano[] {
  return naOrdem(
    tarefas.map(t => {
      const quando = Math.min(plano.dias[t.id] ?? t.dia, diasDoMesAno(mes))
      const fora = !!plano.fora[t.id]
      return {
        ...t,
        dia: quando,
        fora,
        passaDoLimite: !fora && t.limite !== null && quando > t.limite,
        nova: !fora && !!plano.aprovado && !plano.aprovado.tarefas.includes(t.id),
      }
    }),
  )
}

/** Qualquer mudança desfaz a aprovação: o que vale é o que o casal viu inteiro. */
export const mudarDia = (p: PlanoGuardado, t: string, novo: number): PlanoGuardado => ({
  ...p,
  aprovado: null,
  dias: { ...p.dias, [t]: novo },
})
export function tirarOuVoltar(p: PlanoGuardado, t: string): PlanoGuardado {
  const { [t]: estava, ...fora } = p.fora
  return { ...p, aprovado: null, fora: estava ? fora : { ...fora, [t]: true } }
}
export const aprovar = (p: PlanoGuardado, tarefas: TarefaNoPlano[], hoje: string): PlanoGuardado => ({
  ...p,
  aprovado: { dia: hoje, tarefas: tarefas.filter(t => !t.fora).map(t => t.id) },
})
/** O último dia para aprovar o plano deste mês. */
export const prazo = (mes: string) => `${mesMais(mes, -1)}-${DIA_DE_APROVAR}`
