// 15/12 (teste no celular): depois de publicar, o pedaço velho do app some; o app recarrega sozinho 1 vez por minuto
import { describe, expect, it, vi } from 'vitest'
import { ehPedacoQueSumiu, recarregarUmaVez } from './Carregando'

describe('versão nova publicada com o app aberto', () => {
  it('reconhece o pedaço do app que sumiu', () => {
    expect(ehPedacoQueSumiu(new TypeError('Failed to fetch dynamically imported module: https://x/assets/A.js'))).toBe(
      true,
    )
    expect(ehPedacoQueSumiu(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(ehPedacoQueSumiu(new Error('Cannot read properties of undefined'))).toBe(false)
  })
  it('recarrega 1 vez e não entra em laço dentro de 1 minuto', () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    const mem = new Map<string, string>()
    const guarda = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }
    expect(recarregarUmaVez(1_000_000, guarda)).toBe(true)
    expect(recarregarUmaVez(1_030_000, guarda)).toBe(false)
    expect(recarregarUmaVez(1_070_000, guarda)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
    vi.unstubAllGlobals()
  })
})
