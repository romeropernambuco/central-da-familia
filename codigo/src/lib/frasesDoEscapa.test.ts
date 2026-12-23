// As frases do Dinheiro que escapa (dono, 23/12/2026). Números inventados.
import { afterEach, describe, expect, it } from 'vitest'
import type { DinheiroQueEscapa } from './dinheiroQueEscapa'
import { recadoDoEscapa, responderGastos } from './frasesDoEscapa'
import { esconderValores } from './olho'

afterEach(() => esconderValores(false))
const achados: DinheiroQueEscapa = {
  subiu: [{ nome: 'Mercado', antes: 2000, agora: 2400, aumento: 400, pct: 20, motivo: 'mais caro' }],
  todoMes: [{ nome: 'Canal de filmes', porMes: 60, jeito: 'assinatura' }],
  emDobro: [],
}
const metade = (v: number) => v / 2
const limpo = (s: string) => s.replace(/\u00a0/g, ' ')
const historia = () =>
  ['02', '03', '04', '05'].map((m, i) => ({ mes: `2027-${m}`, total: i === 3 ? 2400 : 2000, vezes: 4 }))

describe('o recado do alto', () => {
  const recado = (a: DinheiroQueEscapa, escolhas = {}, em2029: (v: number) => number | null = metade) => {
    const r = recadoDoEscapa(a, '2027-05', { escolhas, em2029 })
    return { ...r, forte: limpo(r.forte), resto: limpo(r.resto) }
  }
  it('avisa quanto subiu e quanto 2029 perde', () => {
    expect(recado(achados)).toMatchObject({
      tom: 'alerta',
      forte: expect.stringMatching(/^Um gasto subiu R\$ 400.* por mês\.$/),
    })
    expect(recado(achados).resto).toMatch(/2029 perde R\$ 200/)
  })
  it('soma o que volta ao que era com o que ninguém usa', () => {
    const r = recado(achados, { 'subiu:2027-05:Mercado': 'volta', 'todomes:canal de filmes': 'cancela' })
    expect(r.forte).toMatch(/2029 ganha R\$ 230/)
    expect(r.resto).toMatch(/R\$ 460/)
  })
  it('o que já está dentro do grupo que volta ao que era não conta duas vezes', () => {
    const escolhas = { 'subiu:2027-05:Mercado': 'volta', 'todomes:canal de filmes': 'cancela' }
    const r = recadoDoEscapa(achados, '2027-05', { escolhas, em2029: metade, dentro: () => true })
    expect(limpo(r.forte)).toMatch(/2029 ganha R\$ 200/)
  })
  it('todo valor de 2029 avisa que é estimativa', () => {
    expect(recado(achados).resto).toContain('estimativa')
    expect(recado(achados, { 'subiu:2027-05:Mercado': 'volta' }).resto).toContain('estimativa')
  })
  it('resposta de outro mês não vale para este', () => {
    expect(recado(achados, { 'subiu:2027-04:Mercado': 'volta' }).tom).toBe('alerta')
  })
  it('sem a conta de 2029, não inventa efeito', () => {
    expect(recado(achados, {}, () => null).resto).toBe('')
  })
  it('sem meses completos, diz que falta informar', () => {
    const r = recado({ subiu: null, todoMes: null, emDobro: [] })
    expect(r.forte).toBe('Falta informar.')
    expect(r.resto).toMatch(/3 meses.*4 meses/)
  })
})

describe('as respostas', () => {
  const responder = (p: 'comeco' | 'motivo' | 'ano') =>
    responderGastos(p, achados, historia, metade).map(limpo).join(' ')
  it('começa pelo que mais subiu, explica o motivo e soma o ano', () => {
    expect(responder('comeco')).toMatch(/Mercado.*R\$ 200/)
    expect(responder('motivo')).toMatch(/Mercado: ficou mais caro\. Cada compra foi de R\$ 500.* para R\$ 600/)
    expect(responder('ano')).toMatch(/R\$ 720.* em um ano/)
  })
  it('com o olho fechado não sobra nome nem valor', () => {
    esconderValores(true)
    const tudo = (['comeco', 'motivo', 'ano'] as const).map(responder).join(' ')
    expect(tudo).not.toMatch(/Mercado|R\$ \d/)
  })
})
