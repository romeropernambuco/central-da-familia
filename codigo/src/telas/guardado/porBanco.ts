// 23/12/2026 (Galdino): "quero olhar de forma clara quanto tenho em cada banco e o total", como no PDF
// "Valores em cada banco". Agrupa as aplicações abertas pelo banco, do maior para o menor.
export type ComBanco = { banco: string; saldo: number }

export type GrupoBanco<T extends ComBanco> = { banco: string; total: number; parte: number; itens: T[] }

const centavos = (v: number) => Math.round(v * 100) / 100

export function porBanco<T extends ComBanco>(aplicacoes: T[]): { grupos: GrupoBanco<T>[]; total: number } {
  const mapa = new Map<string, { nome: string; itens: T[] }>()
  for (const a of aplicacoes) {
    const nome = (a.banco || '').trim() || 'Sem banco'
    const chave = nome.toLocaleLowerCase('pt-BR')
    const g = mapa.get(chave) ?? { nome, itens: [] }
    g.itens.push(a)
    mapa.set(chave, g)
  }
  const total = centavos(aplicacoes.reduce((s, a) => s + a.saldo, 0))
  const grupos = [...mapa.values()]
    .map(g => {
      const t = centavos(g.itens.reduce((s, a) => s + a.saldo, 0))
      return {
        banco: g.nome,
        total: t,
        parte: total > 0 ? t / total : 0,
        itens: [...g.itens].sort((a, b) => b.saldo - a.saldo),
      }
    })
    .sort((a, b) => b.total - a.total || a.banco.localeCompare(b.banco, 'pt-BR'))
  return { grupos, total }
}

/** "36,2%" — uma casa, vírgula, como no PDF. */
export const pctDoTotal = (parte: number) => `${(Math.round(parte * 1000) / 10).toLocaleString('pt-BR')}%`
