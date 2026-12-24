// Leitura do Caixa da Família: outro projeto do Supabase, separado do banco da Central.
// A Central só LÊ a projeção (função public.central_projecao). Nunca grava nada no Caixa.
// O login do Caixa é outro: fica guardado neste aparelho com chave própria e não mexe na sessão da Central.
import { createClient } from '@supabase/supabase-js'
import { buscarComPrazo } from './prazo'
import { buscarComRenovacao, renovacaoUnica } from './renovar'
import { ErroRede, ErroSessao, traduzErro } from './erros'
import { modoExemplo, projecaoDeExemplo } from './index'
import { lerProjecaoCrua, type Projecao } from '../lib/projecao'

/** Onde a sessão do Caixa fica guardada no aparelho (separada da sessão da Central). */
export const CHAVE_SESSAO_CAIXA = 'central-caixa-sessao'

/** Faltam o endereço e a chave publicável do Caixa neste build. */
export class ErroCaixaDesligado extends Error {
  constructor() {
    super('A Central ainda não está ligada ao Caixa. Avise quem cuida da Central.')
    this.name = 'ErroCaixaDesligado'
  }
}
/** Ninguém entrou no Caixa neste aparelho, ou a entrada venceu. */
export class ErroCaixaSemSessao extends Error {
  constructor(m = 'Entre com o seu acesso do Caixa para ver a projeção.') {
    super(m)
    this.name = 'ErroCaixaSemSessao'
  }
}
/** Entrou, mas quem entrou não é administrador do Caixa. */
export class ErroCaixaSemPermissao extends Error {
  constructor() {
    super('Só quem é administrador do Caixa vê a projeção.')
    this.name = 'ErroCaixaSemPermissao'
  }
}

/** O apelido vira o e-mail interno do Caixa: "Ana " → "ana@caixa.local". */
export const emailDoApelido = (apelido: string) => `${apelido.trim().toLowerCase()}@caixa.local`

// igual à Central (16/12): entrada do Caixa vencida com o celular parado renova sozinha antes de pedir a senha de novo
const renovarCaixa = renovacaoUnica(async () => {
  const { data, error } = await caixa().auth.refreshSession()
  return error ? null : (data.session?.access_token ?? null)
})
const criarCliente = (url: string, chave: string) =>
  createClient(url, chave, {
    db: { schema: 'public' },
    auth: { persistSession: true, autoRefreshToken: true, storageKey: CHAVE_SESSAO_CAIXA },
    global: { fetch: buscarComRenovacao(buscarComPrazo(), renovarCaixa) },
  })
let cliente: ReturnType<typeof criarCliente> | null = null
function caixa() {
  if (!cliente) {
    const url = import.meta.env.VITE_CAIXA_URL as string | undefined
    const chave = import.meta.env.VITE_CAIXA_ANON_KEY as string | undefined
    if (!url || !chave) throw new ErroCaixaDesligado()
    cliente = criarCliente(url, chave)
  }
  return cliente
}

/** Este build tem o endereço do Caixa (ou é o de exemplo)? Sem ele nenhuma tela tenta ler nem convida a entrar. */
export const caixaLigada = () =>
  modoExemplo || !!(import.meta.env.VITE_CAIXA_URL && import.meta.env.VITE_CAIXA_ANON_KEY)

/** Erro do Caixa com o tipo certo. A mensagem do servidor é o contrato da função; aqui ela vira tipo. */
function erroDoCaixa(e: { message?: string; code?: string; status?: number } | null | undefined): Error {
  const m = e?.message || ''
  if (/administrador do caixa/i.test(m)) return new ErroCaixaSemPermissao()
  const traduzido = traduzErro(e)
  if (traduzido instanceof ErroRede) return new ErroRede('O Caixa não respondeu. Confira a internet e tente de novo.')
  // sessão do Caixa vencida: nunca vira ErroSessao, que derrubaria a sessão da Central
  if (traduzido instanceof ErroSessao) return new ErroCaixaSemSessao('Sua entrada no Caixa venceu. Entre de novo.')
  return new Error('O Caixa não conseguiu mandar a projeção agora. Tente de novo daqui a pouco.')
}

// no modo de exemplo nada sai do aparelho: a entrada é de mentira e começa aberta
let entradaDeExemplo = true

export async function temSessao(): Promise<boolean> {
  if (modoExemplo) return entradaDeExemplo
  const { data } = await caixa().auth.getSession()
  return !!data.session
}

export async function entrar(apelido: string, senha: string): Promise<void> {
  if (!apelido.trim() || !senha) throw new ErroCaixaSemSessao('Escreva o apelido e a senha do Caixa.')
  if (modoExemplo) {
    entradaDeExemplo = true
    return
  }
  let resposta: Awaited<ReturnType<ReturnType<typeof caixa>['auth']['signInWithPassword']>>
  try {
    resposta = await caixa().auth.signInWithPassword({ email: emailDoApelido(apelido), password: senha })
  } catch (x) {
    throw erroDoCaixa(x as Error)
  }
  if (resposta.error) {
    if (/invalid login credentials|invalid.*(email|password)/i.test(resposta.error.message))
      throw new ErroCaixaSemSessao('Apelido ou senha não conferem. Confira e tente de novo.')
    throw erroDoCaixa(resposta.error)
  }
}

export async function sair(): Promise<void> {
  if (modoExemplo) {
    entradaDeExemplo = false
    return
  }
  // sai só deste aparelho; o Caixa continua aberto onde mais a pessoa tiver entrado
  const { error } = await caixa().auth.signOut({ scope: 'local' })
  if (error) throw erroDoCaixa(error)
}

/** Lê a projeção do Caixa. `sinal` cancela a leitura quando a tela fecha. */
export async function lerProjecao(sinal?: AbortSignal): Promise<Projecao> {
  if (modoExemplo) {
    if (!entradaDeExemplo) throw new ErroCaixaSemSessao()
    return lerProjecaoCrua(await projecaoDeExemplo())
  }
  if (!(await temSessao())) throw new ErroCaixaSemSessao()
  let resposta: { data: unknown; error: { message?: string; code?: string } | null }
  try {
    const pedido = caixa().rpc('central_projecao')
    resposta = await (sinal ? pedido.abortSignal(sinal) : pedido)
  } catch (x) {
    throw erroDoCaixa(x as Error)
  }
  if (resposta.error) throw erroDoCaixa(resposta.error)
  const decisoes = await lerDecisoes(sinal)
  return lerProjecaoCrua(objeto(resposta.data) ? { ...resposta.data, decisoes } : resposta.data)
}

const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * As decisões em aberto (função central_decisoes). Se o Caixa ainda não tem a função, ou ela falhar, a projeção
 * aparece do mesmo jeito, só sem as decisões.
 */
async function lerDecisoes(sinal?: AbortSignal): Promise<unknown> {
  try {
    const pedido = caixa().rpc('central_decisoes')
    const { data, error } = await (sinal ? pedido.abortSignal(sinal) : pedido)
    return error ? [] : data
  } catch {
    return []
  }
}
