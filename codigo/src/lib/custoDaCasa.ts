// Quanto a casa custa no mês (aprovado pelo dono em 23/12/2026). Só a conta: nada é gravado aqui.
// Tudo em reais e só com o que o app já guarda. O que não foi informado vira "falta", nunca zero.
import { lerContasDoAno } from './contasDoAno'
import { centavos, diasEntre, diasNoMes, fimDoMes, mesAnterior, reservaFolha, somaDias } from './formato'

export type Frequencia = 'semana' | 'quinzena' | 'quatro'
const PASSO: Record<Frequencia, number> = { semana: 7, quinzena: 14, quatro: 28 }
const VEZES_NO_ANO: Record<Frequencia, number> = { semana: 52, quinzena: 26, quatro: 13 }
/** { id do serviço: frequência em teste }. Sem resposta, vale o combinado de hoje: toda semana. */
export type Teste = Record<string, Frequencia>

/** O que o casal respondeu nesta parte. Fica na config 'casa_custo'. */
export interface OpcoesDaCasa {
  /** a casa usa botijão de gás? */
  usaGas: boolean
  /** conta (id): é da casa onde a família mora? A do ano só entra com "sim"; a de todo mês entra até o casal dizer "não". */
  doAno: Record<string, boolean>
}
export interface FontesDaCasa {
  hoje: string
  /** config 'casa_prestadores' */
  servicos: unknown
  /** limites da Casa com teto por semana */
  feiras: { id: string; nome: string; teto: number | null }[]
  /** config 'contas_fixas' */
  contasFixas: unknown
  /** config 'contas_ano' */
  contasAno: unknown
  /** config 'casa_folha' */
  folha: unknown
  opcoes: OpcoesDaCasa
}
export interface Servico {
  id: string
  nome: string
  /** 0 = domingo */
  dia: number
  valor: number
}
export interface Gasto {
  id: string
  nome: string
  tipo: 'feira' | 'servico' | 'conta'
  data: string
  valor: number
}
export interface Semana {
  de: string
  ate: string
  gastos: Gasto[]
  total: number
}
/** Entra no mês, mas não tem dia: conta sem vencimento ou a parte mensal de uma conta do ano. */
export interface SemSemana {
  id: string
  nome: string
  valor: number
  motivo: 'sem dia' | 'por ano'
}
export interface MesDaCasa {
  mes: string
  semanas: Semana[]
  semSemana: SemSemana[]
  /** sem a folha; null = nada informado ainda */
  total: number | null
  /** as mais pesadas: uma só, ou todas as que empatam */
  apertam: Semana[]
}
export type Onde = 'servicos' | 'folha' | 'orcamento' | 'contador' | 'planejamento'
export interface Falta {
  id: string
  nome: string
  oque: string
  onde: Onde
}

type Cru = Record<string, unknown>
const lista = (v: unknown): Cru[] => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [])
const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const positivo = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? centavos(v) : 0)
const inteiro = (v: unknown, de: number, ate: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= de && v <= ate ? v : null
export const somar = (l: number[]) => centavos(l.reduce((s, x) => s + x, 0))
const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export function lerOpcoes(cru: unknown): OpcoesDaCasa {
  const c = (cru && typeof cru === 'object' ? cru : {}) as Cru
  const doAno = (c.doAno && typeof c.doAno === 'object' ? c.doAno : {}) as Cru
  return {
    usaGas: c.usaGas === true,
    doAno: Object.fromEntries(Object.entries(doAno).filter((x): x is [string, boolean] => typeof x[1] === 'boolean')),
  }
}

/** As contas de todo mês que são da casa, pelo nome que o casal deu no Contador. */
const FIXAS = [
  { nome: 'Condomínio', acha: /\bcondominio\b/ },
  { nome: 'Luz', acha: /\bluz\b|\benergia\b/ },
  { nome: 'Água', acha: /\bagua\b/ },
  { nome: 'Internet', acha: /\binternet\b|\bwi-? ?fi\b/ },
]
const DO_ANO = [
  { nome: 'IPTU', acha: /\biptu\b/ },
  { nome: 'Seguro da casa', acha: /\bseguro\b/ },
]

const servicosDe = (f: FontesDaCasa): Servico[] =>
  lista(f.servicos).flatMap((s): Servico[] => {
    const dia = inteiro(s.dia, 0, 6)
    const id = texto(s.id)
    return id && dia !== null ? [{ id, dia, valor: positivo(s.valor), nome: texto(s.servico) || 'Serviço' }] : []
  })
/** Só o que tem preço entra na conta e no teste de frequência. */
export const servicosComPreco = (f: FontesDaCasa) => servicosDe(f).filter(s => s.valor > 0)

/** Achadas pelo nome. "Luz da praia" também aparece aqui: quem diz que não é da casa é o casal. */
export const contasFixasParaPerguntar = (f: FontesDaCasa) =>
  lista(f.contasFixas).flatMap(c => {
    const nome = texto(c.nome)
    const daCasa = FIXAS.some(x => x.acha.test(semAcento(nome)))
    return daCasa ? [{ id: texto(c.id) || nome, nome, valor: positivo(c.valor), dia: inteiro(c.dia, 1, 31) }] : []
  })
const fixasDe = (f: FontesDaCasa) => contasFixasParaPerguntar(f).filter(c => f.opcoes.doAno[c.id] !== false)
/** IPTU e seguros das contas do ano. Pode ser de outro imóvel ou do carro: quem diz é o casal. */
export const contasDoAnoParaPerguntar = (f: FontesDaCasa) =>
  lerContasDoAno(f.contasAno).filter(c => DO_ANO.some(x => x.acha.test(semAcento(c.nome))))
const doAnoDaCasa = (f: FontesDaCasa) => contasDoAnoParaPerguntar(f).filter(c => f.opcoes.doAno[c.id])

const noMes = (mes: string, dia: number) => `${mes}-${String(dia).padStart(2, '0')}`
const diasDoMes = (mes: string) => Array.from({ length: diasNoMes(`${mes}-01`) }, (_, i) => noMes(mes, i + 1))
const numeroDaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay()

/** Os dias de visita no mês. O que já passou segue o combinado; o teste só muda as visitas depois da última. */
export function visitasNoMes(s: Servico, mes: string, hoje: string, frequencia: Frequencia = 'semana'): string[] {
  const ultima = somaDias(hoje, -((numeroDaSemana(hoje) - s.dia + 7) % 7))
  const passo = PASSO[frequencia]
  return diasDoMes(mes).filter(d => {
    if (numeroDaSemana(d) !== s.dia) return false
    if (d <= ultima) return true
    return diasEntre(ultima, d) % passo === 0
  })
}

/** Semanas de segunda a domingo, cortadas no começo e no fim do mês. */
function semanasDo(mes: string): { de: string; ate: string }[] {
  const out: { de: string; ate: string }[] = []
  for (const d of diasDoMes(mes)) {
    if (!out.length || numeroDaSemana(d) === 1) out.push({ de: d, ate: d })
    out[out.length - 1].ate = d
  }
  return out
}

function gastosDo(f: FontesDaCasa, mes: string, teste: Teste): Gasto[] {
  const segundas = diasDoMes(mes).filter(d => numeroDaSemana(d) === 1)
  const ultimo = diasNoMes(`${mes}-01`)
  return [
    // o teto da semana conta na segunda-feira, como no Orçamento
    ...f.feiras.flatMap(x =>
      x.teto ? segundas.map((data): Gasto => ({ id: x.id, nome: x.nome, tipo: 'feira', data, valor: x.teto! })) : [],
    ),
    ...servicosComPreco(f).flatMap(s =>
      visitasNoMes(s, mes, f.hoje, teste[s.id]).map((data): Gasto => ({
        id: s.id,
        nome: s.nome,
        tipo: 'servico',
        data,
        valor: s.valor,
      })),
    ),
    ...fixasDe(f).flatMap((c): Gasto[] =>
      c.valor && c.dia
        ? [{ id: c.id, nome: c.nome, tipo: 'conta', data: noMes(mes, Math.min(c.dia, ultimo)), valor: c.valor }]
        : [],
    ),
  ].sort((a, b) => a.data.localeCompare(b.data))
}

const maisPesadas = (semanas: Semana[]) => {
  const maior = Math.max(...semanas.map(s => s.total))
  return maior > 0 ? semanas.filter(s => s.total === maior) : []
}

export function mesDaCasa(f: FontesDaCasa, mes: string, teste: Teste = {}): MesDaCasa {
  const gastos = gastosDo(f, mes, teste)
  const semanas = semanasDo(mes).map((s): Semana => {
    const dela = gastos.filter(g => g.data >= s.de && g.data <= s.ate)
    return { ...s, gastos: dela, total: somar(dela.map(g => g.valor)) }
  })
  const semSemana: SemSemana[] = [
    ...fixasDe(f)
      .filter(c => c.valor && !c.dia)
      .map(c => ({ id: c.id, nome: c.nome, valor: c.valor, motivo: 'sem dia' as const })),
    ...doAnoDaCasa(f).map(c => ({
      id: c.id,
      nome: c.nome,
      valor: centavos(c.valor / 12),
      motivo: 'por ano' as const,
    })),
  ]
  const valores = [...semanas.map(s => s.total), ...semSemana.map(s => s.valor)]
  return {
    mes,
    semanas,
    semSemana,
    total: gastos.length || semSemana.length ? somar(valores) : null,
    apertam: maisPesadas(semanas),
  }
}

export interface FolhaDoMes {
  salarios: number
  /** a parte do mês para o 13º e o terço de férias */
  reserva: number
  total: number
}
/** A folha por mês. null = nenhum salário informado. */
export function folhaDaCasa(f: FontesDaCasa): FolhaDoMes | null {
  const salarios = pessoasDaFolha(f).filter(v => v > 0)
  if (!salarios.length) return null
  // o salário do mês de férias já está nos 12 salários do ano: a mais, só o terço (a aba Folha guarda o mês inteiro)
  const reserva = somar(salarios.map(v => centavos(reservaFolha(v).decimo + v / 36)))
  return { salarios: somar(salarios), reserva, total: somar([...salarios, reserva]) }
}
const pessoasDaFolha = (f: FontesDaCasa) =>
  lista((f.folha as { pessoas?: unknown } | null)?.pessoas).map(p => positivo(p.salario))

/** A média de um mês, sem a folha: 52 semanas divididas por 12, e não as visitas que caíram num mês só. */
export function mediaPorMes(f: FontesDaCasa, teste: Teste = {}): number {
  return centavos(
    somar([
      ...fixasDe(f).map(c => c.valor * 12),
      ...doAnoDaCasa(f).map(c => c.valor),
      ...f.feiras.map(x => (x.teto ?? 0) * 52),
      ...servicosComPreco(f).map(s => s.valor * VEZES_NO_ANO[teste[s.id] ?? 'semana']),
    ]) / 12,
  )
}
/** Quanto sai a menos por mês, em média, com as frequências em teste. */
export const cortePorMes = (f: FontesDaCasa, teste: Teste) =>
  centavos(
    servicosComPreco(f).reduce(
      (s, x) => s + x.valor * (VEZES_NO_ANO.semana - VEZES_NO_ANO[teste[x.id] ?? 'semana']),
      0,
    ) / 12,
  )

export interface MudouDeMes {
  id: string
  nome: string
  tipo: Gasto['tipo']
  antes: number
  agora: number
  vezesAntes: number
  vezesAgora: number
}
/** Contra o mês anterior, com o combinado de hoje. Os preços são os mesmos: o app guarda só o valor atual. */
export function mudouDeMes(f: FontesDaCasa, mes: string, teste: Teste = {}): MudouDeMes[] {
  const agora = gastosDo(f, mes, teste)
  const antes = gastosDo(f, mesAnterior(mes), {})
  const chave = (g: Gasto) => `${g.tipo}:${g.id}`
  const primeiros = new Map([...antes, ...agora].map(g => [chave(g), g]))
  return [...primeiros].map(([k, g]) => {
    const [a, b] = [antes, agora].map(l => l.filter(x => chave(x) === k))
    return {
      id: g.id,
      nome: g.nome,
      tipo: g.tipo,
      antes: somar(a.map(x => x.valor)),
      agora: somar(b.map(x => x.valor)),
      vezesAntes: a.length,
      vezesAgora: b.length,
    }
  })
}

/** A conta que, vencendo em outra semana, mais alivia a semana pesada. null = trocar o dia não ajuda. */
export function aliviarSemana(m: MesDaCasa): { conta: Gasto; para: Semana; de: number; ate: number } | null {
  if (m.apertam.length !== 1) return null
  const [pesada] = m.apertam
  let melhor: ReturnType<typeof aliviarSemana> = null
  for (const conta of pesada.gastos.filter(g => g.tipo === 'conta'))
    for (const para of m.semanas.filter(s => s !== pesada)) {
      const totais = m.semanas.map(s =>
        s === pesada ? s.total - conta.valor : s === para ? s.total + conta.valor : s.total,
      )
      const ate = centavos(Math.max(...totais))
      if (ate < (melhor?.ate ?? pesada.total)) melhor = { conta, para, de: pesada.total, ate }
    }
  return melhor
}

/** O que falta informar, e onde. */
export function faltaInformar(f: FontesDaCasa): Falta[] {
  const fixas = fixasDe(f)
  const doAno = contasDoAnoParaPerguntar(f).filter(c => f.opcoes.doAno[c.id] !== false)
  const semTeto = f.feiras.filter(x => !x.teto)
  const pessoas = pessoasDaFolha(f)
  const semSalario = pessoas.filter(v => !v).length
  const tem = (x: { acha: RegExp }, l: { nome: string }[]) => l.some(c => x.acha.test(semAcento(c.nome)))
  return [
    ...FIXAS.filter(
      x =>
        !tem(
          x,
          fixas.filter(c => c.valor),
        ),
    ).map((x): Falta => ({ id: x.nome, nome: x.nome, oque: 'o valor por mês e o dia', onde: 'contador' })),
    ...(semTeto.length < f.feiras.length
      ? semTeto.map((x): Falta => ({ id: x.id, nome: x.nome, oque: 'o teto da semana', onde: 'orcamento' }))
      : [{ id: 'feira', nome: 'Feira', oque: 'o teto da semana', onde: 'orcamento' as const }]),
    ...(servicosDe(f).length
      ? servicosDe(f)
          .filter(s => !s.valor)
          .map((s): Falta => ({ id: s.id, nome: s.nome, oque: 'o valor por visita', onde: 'servicos' }))
      : [{ id: 'servicos', nome: 'Serviços', oque: 'quem vem e o valor por visita', onde: 'servicos' as const }]),
    ...DO_ANO.filter(x => !tem(x, doAno)).map((x): Falta => ({
      id: x.nome,
      nome: x.nome,
      oque: 'o valor do ano',
      onde: 'planejamento',
    })),
    ...(pessoas.length && !semSalario
      ? []
      : [
          {
            id: 'folha',
            nome: 'Folha',
            oque: !pessoas.length
              ? 'quem trabalha para a casa e o salário'
              : semSalario === 1
                ? 'o salário de 1 pessoa'
                : `o salário de ${semSalario} pessoas`,
            onde: 'folha' as const,
          },
        ]),
  ]
}

export const mesSeguinte = (mes: string) => somaDias(fimDoMes(`${mes}-01`), 1).slice(0, 7)
