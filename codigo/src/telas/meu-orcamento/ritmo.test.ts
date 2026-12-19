import { describe, expect, it } from 'vitest'
import { motivoRitmoVazio } from './ritmo'

// 19/12: "Semana e mês" vazio no app real. O banco não manda ate_domingo (só o exemplo calcula); o vazio diz o motivo certo.
describe('Semana e mês: por que está vazio?', () => {
  it('com a semana (ate_domingo), tem o que mostrar, mesmo no dia 1 e sem limite', () => {
    expect(motivoRitmoVazio({ ate_domingo: 0, limite_mes: 0 }, '2026-12-01')).toBeNull()
  })
  it('sem a semana e com limite do mês: mostra o mês a partir do dia 2', () => {
    expect(motivoRitmoVazio({ limite_mes: 150000 }, '2026-12-02')).toBeNull()
  })
  it('sem a semana, com limite, no dia 1: o motivo é o dia, não a falta de limite', () => {
    expect(motivoRitmoVazio({ limite_mes: 150000 }, '2026-12-01')).toBe('dia_1')
  })
  it('sem a semana e sem limite: o motivo é a falta de limite', () => {
    expect(motivoRitmoVazio({ limite_mes: 0 }, '2026-12-19')).toBe('sem_limite')
  })
  it('limite_base 0 vale mais que limite_mes, igual ao RitmoMes', () => {
    expect(motivoRitmoVazio({ limite_base: 0, limite_mes: 150000 }, '2026-12-19')).toBe('sem_limite')
    expect(motivoRitmoVazio({ limite_base: 90000, limite_mes: 0 }, '2026-12-19')).toBeNull()
  })
})
