import { describe, expect, it, vi } from 'vitest'
import { buscarComRenovacao, renovacaoUnica } from './renovar'

const resposta = (status: number) => new Response('{}', { status })

describe('acesso vencido no celular renova em vez de desconectar (16/12)', () => {
  it('leitura com 401 renova e repete com o acesso novo', async () => {
    const buscar = vi.fn().mockResolvedValueOnce(resposta(401)).mockResolvedValueOnce(resposta(200))
    const f = buscarComRenovacao(buscar as typeof fetch, async () => 'novo')
    const r = await f('https://x.supabase.co/rest/v1/membros', { headers: { Authorization: 'Bearer velho' } })
    expect(r.status).toBe(200)
    expect(new Headers(buscar.mock.calls[1][1].headers).get('Authorization')).toBe('Bearer novo')
  })
  it('sem renovação possível, o 401 segue (aí sim a pessoa sai)', async () => {
    const buscar = vi.fn().mockResolvedValue(resposta(401))
    const r = await buscarComRenovacao(buscar as typeof fetch, async () => null)('https://x.supabase.co/rest/v1/rpc/a')
    expect(r.status).toBe(401)
    expect(buscar).toHaveBeenCalledTimes(1)
  })
  it('o pedido de renovação (/auth/) nunca entra na volta', async () => {
    const buscar = vi.fn().mockResolvedValue(resposta(401))
    const renovar = vi.fn(async () => 'novo')
    await buscarComRenovacao(buscar as typeof fetch, renovar)('https://x.supabase.co/auth/v1/token')
    expect(renovar).not.toHaveBeenCalled()
  })
  it('vários vencidos ao mesmo tempo renovam uma vez só', async () => {
    const renovar = vi.fn(async () => 'novo')
    const unica = renovacaoUnica(renovar)
    await Promise.all([unica(), unica(), unica()])
    expect(renovar).toHaveBeenCalledTimes(1)
  })
})
