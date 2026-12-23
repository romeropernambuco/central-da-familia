import { describe, expect, it } from 'vitest'
import { liberacao } from './liberacao'

// Valores inventados. Hoje = 21/12/2026.
const HOJE = '2026-12-21'
const livreA = { saldo: 150000, liquidez: 'diaria' as const, vence_em: null }
const travadaB = { saldo: 100000, liquidez: 'vencimento' as const, vence_em: '2027-03-15' }

describe('quanto está livre, quanto está travado e quando solta', () => {
  it('uma livre e uma travada: soma cada lado e mostra a data e o valor que solta', () => {
    expect(liberacao([livreA, travadaB], HOJE)).toEqual({
      livre: 150000,
      travado: 100000,
      travadoSemData: 0,
      proxima: { data: '2027-03-15', valor: 100000 },
    })
  })

  it('contraprova: se as duas travarem, o livre cai para zero', () => {
    const b2 = { saldo: 150000, liquidez: 'vencimento' as const, vence_em: '2027-06-01' }
    const r = liberacao([b2, travadaB], HOJE)
    expect(r.livre).toBe(0)
    expect(r.travado).toBe(250000)
    expect(r.proxima).toEqual({ data: '2027-03-15', valor: 100000 })
  })

  it('travada sem data informada conta como travada, nunca como livre, e não vira próxima data', () => {
    const semData = { saldo: 40000, liquidez: 'vencimento' as const, vence_em: null }
    expect(liberacao([livreA, semData], HOJE)).toEqual({
      livre: 150000,
      travado: 40000,
      travadoSemData: 40000,
      proxima: null,
    })
  })

  it('a que vence hoje ou já venceu já pode sair: conta como livre', () => {
    const hoje = { saldo: 20000, liquidez: 'vencimento' as const, vence_em: HOJE }
    const passada = { saldo: 5000, liquidez: 'vencimento' as const, vence_em: '2026-11-30' }
    const r = liberacao([hoje, passada], HOJE)
    expect(r.livre).toBe(25000)
    expect(r.travado).toBe(0)
    expect(r.proxima).toBeNull()
  })

  it('duas que soltam no mesmo dia somam o valor daquele dia', () => {
    const c = { saldo: 30000.5, liquidez: 'vencimento' as const, vence_em: '2027-03-15' }
    expect(liberacao([travadaB, c], HOJE).proxima).toEqual({ data: '2027-03-15', valor: 130000.5 })
  })

  it('sem aplicações: tudo zero e nenhuma data', () => {
    expect(liberacao([], HOJE)).toEqual({ livre: 0, travado: 0, travadoSemData: 0, proxima: null })
  })

  it('saldo zerado, negativo ou que não é número não entra em nenhum lado', () => {
    const lixo = [
      { saldo: 0, liquidez: 'vencimento' as const, vence_em: '2027-01-10' },
      { saldo: -10, liquidez: 'diaria' as const, vence_em: null },
      { saldo: Number.NaN, liquidez: 'vencimento' as const, vence_em: '2027-02-01' },
    ]
    expect(liberacao([...lixo, travadaB], HOJE)).toEqual({
      livre: 0,
      travado: 100000,
      travadoSemData: 0,
      proxima: { data: '2027-03-15', valor: 100000 },
    })
  })

  it('soma em centavos, sem sobra de vírgula', () => {
    const a = { saldo: 0.1, liquidez: 'diaria' as const, vence_em: null }
    const b = { saldo: 0.2, liquidez: 'diaria' as const, vence_em: null }
    expect(liberacao([a, b], HOJE).livre).toBe(0.3)
  })
})
