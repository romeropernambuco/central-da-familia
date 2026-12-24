// Família que ainda não escolheu a meta (regra do dono, 22/11/2026: "eu não sei como é que ela deve proceder, mas aí o
// sistema tem que identificar"). Sem o gasto do objetivo, o app usa o gasto de hoje (o teto do mês que o plano já usa) e
// a sobra de hoje (o que a linha mês a mês do plano guarda, tirando o que o guardado rende) para dizer quando a família
// passaria a viver só do que rende: o guardado rendendo a taxa real (acima da inflação) mais os aluguéis líquidos.
// Conta em dinheiro de hoje (taxa real), em centavos.
import type { LinhaMes } from './futuro'

export interface ViverDeRenda {
  /** mês em que o que rende passa a cobrir o gasto com a margem; null = não chega em 40 anos com a sobra de hoje */
  mes: string | null
  /** já cobre hoje */
  jaCobre: boolean
  /** o que a linha do plano guarda todo mês (centavos; sem o rendimento e sem o que entra ou sai uma vez só) */
  sobraMes: number
  /** o gasto que a conta usou (centavos por mês) */
  gasto: number
}

const ANOS = 40
const proximo = (m: string) => {
  const [a, mm] = m.split('-').map(Number)
  return mm === 12 ? `${a + 1}-01` : `${a}-${String(mm + 1).padStart(2, '0')}`
}

/** Decisão do dono (21/12/2026): dinheiro que entra uma vez só conta uma vez só, no mês dele, sem espalhar na média.
 *  Uma vez só = venda, recebimento que não se repete na linha e desejo (saída menos a volta). Por mês da linha, em centavos. */
function umaVezSo(linha: readonly LinhaMes[]): number[] {
  const base = (id: string) => id.split('@')[0]
  const vezes = new Map<string, number>()
  for (const l of linha)
    for (const m of l.marcos ?? [])
      if (m.tipo === 'recebimento') vezes.set(base(m.id), (vezes.get(base(m.id)) ?? 0) + 1)
  // o que se repete vem com '@mês' no id (salário e receita mensal): nunca é "uma vez só", nem com 1 mês de linha
  const unico = (m: { id: string; tipo: string }) =>
    m.tipo === 'venda' || (!m.id.includes('@') && vezes.get(base(m.id)) === 1)
  return linha.map(l => (l.marcos ?? []).filter(unico).reduce((s, m) => s + m.valor, 0) - l.desvios + l.retornos)
}

export function quandoViveDeRenda(
  linha: readonly LinhaMes[],
  x: { gasto: number; taxaRealAnual: number; margem: number; alugueis: number },
): ViverDeRenda | null {
  if (!linha.length || !(x.gasto > 0) || !(x.taxaRealAnual > 0)) return null
  const n = linha.length
  const rendeu = linha.reduce((s, l) => s + l.rendimento, 0)
  const unicos = umaVezSo(linha)
  const sobraMes = Math.round(
    (linha[n - 1].saldo_final - linha[0].saldo_inicial - rendeu - unicos.reduce((s, v) => s + v, 0)) / n,
  )
  const rm = Math.pow(1 + x.taxaRealAnual, 1 / 12) - 1
  const precisa = x.gasto * (1 + Math.max(0, x.margem))
  const cobre = (p: number) => p * rm + Math.max(0, x.alugueis) >= precisa
  let p = linha[0].saldo_inicial
  let mes = linha[0].mes
  if (cobre(p)) return { mes, jaCobre: true, sobraMes, gasto: x.gasto }
  for (let k = 0; k < ANOS * 12; k++) {
    p = p * (1 + rm) + sobraMes + (unicos[k] ?? 0)
    mes = proximo(mes)
    if (cobre(p)) return { mes, jaCobre: false, sobraMes, gasto: x.gasto }
    if (p <= 0) break
  }
  return { mes: null, jaCobre: false, sobraMes, gasto: x.gasto }
}

const brl = (c: number) => 'R$ ' + Math.round(Math.abs(c) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })
const mesAno = (m: string) =>
  `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(m.slice(5)) - 1]}/${m.slice(0, 4)}`

/** A frase para quem ainda não escolheu a meta: curta (regra do dono, 22/11). */
export function fraseViverDeRenda(v: ViverDeRenda): string {
  const base = `Sem meta escolhida: gastando ${brl(v.gasto)} por mês`
  if (v.jaCobre) return `${base}, o que a família tem já dá para viver do que rende.`
  const sobra = v.sobraMes > 0 ? ` e guardando ${brl(v.sobraMes)}` : ' e sem sobra hoje'
  if (!v.mes) return `${base}${sobra}, não daria para viver do que rende em ${ANOS} anos. Aumente a sobra.`
  return `${base}${sobra}, daria para viver do que rende em ${mesAno(v.mes)}.`
}
