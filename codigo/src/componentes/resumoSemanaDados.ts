import type { Lancamento } from '../api/tipos'
import { centavos, diaSemana, diasNoMes, plural, reais, segundaDaSemana, somaDias } from '../lib/formato'
import { gastosQueSeRepetem, type GastoRepetido } from './GastosQueSeRepetem'

/**
 * Resumo da semana (25/12/2026): a última semana fechada, de segunda a domingo, num número só.
 * Tudo aqui é conta pura, sem tela: dá para testar sozinho. Nada é gravado.
 */
export type DiaDaSemana = { data: string; valor: number; estado: 'dentro' | 'passou' | 'vazio' }
export type ResumoSemana = {
  de: string
  ate: string
  dias: DiaDaSemana[]
  total: number
  anterior: number
  /** total menos a semana anterior: negativo é "a menos". */
  diferenca: number
  /** Soma dos limites do mês de todos, dividida pelos dias do mês. Zero: a família ainda não combinou limite. */
  valorDoDia: number
  dentro: number
  passaram: number
  semAnotar: number
  maisCaro: DiaDaSemana | null
  repetido: GastoRepetido | null
  compras: number
}
type Limite = { limite_mes: number; limite_base?: number }

/** No domingo, a semana que fecha hoje. Nos outros dias, a que fechou no último domingo. */
export function semanaFechada(hoje: string): { de: string; ate: string } {
  const segunda = segundaDaSemana(hoje)
  const domingoDesta = somaDias(segunda, 6)
  const ate = domingoDesta === hoje ? hoje : somaDias(segunda, -1)
  return { de: somaDias(ate, -6), ate }
}

/** Compra de verdade: não apagada e não é a parcela de uma compra de outro mês. */
const conta = (l: Lancamento) => !l.apagado_em && !l.parcela

export function resumoDaSemana(lanc: Lancamento[], limites: Limite[], hoje: string): ResumoSemana {
  const { de, ate } = semanaFechada(hoje)
  const antesDe = somaDias(de, -7)
  const validos = lanc.filter(conta)
  const daSemana = validos.filter(l => l.data >= de && l.data <= ate)
  const soma = (ls: Lancamento[]) => centavos(ls.reduce((s, l) => s + l.valor, 0))
  const total = soma(daSemana)
  const anterior = soma(validos.filter(l => l.data >= antesDe && l.data < de))
  const valorDoDia = centavos(limites.reduce((s, e) => s + (e.limite_base ?? e.limite_mes), 0) / diasNoMes(ate))
  const dias: DiaDaSemana[] = Array.from({ length: 7 }, (_, i) => {
    const data = somaDias(de, i)
    const doDia = daSemana.filter(l => l.data === data)
    const valor = soma(doDia)
    const estado = !doDia.length ? 'vazio' : valorDoDia > 0 && valor > valorDoDia ? 'passou' : 'dentro'
    return { data, valor, estado }
  })
  const comGasto = dias.filter(d => d.estado !== 'vazio')
  const maisCaro = comGasto.length ? comGasto.reduce((a, b) => (b.valor > a.valor ? b : a)) : null
  return {
    de,
    ate,
    dias,
    total,
    anterior,
    diferenca: centavos(total - anterior),
    valorDoDia,
    dentro: dias.filter(d => d.estado === 'dentro').length,
    passaram: dias.filter(d => d.estado === 'passou').length,
    semAnotar: dias.filter(d => d.estado === 'vazio').length,
    maisCaro,
    repetido: gastosQueSeRepetem(daSemana, 2, 1)[0] ?? null,
    compras: daSemana.length,
  }
}

const Maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "R$ 318 a menos que na semana passada." Sem semana anterior anotada, não compara. */
export function fraseComparacao(r: ResumoSemana): { forte: string; resto: string } | null {
  if (r.anterior <= 0) return null
  if (r.diferenca === 0) return { forte: 'Igual', resto: ' à semana passada.' }
  return {
    forte: `${reais(Math.abs(r.diferenca))} ${r.diferenca < 0 ? 'a menos' : 'a mais'}`,
    resto: ' que na semana passada.',
  }
}

/**
 * 1 vitória, quando houve: a primeira regra que valer. Sem vitória, a tela não inventa uma.
 * A frase não repete o valor da comparação, que já está logo abaixo do número grande.
 */
export function vitoriaDaSemana(r: ResumoSemana): string | null {
  if (!r.compras) return null
  if (r.valorDoDia > 0 && r.dentro >= 5) return `${plural(r.dentro, 'dia', 'dias')} dentro do valor do dia.`
  if (r.semAnotar === 0) return 'Os 7 dias da semana foram anotados.'
  if (r.anterior > 0 && r.diferenca < 0) return 'A casa gastou menos que na semana passada.'
  return null
}

/** 1 conserto: o que mais voltou na semana e o dia mais caro. `oculto`: sem o nome da compra. */
export function consertoDaSemana(r: ResumoSemana, oculto = false): string | null {
  const dia = r.maisCaro
    ? `${Maiuscula(diaSemana(r.maisCaro.data))} foi o dia mais caro: ${reais(r.maisCaro.valor)}.`
    : null
  const g = r.repetido
  const volta = g
    ? `${oculto ? 'Uma compra' : g.nome} voltou ${plural(g.n, 'vez', 'vezes')} e somou ${reais(g.total)}.`
    : null
  return [volta, dia].filter(Boolean).join(' ') || null
}

export type FalaDaEquipe = {
  quem: 'Analista' | 'Tesoureira' | 'Comprador' | 'Assistente'
  retrato: string
  fala: string
}

/** A mesma semana contada pela equipe: cada um com 1 frase e 1 número. Só fala quem tem o que dizer. */
export function falasDaEquipe(r: ResumoSemana, oculto = false): FalaDaEquipe[] {
  const c = fraseComparacao(r)
  const falas: (FalaDaEquipe | null)[] = [
    {
      quem: 'Analista',
      retrato: 'analista',
      fala: `A casa gastou ${reais(r.total)} em ${plural(r.compras, 'compra', 'compras')}.${c ? ` ${c.forte}${c.resto}` : ''}`,
    },
    r.valorDoDia > 0
      ? {
          quem: 'Tesoureira',
          retrato: 'tesoureira',
          fala:
            r.passaram === 0
              ? `Nenhum dia passou de ${reais(r.valorDoDia)}, o valor do dia da casa.`
              : `${plural(r.dentro, 'dia ficou', 'dias ficaram')} dentro e ${plural(r.passaram, 'passou', 'passaram')} de ${reais(r.valorDoDia)}, o valor do dia da casa.`,
        }
      : null,
    consertoDaSemana(r, oculto)
      ? { quem: 'Comprador', retrato: 'comprador', fala: consertoDaSemana(r, oculto)! }
      : null,
    {
      quem: 'Assistente',
      retrato: 'assistente',
      fala:
        r.semAnotar === 0
          ? 'Os 7 dias da semana foram anotados.'
          : `${plural(r.semAnotar, 'dia ficou', 'dias ficaram')} sem nenhuma anotação. Se teve gasto, ainda dá para anotar.`,
    },
  ]
  return falas.filter((f): f is FalaDaEquipe => !!f)
}
