/** Iniciais que não se repetem: Bruno e Bia viram "Br" e "Bi"; quem tem a letra sozinho fica com 1 letra. */
export function iniciaisDistintas(nomes: string[]): string[] {
  const primeira = (n: string) => (n || '?').trim().charAt(0).toUpperCase()
  return nomes.map(n => {
    const p = primeira(n)
    const repete = nomes.filter(o => primeira(o) === p).length > 1
    return repete ? p + (n || '').trim().charAt(1).toLowerCase() : p
  })
}

/** 23/12 (Galdino): no botão de quem é o orçamento, sem o "Limite de". "Limite de Camila Fernanda" → "Camila Fernanda".
 *  Sem isso o botão quebrava letra por letra e a inicial virava "Li" para todo mundo. */
export function nomeCurto(nome: string): string {
  const limpo = (nome || '').trim()
  return limpo.replace(/^limite\s+(d[aeo]s?\s+)?/i, '').trim() || limpo
}
