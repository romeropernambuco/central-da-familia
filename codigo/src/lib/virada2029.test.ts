import { describe, expect, it } from 'vitest'
import { lerVirada, sugerirGasto2029, type ItemDaVirada } from './virada2029'

// Família inventada: gasta R$ 20.000 por mês de verdade.
const item = (id: string, tipo: ItemDaVirada['tipo'], valor: number): ItemDaVirada => ({
  id,
  nome: `Item ${id}`,
  valor,
  tipo,
})
const REAL = 2_000_000

describe('o que muda em janeiro de 2029: número sugerido', () => {
  it('gasto de verdade − o que some + o que aparece, com valor e % juntos', () => {
    const s = sugerirGasto2029({
      realizado: REAL,
      digitado: 1_500_000,
      itens: [item('a', 'some', 3_000), item('b', 'some', 1_000), item('c', 'aparece', 1_500)],
    })!
    expect(s.some).toBe(400_000)
    expect(s.aparece).toBe(150_000)
    expect(s.sugerido).toBe(1_750_000)
    expect(s.valido).toBe(true)
    expect(s.somePct).toBe(20)
    expect(s.aparecePct).toBe(7.5)
    expect(s.contraRealizado).toEqual({ valor: -250_000, pct: -12.5 })
    expect(s.contraDigitado).toEqual({ valor: 250_000, pct: 16.7 })
  })

  it('lista vazia: o sugerido é o próprio gasto de verdade', () => {
    const s = sugerirGasto2029({ realizado: REAL, digitado: null, itens: [] })!
    expect(s.sugerido).toBe(REAL)
    expect(s.contraRealizado).toEqual({ valor: 0, pct: 0 })
    expect(s.contraDigitado).toBeNull()
  })

  it('só aparece: 22.000 (+10%)', () => {
    const s = sugerirGasto2029({ realizado: REAL, digitado: null, itens: [item('a', 'aparece', 2_000)] })!
    expect(s.sugerido).toBe(2_200_000)
    expect(s.contraRealizado.pct).toBe(10)
  })

  it('some mais do que gasta: o número não vale e o botão fica desligado', () => {
    const s = sugerirGasto2029({ realizado: REAL, digitado: null, itens: [item('a', 'some', 21_000)] })!
    expect(s.sugerido).toBe(-100_000)
    expect(s.valido).toBe(false)
  })

  it('sem gasto de verdade não sugere nada (e não divide por zero)', () => {
    expect(sugerirGasto2029({ realizado: null, digitado: 1, itens: [] })).toBeNull()
    expect(sugerirGasto2029({ realizado: 0, digitado: 1, itens: [] })).toBeNull()
  })

  it('centavos: 0,10 + 0,20 tira exatamente 30 centavos', () => {
    const s = sugerirGasto2029({
      realizado: REAL,
      digitado: null,
      itens: [item('a', 'some', 0.1), item('b', 'some', 0.2)],
    })!
    expect(s.some).toBe(30)
  })
})

describe('leitura da lista guardada', () => {
  it('nada guardado é lista vazia e sã', () => {
    expect(lerVirada(null)).toEqual({ itens: [], corrompida: false })
    expect(lerVirada([])).toEqual({ itens: [], corrompida: false })
  })

  it('lê item bom e apara o nome', () => {
    expect(lerVirada([{ id: 'a', nome: '  Gasolina do trabalho ', valor: 800, tipo: 'some' }])).toEqual({
      itens: [{ id: 'a', nome: 'Gasolina do trabalho', valor: 800, tipo: 'some' }],
      corrompida: false,
    })
  })

  it.each([
    ['não é lista', 'lixo'],
    ['valor em texto', [{ id: 'a', nome: 'X', valor: 'abc', tipo: 'some' }]],
    ['valor zero', [{ id: 'a', nome: 'X', valor: 0, tipo: 'some' }]],
    ['valor negativo', [{ id: 'a', nome: 'X', valor: -5, tipo: 'some' }]],
    ['tipo estranho', [{ id: 'a', nome: 'X', valor: 5, tipo: 'talvez' }]],
    ['nome vazio', [{ id: 'a', nome: '  ', valor: 5, tipo: 'some' }]],
    ['nome longo demais', [{ id: 'a', nome: 'x'.repeat(61), valor: 5, tipo: 'some' }]],
    ['sem id', [{ nome: 'X', valor: 5, tipo: 'some' }]],
    ['id repetido', [item('a', 'some', 1), item('a', 'aparece', 2)]],
    ['item nulo', [null]],
  ])('%s: marca como corrompida e não devolve item', (_n, cru) => {
    expect(lerVirada(cru)).toEqual({ itens: [], corrompida: true })
  })
})
