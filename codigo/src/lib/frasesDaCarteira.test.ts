import { expect, it } from 'vitest'
import { avisoDaMudanca, recadoDaCarteira } from './frasesDaCarteira'
import { totaisDaCarteira, type Linha } from './sugestaoCarteira'

const linha = (id: string, valor: number, guarda: number, feito: boolean): Linha => {
  const sug = { contas: valor - guarda, salarios: {}, guarda, sobra: 0, bolsa: 'livre' as const }
  const entrada = { id, nome: id, data: '2026-12-23', valor, extra: false }
  return { entrada, situacao: 'ok', destinos: sug, sug, modo: 'mes', feito }
}

it('a mais todo mês e a menos só desta vez empatam agora, mas avisam que 2029 piora', () => {
  const mudancas = [
    { valor: 500, modo: 'mes' as const },
    { valor: -500, modo: 'vez' as const },
  ]
  const aviso = avisoDaMudanca(mudancas, m => -(m.porMes ?? 0) / 10)
  expect(aviso?.forte).toBe('Isso piora 2029.')
  expect(aviso?.resto).toMatch(/Gastar o mesmo agora, mas R\$\s500 a mais todo mês, tira R\$\s50/)
  expect(avisoDaMudanca([{ valor: 0, modo: 'mes' }], () => 0)).toBeNull()
})

it('dinheiro sem nada para guardar não deixa o recado dizendo que falta mover', () => {
  const resto = (l: Linha[]) => recadoDaCarteira(l, totaisDaCarteira(l)).resto
  const semGuardar = linha('b', 1000, 0, false)
  expect(resto([linha('a', 5000, 2000, true), semGuardar])).toBe('Vocês já fizeram no banco.')
  expect(resto([linha('a', 5000, 2000, false), semGuardar])).toContain('Falta vocês moverem')
  expect(resto([semGuardar])).toBe('Está anotado.')
})
