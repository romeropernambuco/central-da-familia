import { describe, expect, it } from 'vitest'
import { iniciaisDistintas, nomeCurto } from './iniciais'
import { diaDaCompra } from '../../componentes/ComprasDoMes'
import { dataCurta } from '../../lib/formato'

describe('iniciais que não se repetem', () => {
  it('Bruno e Bia viram Br e Bi; Ana fica com A', () => {
    expect(iniciaisDistintas(['Ana', 'Bruno', 'Bia'])).toEqual(['A', 'Br', 'Bi'])
  })
  it('sem repetição, 1 letra só', () => {
    expect(iniciaisDistintas(['Ana', 'Carlos'])).toEqual(['A', 'C'])
  })
})

describe('dia da compra', () => {
  it('hoje, ontem ou a data curta', () => {
    expect(diaDaCompra('2026-11-24', '2026-11-24', '2026-11-23')).toBe('hoje')
    expect(diaDaCompra('2026-11-23', '2026-11-24', '2026-11-23')).toBe('ontem')
    expect(diaDaCompra('2026-11-20', '2026-11-24', '2026-11-23')).toBe(dataCurta('2026-11-20'))
  })
})

describe('nomeCurto', () => {
  it('tira o "Limite de" e mantém o nome', () => {
    expect(nomeCurto('Limite de Camila Fernanda')).toBe('Camila Fernanda')
    expect(nomeCurto('Limite da Ana')).toBe('Ana')
    expect(nomeCurto('Felipe Neres')).toBe('Felipe Neres')
    expect(nomeCurto('Galdino')).toBe('Galdino')
  })
  it('nome vazio ou só "Limite" não some', () => {
    expect(nomeCurto('')).toBe('')
    expect(nomeCurto('Limite')).toBe('Limite')
  })
  it('as iniciais saem do nome curto: C, A e F, não "Li" repetido', () => {
    const nomes = ['Limite de Camila Fernanda', 'Limite de Andreza Romero', 'Limite de Felipe Neres'].map(nomeCurto)
    expect(iniciaisDistintas(nomes)).toEqual(['C', 'A', 'F'])
  })
})
