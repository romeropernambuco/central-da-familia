// Mede quanto o plano perde por contar que a aplicação que vence antes da virada fica parada, sem render, até lá.
// O motor trata assim toda aplicação sem destino informado (padrão conservador), e hoje ninguém informa o destino.
// Aqui NÃO se muda o padrão: só se põem os dois números lado a lado, para o dono decidir.
import { reais, plural } from './formato'
import { compararMes, emModoRenda, futuro, mesDaData, type Centavos, type FuturoEntrada, type Mes } from './futuro'
import { numerosRumo2029 } from './rumo2029'

export interface AplicacaoParada {
  id: string
  banco: string
  saldo: Centavos
  /** dia do vencimento cadastrado (AAAA-MM-DD) */
  vence: string
  /** meses do vencimento (ou de hoje, se já venceu) até a virada */
  mesesParado: number
}

export interface CenarioDoVencimento {
  /** renda por mês em 2029, a mesma do Rumo a 2029 */
  renda: Centavos
  /** falta por mês já com a margem de segurança (negativo = sobra); null = o motor não conseguiu calcular */
  faltaPorMes: Centavos | null
  /** falta por mês sem a margem (negativo = sobra) */
  faltaSemMargem: Centavos
}

export interface VencimentoParado {
  virada: Mes
  /** o plano como está hoje: venceu, fica parado */
  comoEsta: CenarioDoVencimento
  /** o mesmo plano com as aplicações afetadas voltando a render na taxa da família */
  renovando: CenarioDoVencimento
  /** quanto a renda de 2029 sobe por mês renovando (0 sem aplicação afetada) */
  diferencaRenda: Centavos
  /** quanto a falta por mês cai renovando; null quando a falta não pôde ser calculada em um dos lados */
  diferencaFalta: Centavos | null
  /** as aplicações afetadas, da que fica mais tempo parada para a que fica menos */
  aplicacoes: AplicacaoParada[]
}

function cenario(e: FuturoEntrada): CenarioDoVencimento {
  const n = numerosRumo2029(futuro(e), e)
  return { renda: n.renda, faltaPorMes: n.falta_com_margem, faltaSemMargem: n.falta_sem_margem }
}

/** Aplicações que o plano deixa paradas: têm vencimento antes da virada, têm saldo e ninguém disse para onde vão. */
function afetadas(e: FuturoEntrada): AplicacaoParada[] {
  // Depois da virada o motor não projeta mais mês a mês: não há o que ficar parado no plano.
  if (emModoRenda(e)) return []
  const virada = e.parametros.virada
  const mesDeHoje = mesDaData(e.hoje)
  const lista: AplicacaoParada[] = []
  for (const a of e.aplicacoes) {
    if (a.resgate_previsto === null || a.destino_no_vencimento !== undefined || a.saldo <= 0) continue
    const mesDoVencimento = mesDaData(a.resgate_previsto)
    if (compararMes(mesDoVencimento, virada) >= 0) continue
    // Já vencida: o plano só enxerga de hoje em diante, então o tempo parado conta de hoje.
    const desde = compararMes(mesDoVencimento, mesDeHoje) < 0 ? mesDeHoje : mesDoVencimento
    lista.push({
      id: a.id,
      banco: a.banco,
      saldo: a.saldo,
      vence: a.resgate_previsto,
      mesesParado: compararMes(virada, desde),
    })
  }
  return lista.sort((x, y) => y.mesesParado - x.mesesParado || y.saldo - x.saldo || (x.id < y.id ? -1 : 1))
}

/** Roda o motor duas vezes (como está e renovando o que vence) e devolve os dois resultados lado a lado.
 *  A entrada recebida não é alterada. */
export function custoDoVencimentoParado(e: FuturoEntrada): VencimentoParado {
  const aplicacoes = afetadas(e)
  const comoEsta = cenario(e)
  if (aplicacoes.length === 0)
    return {
      virada: e.parametros.virada,
      comoEsta,
      renovando: comoEsta,
      diferencaRenda: 0,
      diferencaFalta: comoEsta.faltaPorMes === null ? null : 0,
      aplicacoes,
    }
  const ids = new Set(aplicacoes.map(a => a.id))
  const renovando = cenario({
    ...e,
    aplicacoes: e.aplicacoes.map(a =>
      ids.has(a.id) ? { ...a, destino_no_vencimento: 'referencia_familia' as const } : a,
    ),
  })
  return {
    virada: e.parametros.virada,
    comoEsta,
    renovando,
    diferencaRenda: renovando.renda - comoEsta.renda,
    diferencaFalta:
      comoEsta.faltaPorMes === null || renovando.faltaPorMes === null
        ? null
        : comoEsta.faltaPorMes - renovando.faltaPorMes,
    aplicacoes,
  }
}

/** A medida em uma frase simples, para o dono. O valor sai em reais inteiros e respeita o olho fechado. */
export function fraseDoVencimentoParado(v: VencimentoParado): string {
  const ano = v.virada.slice(0, 4)
  const quantas = v.aplicacoes.length
  if (quantas === 0) return `Nenhuma aplicação com vencimento antes de ${ano} fica parada no plano.`
  const comeco =
    quantas === 1
      ? `1 aplicação vence antes de ${ano} e o plano conta que fica parada.`
      : `${plural(quantas, 'aplicação', 'aplicações')} vencem antes de ${ano} e o plano conta que ficam paradas.`
  if (v.diferencaRenda <= 0) return `${comeco} Renovando, a renda de ${ano} não muda.`
  return `${comeco} Renovando, ${ano} ganha ${reais(Math.round(v.diferencaRenda / 100))} por mês.`
}
