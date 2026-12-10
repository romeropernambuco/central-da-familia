// "Nesse ritmo": para onde vai o dinheiro guardado se o que já saiu do plano continuar fora dele.
// O plano atual (previsto_fica) já vem do Caixa. Aqui o que fugiu do plano em cada mês é levado para a frente,
// rendendo como o plano rende, e comparado com o plano do início (linha de base) até dez/2028.
import { centavos } from './formato'
import { comparar, type MesProjecao, type Projecao } from './projecao'

export interface PontoRitmo {
  ordem: number
  rotulo: string
  /** o que fugiu do plano neste mês (0 nos meses sem lançamento) */
  desvio: number
  /** tudo o que fugiu do plano até aqui, já com o rendimento */
  acumulado: number
  previstoFica: number
  /** previsto_fica + acumulado: quanto fica guardado no fim do mês, nesse ritmo */
  projetado: number
  /** plano do início para este mês; null se a linha de base não tem o mês */
  base: number | null
}

/** O que fugiu do plano no mês: a diferença de sobra da comparação. Mês sem lançamento não fugiu de nada. */
export const desvioDoMes = (m: MesProjecao) => (m.lancamentos > 0 ? comparar(m).diferencaSobra : 0)

/**
 * Leva o desvio para a frente: d[m] = d[m-1] + rendimento de d[m-1] + desvio[m].
 * Só rende quando o saldo do mês anterior (previsto_fica + d) é positivo: saldo negativo não rende.
 */
export function ritmo(p: Projecao): PontoRitmo[] {
  const base = new Map(p.linhaDeBase.map(b => [b.ordem, b.fica]))
  const meses = [...p.meses].sort((a, b) => a.ordem - b.ordem)
  const pontos: PontoRitmo[] = []
  let d = 0
  meses.forEach((m, i) => {
    const anterior = meses[i - 1]
    const rendimento = anterior && anterior.previstoFica + d > 0 ? d * p.taxaMes : 0
    const desvio = desvioDoMes(m)
    d = d + rendimento + desvio
    pontos.push({
      ordem: m.ordem,
      rotulo: m.rotulo,
      desvio,
      acumulado: centavos(d),
      previstoFica: m.previstoFica,
      projetado: centavos(m.previstoFica + d),
      base: base.get(m.ordem) ?? null,
    })
  })
  return pontos
}

export interface Fim {
  ordem: number
  rotulo: string
  projetado: number
  base: number
  /** projetado - base (negativo = abaixo do plano do início) */
  diferenca: number
  /** 1 - projetado/base; positivo = abaixo. null quando a base é zero */
  abaixo: number | null
  acumulado: number
}

/** O último mês da linha de base (dez/2028): quanto teremos nesse ritmo contra o plano do início. */
export function fimDoPlano(p: Projecao, pontos = ritmo(p)): Fim | null {
  const ultimaBase = p.linhaDeBase[p.linhaDeBase.length - 1]
  const ponto = ultimaBase && pontos.find(x => x.ordem === ultimaBase.ordem)
  if (!ultimaBase || !ponto) return null
  return {
    ordem: ponto.ordem,
    rotulo: ponto.rotulo,
    projetado: ponto.projetado,
    base: ultimaBase.fica,
    diferenca: centavos(ponto.projetado - ultimaBase.fica),
    abaixo: ultimaBase.fica ? 1 - ponto.projetado / ultimaBase.fica : null,
    acumulado: ponto.acumulado,
  }
}

const umaCasa = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** "28,5% abaixo", "3,0% acima" (ou outras palavras: "a menos" / "a mais"). */
export function textoAbaixo(abaixo: number | null, palavras: [string, string] = ['abaixo', 'acima']): string {
  if (abaixo === null) return 'sem plano do início para comparar'
  const n = Math.abs(abaixo) * 100
  if (n < 0.05) return 'igual'
  return `${umaCasa.format(n)}% ${abaixo > 0 ? palavras[0] : palavras[1]}`
}

export interface LinhaJustificativa {
  texto: string
  efeito: number
  origem: string
  /** texto que veio do Caixa (pode ter nome ou lugar): a tela esconde com o olho fechado */
  privado?: boolean
  /** descrições de exemplo (o que mais saiu do plano), privadas: a tela esconde com o olho fechado */
  exemplos?: string[]
}

/** Data do retrato guardado das justificativas no Caixa. */
export const DATA_DO_RETRATO = '07/12'

/**
 * Por que dez/2028 está abaixo: as justificativas guardadas, mais uma linha calculada agora com o que saiu do
 * previsto (o acumulado em dez/2028). Se a soma não fechar com a diferença por mais de R$ 1, entra "arredondamento".
 * Ordenadas pelo tamanho do efeito.
 */
export function justificativas(p: Projecao, fim: Fim | null): { linhas: LinhaJustificativa[]; total: number } {
  const linhas: LinhaJustificativa[] = p.justificativas.map(j => ({ ...j, privado: true }))
  if (fim) {
    linhas.push({
      texto: `Saiu do previsto depois de ${DATA_DO_RETRATO}`,
      efeito: fim.acumulado,
      origem: 'calculado agora pela Central',
      exemplos: maioresSaidas(p.meses, 2),
    })
    const resto = centavos(fim.diferenca - linhas.reduce((t, l) => t + l.efeito, 0))
    if (Math.abs(resto) > 1) linhas.push({ texto: 'Arredondamento', efeito: resto, origem: 'diferença das contas' })
  }
  linhas.sort((a, b) => Math.abs(b.efeito) - Math.abs(a.efeito))
  return { linhas, total: centavos(linhas.reduce((t, l) => t + l.efeito, 0)) }
}

export interface ItemFora {
  rotulo: string
  descricao: string
  /** positivo = saiu a mais (ou entrou a menos) do que o plano */
  valor: number
}

/** Tudo o que fugiu do plano, mês a mês: gasto fora do previsto e linha que fechou com valor diferente. */
export function foraDoPrevisto(meses: MesProjecao[]): { itens: ItemFora[]; total: number } {
  const itens: ItemFora[] = []
  for (const m of meses) {
    for (const f of m.foraDoPrevisto)
      itens.push({ rotulo: m.rotulo, descricao: f.descricao, valor: f.tipo === 'saida' ? f.valor : -f.valor })
    for (const d of m.diferentes) {
      const valor = d.tipo === 'saida' ? d.realizado - d.previsto : d.previsto - d.realizado
      itens.push({ rotulo: m.rotulo, descricao: d.descricao, valor: centavos(valor) })
    }
  }
  itens.sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor))
  return { itens, total: centavos(itens.reduce((t, i) => t + i.valor, 0)) }
}

function maioresSaidas(meses: MesProjecao[], quantas: number): string[] {
  return foraDoPrevisto(meses)
    .itens.filter(i => i.valor > 0 && i.descricao)
    .slice(0, quantas)
    .map(i => i.descricao)
}

export interface AteAgora {
  rotulo: string
  deveriamosTer: number
  temos: number
  /** 1 - temos/deveríamos; positivo = a menos */
  aMenos: number | null
}

/** Acumulado até o último mês com entrega: o plano do início contra o que temos (plano atual + o que fugiu). */
export function ateAgora(p: Projecao, pontos = ritmo(p)): AteAgora | null {
  const comEntrega = p.entregas.filter(e => e.valor !== 0)
  if (!comEntrega.length) return null
  const ultimo = Math.max(...comEntrega.map(e => e.ordem))
  const ponto = pontos.find(x => x.ordem === ultimo)
  if (!ponto || ponto.base === null) return null
  return {
    rotulo: ponto.rotulo,
    deveriamosTer: ponto.base,
    temos: ponto.projetado,
    aMenos: ponto.base ? 1 - ponto.projetado / ponto.base : null,
  }
}

export interface CartaoFamilia {
  ordem: number
  rotulo: string
  /** soma das entregas do mês; null quando ainda não houve entrega */
  entregue: number | null
  /** quanto o plano do início guardava neste mês (base[m] - base[m-1]) */
  previstoNoInicio: number | null
  /** quanto o plano atual guarda neste mês (previsto_fica[m] - previsto_fica[m-1]) */
  previstoAgora: number
  /** fim do mês, entrando o previsto, nesse ritmo */
  projetado: number
}

/**
 * Os 4 cartões "Para a família, mês a mês": os 2 últimos meses com entrega e os 2 seguintes.
 * Sem entrega nenhuma: os 4 primeiros meses do plano.
 */
export function cartoesDaFamilia(p: Projecao, pontos = ritmo(p)): CartaoFamilia[] {
  const comEntrega = p.entregas.filter(e => e.valor !== 0).map(e => e.ordem)
  const ultimo = comEntrega.length ? Math.max(...comEntrega) : -1
  const de = Math.max(0, ultimo - 1)
  const base = new Map(p.linhaDeBase.map(b => [b.ordem, b.fica]))
  return pontos
    .filter(x => x.ordem >= de && x.ordem < de + 4)
    .map(x => {
      const anterior = pontos.find(y => y.ordem === x.ordem - 1)
      const entregas = p.entregas.filter(e => e.ordem === x.ordem)
      const b = base.get(x.ordem)
      return {
        ordem: x.ordem,
        rotulo: x.rotulo,
        entregue: entregas.length ? centavos(entregas.reduce((t, e) => t + e.valor, 0)) : null,
        previstoNoInicio: b === undefined ? null : centavos(b - (base.get(x.ordem - 1) ?? 0)),
        previstoAgora: centavos(x.previstoFica - (anterior?.previstoFica ?? 0)),
        projetado: x.projetado,
      }
    })
}
