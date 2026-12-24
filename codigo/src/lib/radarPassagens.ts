// O radar de passagens dentro da aba Viagens (dono, 24/12/2026): as regras que dizem se um preço é oportunidade.
// Quem pesquisa preço é a rotina fora da Central; aqui só entra o resumo do dia, e a conta é feita em centavos.
// Só conta. Nada é gravado, enviado nem comprado. O teto da viagem mora em lib/viagemDaFamilia.ts.
import type { Centavos, Mes } from './futuro'

/** Internacional: a meta é 20% abaixo do preço típico (a mediana medida). */
export const DESCONTO_DA_META = 0.2
/** "Quase lá": até 15% acima da meta. */
export const FOLGA_DO_QUASE_LA = 0.15
/** Mais dias que isto sem dado novo: o radar está parado e nada aparece como achado. */
export const DIAS_ATE_PARAR = 3
const MAXIMO_DE_PESSOAS = 12
const MAXIMO_POR_PESSOA: Centavos = 1_000_000_00

export type Escopo = 'pessoa' | 'grupo'
export type Rota = 'nacional' | 'internacional'
export type Situacao = 'achado' | 'falta conferir' | 'quase la' | 'preco bom' | 'acima'

const dinheiro = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
const inteiro = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0

/** O mesmo preço, por pessoa e no total do grupo. Sem saber quem viaja, não há conta. */
export function porPessoaETotal(
  preco: Centavos,
  escopo: Escopo,
  pessoas: number | null,
): { porPessoa: Centavos; total: Centavos } | null {
  if (!dinheiro(preco) || !inteiro(pessoas)) return null
  const porPessoa = escopo === 'grupo' ? Math.round(preco / pessoas) : Math.round(preco)
  return { porPessoa, total: escopo === 'grupo' ? Math.round(preco) : porPessoa * pessoas }
}

/** Nacional: o quarto mais barato das tarifas da ANAC em cada trecho, ida e volta. */
export const metaNacional = (p25PorTrecho: Centavos): Centavos => Math.round(p25PorTrecho * 2)
/** Internacional: 20% abaixo do preço típico. */
export const metaInternacional = (tipico: Centavos): Centavos => Math.round(tipico * (1 - DESCONTO_DA_META))

export interface PrecoDoRadar {
  porPessoa: Centavos
  meta: Centavos
  /** O preço típico da rota. Sem ele, o que passa da meta não pode ser chamado de bom. */
  tipico: Centavos | null
  /** A segunda fonte, cotada para o mesmo grupo. Sem ela, nunca é achado. */
  segundaFonte: Centavos | null
}

/**
 * Onde o preço está. Achado: abaixo da meta nas duas fontes. Abaixo da meta numa fonte só: falta conferir.
 * Até 15% acima da meta: quase lá. Entre isso e o típico: preço bom. Acima do típico nunca é bom.
 */
export function situacaoDoPreco(p: PrecoDoRadar): Situacao {
  if (p.porPessoa <= p.meta) return p.segundaFonte !== null && p.segundaFonte <= p.meta ? 'achado' : 'falta conferir'
  if (p.tipico !== null && p.porPessoa > p.tipico) return 'acima'
  if (p.porPessoa <= Math.round(p.meta * (1 + FOLGA_DO_QUASE_LA))) return 'quase la'
  return p.tipico !== null ? 'preco bom' : 'acima'
}

/** Quanto o preço está abaixo do típico, em pontos inteiros. Sem típico, ou acima dele, não há número. */
export function abaixoDoTipico(porPessoa: Centavos, tipico: Centavos | null): number | null {
  if (tipico === null || tipico <= 0 || porPessoa >= tipico) return null
  return Math.round(((tipico - porPessoa) / tipico) * 100)
}

export interface Vizinho {
  nome: string
  porPessoa: Centavos
  /** O trecho por terra até o destino, por pessoa (ônibus, carro dividido). */
  terraPorPessoa: Centavos
}
export interface ContraOVizinho {
  perde: boolean
  /** Quanto custa chegar pelo vizinho, por pessoa. */
  peloVizinho: Centavos
  /** Quanto o melhor caminho economiza, por pessoa. */
  diferenca: Centavos
}
/** O destino só vale se sair mais barato do que voar para o vizinho e completar por terra. Empate perde. */
export function contraOVizinho(porPessoa: Centavos, v: Vizinho): ContraOVizinho {
  const peloVizinho = v.porPessoa + v.terraPorPessoa
  return { perde: porPessoa >= peloVizinho, peloVizinho, diferenca: Math.abs(porPessoa - peloVizinho) }
}

export interface Caminho {
  nome: string
  /** Cada parte do caminho, por pessoa: voos, mala, noite de hotel na conexão. */
  partes: Centavos[]
}
export interface CaminhoComparado {
  nome: string
  porPessoa: Centavos
  /** Quanto custa a mais do que o melhor caminho. Zero no melhor. */
  aMais: Centavos
}
/**
 * Porta de entrada e saída por outra cidade: põe lado a lado o bilhete único, o voo até a porta com o trecho barato,
 * o multitrecho e a saída por outra capital. Devolve do mais barato para o mais caro. No empate, vale a ordem dada,
 * então ponha o bilhete único primeiro: com o mesmo preço, ele é o mais simples.
 */
export function compararCaminhos(caminhos: Caminho[]): CaminhoComparado[] {
  const somados = caminhos
    .filter(c => c.partes.length > 0 && c.partes.every(dinheiro))
    .map((c, i) => ({ nome: c.nome, porPessoa: c.partes.reduce((a, b) => a + b, 0), i }))
    .sort((a, b) => a.porPessoa - b.porPessoa || a.i - b.i)
  const melhor = somados[0]?.porPessoa ?? 0
  return somados.map(c => ({ nome: c.nome, porPessoa: c.porPessoa, aMais: c.porPessoa - melhor }))
}

const DIA = /^\d{4}-\d{2}-\d{2}$/
const emDias = (dia: string) => Date.UTC(+dia.slice(0, 4), +dia.slice(5, 7) - 1, +dia.slice(8, 10)) / 86_400_000
const diaValido = (v: unknown): v is string => typeof v === 'string' && DIA.test(v) && !Number.isNaN(emDias(v))

/** Há quantos dias o dado foi visto. Data do futuro conta como hoje. */
export const diasSemDado = (vistoEm: string, hoje: string): number => Math.max(0, emDias(hoje) - emDias(vistoEm))
export const radarParado = (vistoEm: string, hoje: string): boolean => diasSemDado(vistoEm, hoje) > DIAS_ATE_PARAR

export interface CustoDaViagem {
  /** Passagens do grupo inteiro. */
  passagens: Centavos
  /** Mala, hospedagem, terra, traslado e seguro, do grupo inteiro. Nulo: ninguém informou ainda. */
  custoDeLa: Centavos | null
}
export type Resposta =
  | { tipo: 'cabe agora'; custoCheio: Centavos }
  | { tipo: 'cabe em'; custoCheio: Centavos; mes: Mes }
  | { tipo: 'fora do teto'; custoCheio: Centavos; passa: Centavos }
  | { tipo: 'falta o custo de la' }

/**
 * A passagem barata contra o teto da viagem. Julga o custo cheio, nunca só a passagem: sem o custo de lá,
 * a resposta é "falta o custo de lá". `cabeEm` é o mês em que o custo cheio passaria a caber (lib/viagemDaFamilia).
 */
export function contraOTeto(c: CustoDaViagem, teto: Centavos, cabeEm: Mes | null): Resposta {
  if (c.custoDeLa === null) return { tipo: 'falta o custo de la' }
  const custoCheio = c.passagens + c.custoDeLa
  if (custoCheio <= teto) return { tipo: 'cabe agora', custoCheio }
  if (cabeEm) return { tipo: 'cabe em', custoCheio, mes: cabeEm }
  return { tipo: 'fora do teto', custoCheio, passa: custoCheio - teto }
}

export interface RadarDoDia {
  id: string
  destino: string
  rota: Rota
  /** 2 é o casal, 6 é a família, 7 é a família com babá. Nulo: falta dizer quem viaja. */
  pessoas: number | null
  ida: string | null
  volta: string | null
  porPessoa: Centavos
  meta: Centavos
  tipico: Centavos | null
  segundaFonte: Centavos | null
  /** De quantas cotações este é o menor preço. Nulo: o resumo não trouxe. */
  cotacoes: number | null
  vizinho: Vizinho | null
}
export interface ResumoDoRadar {
  /** O dia do resumo. O resumo entra uma vez por dia e só traz a data. */
  vistoEm: string
  radares: RadarDoDia[]
}

const texto = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() !== '' && v.trim().length <= max ? v.trim() : null
const preco = (v: unknown): Centavos | null => (inteiro(v) && v <= MAXIMO_POR_PESSOA ? v : null)

function lerVizinho(v: unknown): Vizinho | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const nome = texto(o.nome, 60)
  const porPessoa = preco(o.porPessoa)
  const terra = o.terraPorPessoa === 0 ? 0 : preco(o.terraPorPessoa)
  return nome && porPessoa !== null && terra !== null ? { nome, porPessoa, terraPorPessoa: terra } : null
}

function lerUmRadar(v: unknown): RadarDoDia | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const id = texto(o.id, 60)
  const destino = texto(o.destino, 60)
  const porPessoa = preco(o.porPessoa)
  const meta = preco(o.meta)
  if (!id || !destino || porPessoa === null || meta === null) return null
  if (o.rota !== 'nacional' && o.rota !== 'internacional') return null
  return {
    id,
    destino,
    rota: o.rota,
    pessoas: inteiro(o.pessoas) && o.pessoas <= MAXIMO_DE_PESSOAS ? o.pessoas : null,
    ida: diaValido(o.ida) ? o.ida : null,
    volta: diaValido(o.volta) ? o.volta : null,
    porPessoa,
    meta,
    tipico: preco(o.tipico),
    segundaFonte: preco(o.segundaFonte),
    cotacoes: inteiro(o.cotacoes) ? o.cotacoes : null,
    vizinho: lerVizinho(o.vizinho),
  }
}

/**
 * Lê o resumo do dia. Só passam os campos desta lista: link, endereço de aviso, observação e qualquer outra coisa
 * que venha no arquivo ficam de fora. Radar com dado quebrado é pulado; sem data válida, o resumo inteiro não vale.
 */
export function lerResumoDoRadar(v: unknown): ResumoDoRadar | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (!diaValido(o.vistoEm) || !Array.isArray(o.radares)) return null
  const vistos = new Set<string>()
  const radares = o.radares.map(lerUmRadar).filter((r): r is RadarDoDia => {
    if (!r || vistos.has(r.id)) return false
    vistos.add(r.id)
    return true
  })
  return { vistoEm: o.vistoEm, radares }
}

export interface LinhaDoRadar extends RadarDoDia {
  situacao: Situacao
  /** Total do grupo. Nulo: falta dizer quem viaja. */
  total: Centavos | null
  abaixoDoTipico: number | null
  contraVizinho: ContraOVizinho | null
  /** Só é oportunidade para mostrar no topo: achado, sem perder para o vizinho e com o radar andando. */
  oportunidade: boolean
}

/** As linhas prontas para a tela, das melhores para as piores. Radar parado não tem oportunidade nenhuma. */
export function linhasDoRadar(resumo: ResumoDoRadar, hoje: string): LinhaDoRadar[] {
  const parado = radarParado(resumo.vistoEm, hoje)
  const ordem: Situacao[] = ['achado', 'falta conferir', 'quase la', 'preco bom', 'acima']
  return resumo.radares
    .map(r => {
      const situacao = situacaoDoPreco(r)
      const contraVizinho = r.vizinho ? contraOVizinho(r.porPessoa, r.vizinho) : null
      return {
        ...r,
        situacao,
        total: porPessoaETotal(r.porPessoa, 'pessoa', r.pessoas)?.total ?? null,
        abaixoDoTipico: abaixoDoTipico(r.porPessoa, r.tipico),
        contraVizinho,
        oportunidade: situacao === 'achado' && !contraVizinho?.perde && !parado,
      }
    })
    .sort(
      (a, b) =>
        Number(b.oportunidade) - Number(a.oportunidade) ||
        ordem.indexOf(a.situacao) - ordem.indexOf(b.situacao) ||
        (b.abaixoDoTipico ?? -1) - (a.abaixoDoTipico ?? -1) ||
        a.destino.localeCompare(b.destino, 'pt-BR'),
    )
}

const emReais = (c: Centavos) =>
  `R$ ${Math.round(c / 100)
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, '.')}`
const diaMes = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`

/**
 * A mensagem pronta para o agente de viagem. A Central só deixa o texto para copiar: nunca envia, compra nem paga.
 * Não leva nome de ninguém nem link; quem manda é a pessoa, pelo canal dela.
 */
export function mensagemParaOAgente(l: LinhaDoRadar): string {
  const partes = [`Olá! Vi passagem para ${l.destino} por ${emReais(l.porPessoa)} por pessoa, ida e volta.`]
  if (l.ida && l.volta) partes.push(`Datas: ${diaMes(l.ida)} a ${diaMes(l.volta)}.`)
  if (l.pessoas !== null && l.total !== null)
    partes.push(`Somos ${l.pessoas} ${l.pessoas === 1 ? 'pessoa' : 'pessoas'}: ${emReais(l.total)} no total.`)
  partes.push('Consegue esse preço ou melhor, com mala e assentos juntos? Antes de emitir, me confirme o valor final.')
  return partes.join(' ')
}

export interface RotuloDoRadar {
  texto: string
  tom: 'ok' | 'warn' | ''
}
/** O que a tela diz de cada radar, em palavras de casa. Só o achado que vale de verdade ganha o tom bom. */
export function rotuloDoRadar(l: LinhaDoRadar): RotuloDoRadar {
  if (l.oportunidade) return { texto: 'Oportunidade', tom: 'ok' }
  if (l.situacao === 'achado')
    return l.contraVizinho?.perde
      ? { texto: 'Mais barato pelo vizinho', tom: 'warn' }
      : { texto: 'Preço velho, esperar o radar', tom: 'warn' }
  if (l.situacao === 'falta conferir') return { texto: 'Falta conferir em outra fonte', tom: 'warn' }
  if (l.situacao === 'quase la') return { texto: 'Quase lá', tom: '' }
  if (l.situacao === 'preco bom') return { texto: 'Preço bom, ainda não é oportunidade', tom: '' }
  return { texto: 'Acima do preço típico', tom: '' }
}
/** Quanto o preço ainda precisa cair, por pessoa, para chegar na meta. */
export const faltaParaAMeta = (l: Pick<RadarDoDia, 'porPessoa' | 'meta'>): Centavos => Math.max(0, l.porPessoa - l.meta)

export interface TarefaDaRodada {
  /** O id do funcionário em lib/escritorio/equipe.ts. */
  quem: string
  fez: string
}
const tantos = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
/**
 * O que cada funcionário fez na última rodada, contado a partir do resumo do dia. Os funcionários são o jeito de a
 * Central mostrar o trabalho: quem pesquisa preço é a rotina do radar, fora da Central.
 */
export function rodadaDaEquipe(linhas: LinhaDoRadar[]): TarefaDaRodada[] {
  const achados = linhas.filter(l => l.oportunidade).length
  const conferidos = linhas.filter(l => l.segundaFonte !== null).length
  const faltam = linhas.filter(l => l.situacao === 'falta conferir').length
  const comVizinho = linhas.filter(l => l.contraVizinho)
  const perdem = comVizinho.filter(l => l.contraVizinho?.perde).length
  return [
    {
      quem: 'sonhadora',
      fez: `Vigiou ${tantos(linhas.length, 'radar', 'radares')}. ${
        achados ? `${tantos(achados, 'está', 'estão')} no preço de oportunidade.` : 'Nenhum no preço de oportunidade.'
      }`,
    },
    {
      quem: 'cartao',
      fez: `Conferiu ${tantos(conferidos, 'preço', 'preços')} em outra fonte.${
        faltam ? ` ${tantos(faltam, 'ainda falta', 'ainda faltam')} conferir.` : ''
      }`,
    },
    {
      quem: 'contador',
      fez: comVizinho.length
        ? `Comparou ${tantos(comVizinho.length, 'destino', 'destinos')} com o vizinho por terra. ${
            perdem ? `${tantos(perdem, 'sai', 'saem')} mais barato pelo vizinho.` : 'O voo direto ganhou em todos.'
          }`
        : 'Nenhum destino com vizinho para comparar nesta rodada.',
    },
    { quem: 'colchao', fez: 'Responde se a viagem inteira cabe no teto, quando vocês informam o custo de lá.' },
    {
      quem: 'comprador',
      fez: achados
        ? `Deixou ${tantos(achados, 'mensagem pronta', 'mensagens prontas')} para o agente de viagem. Quem envia é você.`
        : 'Sem oportunidade, não há mensagem para o agente de viagem.',
    },
    { quem: 'secretaria', fez: 'Cuida desta aba e avisa quando o radar fica parado.' },
  ]
}

/** O maior arquivo de resumo que a tela aceita ler (o resumo do dia tem poucos KB). */
export const TAMANHO_MAXIMO_DO_RESUMO = 1_000_000
/**
 * Lê o texto do arquivo que a rotina do radar gera. Devolve só os campos conhecidos: link, chave de alerta,
 * localizador ou qualquer outro campo do arquivo fica de fora e nunca é gravado.
 */
export function resumoDoArquivo(texto: string): ResumoDoRadar | null {
  if (texto.length > TAMANHO_MAXIMO_DO_RESUMO) return null
  try {
    return lerResumoDoRadar(JSON.parse(texto))
  } catch {
    return null
  }
}
