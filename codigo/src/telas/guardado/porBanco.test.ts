import { describe, expect, it } from 'vitest'
import { pctDoTotal, porBanco } from './porBanco'

describe('porBanco', () => {
  const apps = [
    { banco: 'Banco A', saldo: 100 },
    { banco: 'Banco B', saldo: 50.25 },
    { banco: 'banco a ', saldo: 200 },
    { banco: '', saldo: 10 },
  ]

  it('junta pelo nome do banco (sem ligar para maiúscula e espaço) e soma', () => {
    const { grupos, total } = porBanco(apps)
    expect(total).toBe(360.25)
    expect(grupos.map(g => [g.banco, g.total, g.itens.length])).toEqual([
      ['Banco A', 300, 2],
      ['Banco B', 50.25, 1],
      ['Sem banco', 10, 1],
    ])
  })

  it('maior aplicação primeiro dentro do banco', () => {
    expect(porBanco(apps).grupos[0].itens.map(a => a.saldo)).toEqual([200, 100])
  })

  it('a parte de cada banco fecha 100%', () => {
    const soma = porBanco(apps).grupos.reduce((s, g) => s + g.parte, 0)
    expect(soma).toBeCloseTo(1, 10)
  })

  it('sem aplicação: total zero, sem divisão por zero', () => {
    expect(porBanco([])).toEqual({ grupos: [], total: 0 })
  })

  it('porcentagem com uma casa e vírgula', () => {
    expect(pctDoTotal(0.36154)).toBe('36,2%')
    expect(pctDoTotal(1)).toBe('100%')
  })
})
