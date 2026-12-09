import { protegerApi } from './protegida'
// Escolhe o banco: exemplo em memória (só nos builds de exemplo e demo) ou Supabase de verdade.
// Portão 6: o build de produção não pode carregar nem conter a família de exemplo.
// import.meta.env.MODE vira texto fixo no build; em produção a condição é falsa e o import some do pacote.
import type { Api } from './tipos'
import { ErroConfig } from '../falha'

export const modoExemplo: boolean = import.meta.env.MODE === 'exemplo' || import.meta.env.MODE === 'demo'

let real: Api | null = null

export async function carregarApi(): Promise<Api> {
  if (import.meta.env.MODE === 'exemplo' || import.meta.env.MODE === 'demo')
    return protegerApi((await import('./exemplo')).apiExemplo)
  // C6: sem o endereço do banco ou a chave publicável, falha logo na abertura com mensagem clara (nunca tela branca)
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) throw new ErroConfig()
  if (!real) real = protegerApi((await import('./real')).apiReal)
  return real
}

/** Projeção do Caixa inventada, só nos builds de exemplo e demo (em produção o import some do pacote). */
export async function projecaoDeExemplo(): Promise<unknown> {
  if (import.meta.env.MODE === 'exemplo' || import.meta.env.MODE === 'demo')
    return (await import('./exemploProjecao')).PROJECAO_EXEMPLO
  throw new Error('A projeção de exemplo só existe no modo de exemplo.')
}

export type { Api } from './tipos'
