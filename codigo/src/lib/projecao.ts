// A Projeção do Caixa da Família: o que foi planejado para cada mês e o que de fato entrou e saiu.
// Os números vêm prontos do Caixa (função central_projecao, só leitura). Aqui fica só a conta de comparar:
// quanto passou ou ficou abaixo do plano, se o mês está melhor, igual ou pior, e quais meses mostrar.
import { centavos, FUSO } from './formato'
import { lerDecisoesCruas, type Decisao } from './projecaoDecisoes'

export type Sinal = 'melhor' | 'igual' | 'pior' | 'sem-dados'
export type TipoMovimento = 'entrada' | 'saida'

export interface ItemForaDoPrevisto {
  tipo: TipoMovimento
  descricao: string
  valor: number
  data: string
}
export interface ItemDiferente {
  tipo: TipoMovimento
  descricao: string
  previsto: number
  realizado: number
}
export interface MesProjecao {
  /** 0 = out/2026, 1 = nov/2026... */
  ordem: number
  rotulo: string
  ano: number
  mes: number
  previstoEntra: number
  previstoSai: number
  realizadoEntra: number
  realizadoSai: number
  abertoEntra: number
  abertoSai: number
  linhasAbertas: number
  lancamentos: number
  previstoFica: number
  foraDoPrevisto: ItemForaDoPrevisto[]
  diferentes: ItemDiferente[]
  fechadoEm: string | null
  /** números do plano que não vieram, ou vieram inválidos (acima aparecem como zero) */
  faltando?: ('fica' | 'sai')[]
}
export interface PontoDaBase {
  ordem: number
  /** quanto a família teria guardado no fim deste mês, pelo plano do início */
  fica: number
}
export interface Entrega {
  ordem: number
  valor: number
  origem: string
}
export interface Justificativa {
  texto: string
  /** efeito em dez/2028; negativo = perda */
  efeito: number
  origem: string
}
export interface Projecao {
  geradoEm: string | null
  meses: MesProjecao[]
  /** rendimento por mês usado pelo plano (0,01 = 1%); saldo negativo não rende */
  taxaMes: number
  linhaDeBase: PontoDaBase[]
  entregas: Entrega[]
  justificativas: Justificativa[]
  /** decisões em aberto, com os dados dos cenários (função central_decisoes do Caixa) */
  decisoes: Decisao[]
}

/** A resposta do Caixa não tem o formato combinado (mudou do lado de lá, ou veio vazia). */
export class ErroFormatoProjecao extends Error {
  constructor() {
    super('O Caixa mandou a projeção num formato que a Central não conhece.')
    this.name = 'ErroFormatoProjecao'
  }
}

type Cru = Record<string, unknown>
const objeto = (v: unknown): v is Cru => !!v && typeof v === 'object' && !Array.isArray(v)
/** O banco às vezes manda número como texto ("1234.50"). Vazio ou inválido conta como zero. */
const numero = (v: unknown): number => {
  const n = typeof v === 'string' ? Number(v.trim()) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? centavos(n) : 0
}
const inteiro = (v: unknown) => Math.trunc(numero(v))
const texto = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const tipo = (v: unknown): TipoMovimento => (v === 'entrada' ? 'entrada' : 'saida')
const listaDe = <T>(v: unknown, ler: (x: Cru) => T): T[] => (Array.isArray(v) ? v.filter(objeto).map(ler) : [])

const semNumero = (v: unknown) =>
  typeof v === 'string' ? !v.trim() || !Number.isFinite(Number(v)) : typeof v !== 'number' || !Number.isFinite(v)

function lerMes(m: Cru): MesProjecao {
  const faltando = [
    ...(semNumero(m.previsto_fica) ? (['fica'] as const) : []),
    ...(semNumero(m.previsto_sai) ? (['sai'] as const) : []),
  ]
  return {
    ...(faltando.length ? { faltando } : {}),
    ordem: inteiro(m.ordem),
    rotulo: texto(m.rotulo),
    ano: inteiro(m.ano),
    mes: inteiro(m.mes),
    previstoEntra: numero(m.previsto_entra),
    previstoSai: numero(m.previsto_sai),
    realizadoEntra: numero(m.realizado_entra),
    realizadoSai: numero(m.realizado_sai),
    abertoEntra: numero(m.aberto_entra),
    abertoSai: numero(m.aberto_sai),
    linhasAbertas: inteiro(m.linhas_abertas),
    lancamentos: inteiro(m.lancamentos),
    previstoFica: numero(m.previsto_fica),
    foraDoPrevisto: listaDe(m.fora_do_previsto, x => ({
      tipo: tipo(x.tipo),
      descricao: texto(x.descricao),
      valor: numero(x.valor),
      data: texto(x.data),
    })),
    diferentes: listaDe(m.diferentes, x => ({
      tipo: tipo(x.tipo),
      descricao: texto(x.descricao),
      previsto: numero(x.previsto),
      realizado: numero(x.realizado),
    })),
    fechadoEm: typeof m.fechado_em === 'string' && m.fechado_em ? m.fechado_em : null,
  }
}

/** Confere e arruma a resposta do Caixa. Aceita o objeto ou o texto JSON. Formato errado vira ErroFormatoProjecao. */
export function lerProjecaoCrua(cru: unknown): Projecao {
  let v = cru
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v)
    } catch {
      throw new ErroFormatoProjecao()
    }
  }
  if (!objeto(v) || !Array.isArray(v.meses)) throw new ErroFormatoProjecao()
  const meses = v.meses
    .filter(objeto)
    .map(lerMes)
    .sort((a, b) => a.ordem - b.ordem)
  const taxa = typeof v.taxa_mes === 'string' ? Number(v.taxa_mes) : v.taxa_mes
  return {
    geradoEm: typeof v.gerado_em === 'string' && v.gerado_em ? v.gerado_em : null,
    meses,
    // a taxa não é dinheiro: não arredonda no centavo (0,0085 continua 0,0085)
    taxaMes: typeof taxa === 'number' && Number.isFinite(taxa) ? taxa : 0,
    linhaDeBase: listaDe(v.linha_de_base, x => ({ ordem: inteiro(x.ordem), fica: numero(x.fica) })).sort(
      (a, b) => a.ordem - b.ordem,
    ),
    entregas: listaDe(v.entregas, x => ({ ordem: inteiro(x.ordem), valor: numero(x.valor), origem: texto(x.origem) })),
    justificativas: listaDe(v.justificativas, x => ({
      texto: texto(x.texto),
      efeito: numero(x.efeito),
      origem: texto(x.origem),
    })),
    decisoes: lerDecisoesCruas(v.decisoes),
  }
}

/** Quanto o realizado ficou acima (positivo) ou abaixo (negativo) do previsto. Sem previsto não há como comparar. */
export function variacao(previsto: number, realizado: number): number | null {
  if (!previsto) return null
  return (realizado - previsto) / Math.abs(previsto)
}

const inteiroBr = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
/** "8% acima", "12% abaixo", "igual ao previsto". Sem previsto: "sem previsto". */
export function textoPercentual(p: number | null): string {
  if (p === null) return 'sem previsto'
  const n = Math.round(Math.abs(p) * 100)
  if (n === 0) return 'igual ao previsto'
  return `${inteiroBr.format(n)}% ${p > 0 ? 'acima' : 'abaixo'}`
}

/** Diferença até aqui conta como "igual": 2% da sobra planejada ou R$ 500, o que for maior. */
export const TOLERANCIA_REAIS = 500
export const TOLERANCIA_PERCENTUAL = 0.02

export interface Comparacao {
  sobraPrevista: number
  /** só o que já foi lançado: num mês que ainda corre, é parcial e não serve de régua */
  sobraRealizada: number
  /** o que já foi lançado + o que ainda está em aberto no plano: como o mês fecha se o resto vier como previsto */
  esperadoEntra: number
  esperadoSai: number
  sobraEsperada: number
  /** esperado menos previsto, em reais (positivo = sobra mais que o plano). Atraso não conta: só o que saiu do plano. */
  diferencaSobra: number
  entradas: number | null
  saidas: number | null
  sinal: Sinal
}

type Numeros = Pick<
  MesProjecao,
  'previstoEntra' | 'previstoSai' | 'realizadoEntra' | 'realizadoSai' | 'abertoEntra' | 'abertoSai' | 'lancamentos'
>

/**
 * Compara o mês (ou o total) com o plano. A régua é "lançado + em aberto" contra o previsto: o que só está
 * atrasado (ainda em aberto) não conta como desvio; conta o que entrou ou saiu fora do previsto e a linha
 * que fechou com valor diferente. Assim um mês que acabou de começar não aparece como "pior".
 */
export function comparar(m: Numeros): Comparacao {
  const sobraPrevista = centavos(m.previstoEntra - m.previstoSai)
  const sobraRealizada = centavos(m.realizadoEntra - m.realizadoSai)
  const esperadoEntra = centavos(m.realizadoEntra + m.abertoEntra)
  const esperadoSai = centavos(m.realizadoSai + m.abertoSai)
  const sobraEsperada = centavos(esperadoEntra - esperadoSai)
  const diferencaSobra = centavos(sobraEsperada - sobraPrevista)
  const tolerancia = Math.max(TOLERANCIA_REAIS, Math.abs(sobraPrevista) * TOLERANCIA_PERCENTUAL)
  const sinal: Sinal =
    m.lancamentos <= 0
      ? 'sem-dados'
      : Math.abs(diferencaSobra) <= tolerancia
        ? 'igual'
        : diferencaSobra > 0
          ? 'melhor'
          : 'pior'
  return {
    sobraPrevista,
    sobraRealizada,
    esperadoEntra,
    esperadoSai,
    sobraEsperada,
    diferencaSobra,
    entradas: variacao(m.previstoEntra, esperadoEntra),
    saidas: variacao(m.previstoSai, esperadoSai),
    sinal,
  }
}

export const TEXTO_DO_SINAL: Record<Sinal, string> = {
  melhor: 'Melhor que a projeção',
  igual: 'Igual à projeção',
  pior: 'Pior que a projeção',
  'sem-dados': 'Ainda sem lançamentos',
}

/** O mês mais recente que já tem lançamento: é ele que dá o sinal do topo. */
export function mesDoSinal(meses: MesProjecao[]): MesProjecao | null {
  return meses.filter(m => m.lancamentos > 0).sort((a, b) => b.ordem - a.ordem)[0] ?? null
}

/**
 * Meses à vista: do primeiro (ordem 0) até o último com lançamento, mais o seguinte (o mês que está correndo),
 * do mais novo para o mais velho. O resto do plano fica em `depois`, em ordem de calendário, para o "mostrar todos".
 */
export function mesesVisiveis(meses: MesProjecao[]): { agora: MesProjecao[]; depois: MesProjecao[] } {
  const ultimo = mesDoSinal(meses)
  const limite = ultimo ? ultimo.ordem + 1 : 0
  const emOrdem = [...meses].sort((a, b) => a.ordem - b.ordem)
  return {
    agora: emOrdem.filter(m => m.ordem <= limite).reverse(),
    depois: emOrdem.filter(m => m.ordem > limite),
  }
}

export interface Totais extends Numeros {
  desde: string
  meses: number
  comparacao: Comparacao
}

/** Soma dos meses que já têm lançamento, desde o primeiro mês do plano. Sem nenhum, devolve null. */
export function totaisDesdeOInicio(meses: MesProjecao[]): Totais | null {
  const comDados = meses.filter(m => m.lancamentos > 0)
  if (!comDados.length) return null
  const primeiro = [...meses].sort((a, b) => a.ordem - b.ordem)[0]
  const soma = (f: (m: MesProjecao) => number) => centavos(comDados.reduce((t, m) => t + f(m), 0))
  const numeros: Numeros = {
    previstoEntra: soma(m => m.previstoEntra),
    previstoSai: soma(m => m.previstoSai),
    realizadoEntra: soma(m => m.realizadoEntra),
    realizadoSai: soma(m => m.realizadoSai),
    abertoEntra: soma(m => m.abertoEntra),
    abertoSai: soma(m => m.abertoSai),
    lancamentos: comDados.reduce((t, m) => t + m.lancamentos, 0),
  }
  return { ...numeros, desde: primeiro.rotulo, meses: comDados.length, comparacao: comparar(numeros) }
}

const DATA_HORA = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
/** "09/12/2026 às 08:00", no horário do Recife. Data que não se lê vira "data indisponível". */
export function quandoFoi(iso: string | null): string {
  const d = iso ? new Date(iso) : null
  if (!d || Number.isNaN(d.getTime())) return 'data indisponível'
  const p = Object.fromEntries(DATA_HORA.formatToParts(d).map(x => [x.type, x.value]))
  return `${p.day}/${p.month}/${p.year} às ${p.hour}:${p.minute}`
}
