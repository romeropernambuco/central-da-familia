import { afterEach, describe, expect, it, vi } from 'vitest'

// Cliente do Supabase de mentira: o teste nunca fala com o Caixa de verdade.
const falso = vi.hoisted(() => ({
  opcoes: null as unknown,
  sessao: null as object | null,
  rpc: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: (_url: string, _chave: string, opcoes: unknown) => {
    falso.opcoes = opcoes
    return {
      auth: {
        getSession: async () => ({ data: { session: falso.sessao } }),
        signInWithPassword: falso.signIn,
        signOut: falso.signOut,
      },
      rpc: (nome: string) => {
        const resposta = Promise.resolve(falso.rpc(nome))
        return Object.assign(resposta, { abortSignal: () => resposta })
      },
    }
  },
}))

async function carregar(ligado = true) {
  vi.resetModules()
  vi.stubEnv('VITE_CAIXA_URL', ligado ? 'https://caixa.exemplo.test' : '')
  vi.stubEnv('VITE_CAIXA_ANON_KEY', ligado ? 'chave-publica-de-teste' : '')
  return import('./caixa')
}

afterEach(() => {
  vi.unstubAllEnvs()
  falso.sessao = null
  falso.rpc.mockReset()
  falso.signIn.mockReset()
  falso.signOut.mockReset()
})

describe('Caixa da Família: só leitura, sessão própria', () => {
  it('sem endereço do Caixa, avisa em português que a Central não está ligada (não quebra)', async () => {
    const c = await carregar(false)
    await expect(c.lerProjecao()).rejects.toBeInstanceOf(c.ErroCaixaDesligado)
    await expect(c.lerProjecao()).rejects.toThrow('A Central ainda não está ligada ao Caixa')
  })

  it('o cliente usa o schema public e guarda a sessão em chave própria, separada da Central', async () => {
    const c = await carregar()
    await c.temSessao()
    expect(falso.opcoes).toMatchObject({ db: { schema: 'public' }, auth: { storageKey: 'central-caixa-sessao' } })
  })

  it('entra com o apelido virando e-mail do Caixa; apelido ou senha vazios nem chegam ao servidor', async () => {
    const c = await carregar()
    expect(c.emailDoApelido('  Ana ')).toBe('ana@caixa.local')
    falso.signIn.mockResolvedValue({ error: null })
    await c.entrar(' Ana ', 'segredo')
    expect(falso.signIn).toHaveBeenCalledWith({ email: 'ana@caixa.local', password: 'segredo' })
    await expect(c.entrar(' ', 'x')).rejects.toBeInstanceOf(c.ErroCaixaSemSessao)
    expect(falso.signIn).toHaveBeenCalledTimes(1)
    falso.signIn.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    await expect(c.entrar('ana', 'errada')).rejects.toThrow('Apelido ou senha não conferem')
  })

  it('sem sessão do Caixa, pede para entrar e não chama a função', async () => {
    const c = await carregar()
    await expect(c.lerProjecao()).rejects.toBeInstanceOf(c.ErroCaixaSemSessao)
    expect(falso.rpc).not.toHaveBeenCalled()
  })

  it('com sessão, chama só central_projecao e devolve a projeção arrumada', async () => {
    const c = await carregar()
    falso.sessao = { user: { id: 'u' } }
    falso.rpc.mockReturnValue({ data: { gerado_em: 'x', meses: [{ ordem: 0, previsto_entra: '100' }] }, error: null })
    const p = await c.lerProjecao()
    expect(falso.rpc).toHaveBeenCalledWith('central_projecao')
    expect(p.meses[0].previstoEntra).toBe(100)
  })

  it('quem não é administrador recebe erro próprio; sessão vencida do Caixa não derruba a Central', async () => {
    const c = await carregar()
    falso.sessao = { user: { id: 'u' } }
    falso.rpc.mockReturnValue({ data: null, error: { message: 'só administrador do Caixa lê a projeção' } })
    await expect(c.lerProjecao()).rejects.toBeInstanceOf(c.ErroCaixaSemPermissao)
    falso.rpc.mockReturnValue({ data: null, error: { message: 'JWT expired', code: 'PGRST301' } })
    const erro = await c.lerProjecao().catch(e => e)
    expect(erro).toBeInstanceOf(c.ErroCaixaSemSessao)
    expect(erro.name).not.toBe('ErroSessao')
  })

  it('sem internet, avisa que o Caixa não respondeu', async () => {
    const c = await carregar()
    falso.sessao = { user: { id: 'u' } }
    falso.rpc.mockImplementation(() => {
      throw new TypeError('Failed to fetch')
    })
    await expect(c.lerProjecao()).rejects.toThrow('O Caixa não respondeu')
  })

  it('sair apaga só a sessão deste aparelho', async () => {
    const c = await carregar()
    falso.signOut.mockResolvedValue({ error: null })
    await c.sair()
    expect(falso.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })
})
