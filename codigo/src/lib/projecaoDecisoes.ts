// Decisões em aberto: o que o Romero ainda vai decidir, com os cenários lado a lado.
// Os dados de cada decisão vêm do Caixa (função central_decisoes, só leitura). Aqui só a conta do efeito de cada
// cenário em cima da projeção "nesse ritmo": em que mês a reserva fura, e o que muda no caixa com ou sem quitar.
import { centavos } from './formato'
import type { PontoRitmo } from './projecaoRitmo'

interface Comum {
  id: string
  titulo: string
  pergunta: string
  quemDecide: string
  estado: 'aberta' | 'decidida'
  decidido: string
  origem: string
}
export type BaseReserva = 'patrimonio' | 'todas'
export interface DadosReserva {
  tipo: 'reserva'
  colchaoAtual: number
  /** a reserva de 6 meses, nas duas bases; 3 e 12 meses saem proporcionais */
  seisMeses: Record<BaseReserva, number>
  opcoesMeses: number[]
  recomendacao: { meses: number; base: BaseReserva } | null
  motivo: string
}
export interface DadosByd {
  tipo: 'byd'
  /** a quitação que está no plano: mês (ordem) e valor */
  quitacao: { ordem: number; valor: number }
  parcela: number
  /** juro do financiamento por mês (0,017 = 1,7%) */
  juroMes: number
  ultimaParcela: string
  suspenso: { texto: string; valor: number | null }
}
export type Decisao = Comum & (DadosReserva | DadosByd | { tipo: 'outro' })

type Cru = Record<string, unknown>
const objeto = (v: unknown): v is Cru => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown): number => {
  const n = typeof v === 'string' ? Number(v.trim()) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : 0
}
const texto = (v: unknown) => (typeof v === 'string' ? v : '')
const base = (v: unknown): BaseReserva => (v === 'todas' ? 'todas' : 'patrimonio')

function lerDados(d: Cru): DadosReserva | DadosByd | { tipo: 'outro' } {
  if (d.tipo === 'reserva') {
    const seis = objeto(d.seis_meses) ? d.seis_meses : {}
    const rec = objeto(d.recomendacao) ? d.recomendacao : null
    const opcoes = Array.isArray(d.opcoes_meses) ? d.opcoes_meses.map(num).filter(n => n > 0) : []
    return {
      tipo: 'reserva',
      colchaoAtual: centavos(num(d.colchao_atual)),
      seisMeses: { patrimonio: centavos(num(seis.patrimonio)), todas: centavos(num(seis.todas)) },
      opcoesMeses: opcoes.length ? opcoes : [6],
      recomendacao: rec ? { meses: num(rec.meses), base: base(rec.base) } : null,
      motivo: texto(d.motivo),
    }
  }
  if (d.tipo === 'byd') {
    const q = objeto(d.quitacao) ? d.quitacao : {}
    const s = objeto(d.suspenso) ? d.suspenso : {}
    return {
      tipo: 'byd',
      quitacao: { ordem: Math.trunc(num(q.ordem)), valor: centavos(num(q.valor)) },
      parcela: centavos(num(d.parcela)),
      juroMes: num(d.juro_mes),
      ultimaParcela: texto(d.ultima_parcela),
      suspenso: { texto: texto(s.texto), valor: s.valor == null ? null : centavos(num(s.valor)) },
    }
  }
  return { tipo: 'outro' }
}

/** Confere a resposta da central_decisoes. Formato estranho vira lista vazia: a decisão não aparece, o resto segue. */
export function lerDecisoesCruas(cru: unknown): Decisao[] {
  let v = cru
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v)
    } catch {
      return []
    }
  }
  if (!Array.isArray(v)) return []
  return v.filter(objeto).map(d => ({
    id: texto(d.id),
    titulo: texto(d.titulo),
    pergunta: texto(d.pergunta),
    quemDecide: texto(d.quem_decide),
    estado: d.estado === 'decidida' ? 'decidida' : 'aberta',
    decidido: texto(d.decidido),
    origem: texto(d.origem),
    ...lerDados(objeto(d.dados) ? d.dados : {}),
  }))
}

// ---------------------------------------------------------------- reserva

export interface Fura {
  rotulo: string
  /** quanto falta para a reserva naquele mês */
  falta: number
}
export interface CenarioReserva {
  meses: number
  base: BaseReserva
  valor: number
  recomendado: boolean
  /** primeiro mês (de `desde` até o fim) em que o guardado fica abaixo da reserva; null = não fura */
  fura: Fura | null
  /** a partir de que mês o guardado fica acima da reserva até o fim; null = não fica coberta até o fim */
  cobreDesde: string | null
}

/** Primeiro mês a partir do qual o guardado fica acima de `valor` em todos os meses até `ate`. */
export function cobreDesde(pontos: PontoRitmo[], valor: number, desde: number, ate: number): string | null {
  const janela = pontos.filter(x => x.ordem >= desde && x.ordem <= ate)
  let i = janela.length
  while (i > 0 && janela[i - 1].projetado >= valor) i--
  return i < janela.length ? janela[i].rotulo : null
}

/** Primeiro mês em que o guardado, nesse ritmo, fica abaixo de `valor`. */
export function primeiroFuro(pontos: PontoRitmo[], valor: number, desde: number, ate: number): Fura | null {
  const p = pontos.find(x => x.ordem >= desde && x.ordem <= ate && x.projetado < valor)
  return p ? { rotulo: p.rotulo, falta: centavos(valor - p.projetado) } : null
}

/** Cada combinação de meses × base: o valor da reserva e em que mês ela fura, nesse ritmo. */
export function cenariosReserva(d: DadosReserva, pontos: PontoRitmo[], desde: number, ate: number): CenarioReserva[] {
  const bases: BaseReserva[] = ['patrimonio', 'todas']
  return d.opcoesMeses.flatMap(meses =>
    bases.map(b => {
      const valor = centavos((d.seisMeses[b] * meses) / 6)
      return {
        meses,
        base: b,
        valor,
        recomendado: !!d.recomendacao && d.recomendacao.meses === meses && d.recomendacao.base === b,
        fura: primeiroFuro(pontos, valor, desde, ate),
        cobreDesde: cobreDesde(pontos, valor, desde, ate),
      }
    }),
  )
}

// ---------------------------------------------------------------- BYD

export interface CenarioByd {
  nome: 'quitar' | 'seguir'
  /** guardado mês a mês neste cenário */
  serie: { ordem: number; rotulo: string; projetado: number }[]
  menor: { rotulo: string; valor: number } | null
  mesesNegativos: number
  fim: number
  /** o que ainda se deve do BYD no fim */
  dividaNoFim: number
  /** fim - dívida: o que é da família de verdade */
  caixaLimpo: number
  /** quanto sai por mês, depois do fim, por causa do BYD */
  parcelaDepois: number
}

function resumo(
  nome: CenarioByd['nome'],
  serie: CenarioByd['serie'],
  desde: number,
  divida: number,
  parcelaDepois: number,
): CenarioByd {
  const janela = serie.filter(x => x.ordem >= desde)
  const menor = janela.reduce<CenarioByd['menor']>(
    (m, x) => (!m || x.projetado < m.valor ? { rotulo: x.rotulo, valor: x.projetado } : m),
    null,
  )
  const fim = serie.length ? serie[serie.length - 1].projetado : 0
  return {
    nome,
    serie,
    menor,
    mesesNegativos: janela.filter(x => x.projetado < 0).length,
    fim,
    dividaNoFim: centavos(divida),
    caixaLimpo: centavos(fim - divida),
    parcelaDepois,
  }
}

/**
 * Os dois caminhos do BYD até o fim da projeção.
 * Quitar: é o plano de hoje (a quitação já está nele). Seguir: no mês da quitação sai só a parcela e, dali em diante,
 * a parcela todo mês; a diferença rende como o plano rende (saldo negativo não rende) e a dívida segue com o juro do
 * financiamento.
 */
export function cenariosByd(
  d: DadosByd,
  pontos: PontoRitmo[],
  taxaMes: number,
  desde: number,
  ate: number,
): { quitar: CenarioByd; seguir: CenarioByd } | null {
  const serieBase = pontos.filter(x => x.ordem <= ate)
  if (!serieBase.some(x => x.ordem === d.quitacao.ordem)) return null
  const quitar = serieBase.map(x => ({ ordem: x.ordem, rotulo: x.rotulo, projetado: x.projetado }))
  const seguir: CenarioByd['serie'] = []
  let e = 0
  let divida = 0
  serieBase.forEach((x, i) => {
    const anterior = seguir[i - 1]
    const rende = anterior && anterior.projetado > 0 ? e * taxaMes : 0
    let delta = 0
    if (x.ordem === d.quitacao.ordem) {
      delta = d.quitacao.valor - d.parcela
      divida = d.quitacao.valor * (1 + d.juroMes) - d.parcela
    } else if (x.ordem > d.quitacao.ordem) {
      delta = -d.parcela
      divida = divida * (1 + d.juroMes) - d.parcela
    }
    e = e + rende + delta
    seguir.push({ ordem: x.ordem, rotulo: x.rotulo, projetado: centavos(x.projetado + e) })
  })
  return {
    quitar: resumo('quitar', quitar, desde, 0, 0),
    seguir: resumo('seguir', seguir, desde, Math.max(0, divida), d.parcela),
  }
}
