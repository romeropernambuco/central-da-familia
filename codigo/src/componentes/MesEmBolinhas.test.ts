import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MesEmBolinhas } from './MesEmBolinhas'

// 21/12: o mês da "Ana" (dados fictícios). Hoje é dia 4.
// Dia 1: gastou R$ 40. Dia 2: marcou "não gastei" (anotado, sem gasto). Dia 3: não anotou.
// Sem limite no mês (valor do dia 0, negativo ou que não veio), nenhum dia pode aparecer como "passou" ou "dentro".
const hoje = '2026-12-04'
const porDia = { '2026-12-01': 40 }
const anotados = new Set(['2026-12-01', '2026-12-02'])
const bolinhas = (base: number, oculto = false) =>
  renderToStaticMarkup(createElement(MesEmBolinhas, { hoje, porDia, base, anotados, oculto }))

describe('Mês em bolinhas da Ana', () => {
  it('sem limite: dias anotados ficam "anotado", sem "dentro" nem "passou"', () => {
    const h = bolinhas(0)
    expect(h).toContain('Dia 1: anotado')
    expect(h).toContain('Dia 2: anotado')
    expect(h).toContain('Dia 3: sem anotação')
    expect(h).toContain('Dia 4: hoje')
    expect(h).not.toContain('passou do valor do dia')
    expect(h).not.toContain('dentro do valor do dia')
    expect(h).toContain('2 dias anotados')
    expect(h).toContain('1 sem anotar')
    expect(h).not.toContain('passaram')
    expect(h).not.toContain('>passou<')
    expect(h).not.toContain('>dentro<')
  })

  it('valor do dia negativo ou que não veio também conta como sem limite', () => {
    for (const base of [-5, Number.NaN]) {
      const h = bolinhas(base)
      expect(h).toContain('Dia 1: anotado')
      expect(h).not.toContain('passou do valor do dia')
    }
  })

  it('com limite de R$ 30 por dia: dia 1 passou e dia 2 ficou dentro, como antes', () => {
    const h = bolinhas(30)
    expect(h).toContain('Dia 1: passou do valor do dia')
    expect(h).toContain('Dia 2: dentro do valor do dia')
    expect(h).toContain('Dia 3: sem anotação')
    expect(h).toContain('1 dia dentro')
    expect(h).toContain('1 passou')
    expect(h).not.toContain(': anotado')
    expect(h).not.toContain('dias anotados')
  })

  it('gastar exatamente o valor do dia fica dentro', () => {
    expect(bolinhas(40)).toContain('Dia 1: dentro do valor do dia')
  })

  it('um centavo acima do valor do dia passa', () => {
    expect(bolinhas(39.99)).toContain('Dia 1: passou do valor do dia')
  })

  it('olho fechado: as bolinhas não aparecem, com ou sem limite', () => {
    expect(bolinhas(0, true)).toBe('')
    expect(bolinhas(30, true)).toBe('')
  })
})
