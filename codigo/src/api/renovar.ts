/**
 * Celular deixa o app parado e o acesso (vale 1 hora) vence sem renovar. Ao voltar, a primeira leitura saía com o
 * acesso velho, o banco respondia 401 e o app desconectava a pessoa (teste no celular de 15/12).
 *
 * Aqui a leitura que volta 401 renova o acesso uma vez e tenta de novo. Só se a renovação falhar o 401 segue adiante.
 */
type Buscar = typeof fetch

const enderecoDe = (entrada: Parameters<Buscar>[0]) =>
  typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url

/** Só dados e funções: o pedido de renovação (/auth/) nunca passa por aqui, senão daria volta infinita. */
export const renovaQuandoVence = (endereco: string) => /\/(rest|functions)\/v1\//.test(endereco)

/** `renovar` devolve o acesso novo, ou null se não deu para renovar. */
export function buscarComRenovacao(buscar: Buscar, renovar: () => Promise<string | null>): Buscar {
  return async (entrada, opcoes) => {
    const resposta = await buscar(entrada, opcoes)
    if (resposta.status !== 401 || !renovaQuandoVence(enderecoDe(entrada))) return resposta
    if (opcoes?.signal?.aborted) return resposta
    const acesso = await renovar()
    if (!acesso) return resposta
    const cabecalhos = new Headers(opcoes?.headers ?? (entrada instanceof Request ? entrada.headers : undefined))
    cabecalhos.set('Authorization', `Bearer ${acesso}`)
    return buscar(entrada, { ...opcoes, headers: cabecalhos })
  }
}

/** Vários pedidos vencidos ao mesmo tempo renovam uma vez só. */
export function renovacaoUnica(renovar: () => Promise<string | null>): () => Promise<string | null> {
  let emAndamento: Promise<string | null> | null = null
  return () => {
    emAndamento ??= renovar()
      .catch(() => null)
      .finally(() => {
        emAndamento = null
      })
    return emAndamento
  }
}
