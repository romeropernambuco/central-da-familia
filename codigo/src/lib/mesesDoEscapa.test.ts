// Dinheiro que escapa: meses completos e o recado com aumento sem resposta (cinco pontos, 24/12/2026). Tudo inventado.
import { afterEach, describe, expect, it } from 'vitest'
import type { Lancamento } from '../api/tipos'
import { dinheiroQueEscapa, type DinheiroQueEscapa } from './dinheiroQueEscapa'
import { recadoDoEscapa } from './frasesDoEscapa'
import { esconderValores } from './olho'

afterEach(() => esconderValores(false))
const HOJE = '2027-06-15'
let n = 0
const gasto = (data: string, valor = 200): Lancamento => ({
  id: `g${++n}`,
  envelope_id: 'e',
  cartao_id: null,
  valor,
  data,
  descricao: 'Supermercado',
  apagado_em: null,
  criado_em: `${data}T12:00:00Z`,
})
const olhar = (datas: string[], hoje = HOJE) =>
  dinheiroQueEscapa(
    datas.map(d => gasto(d)),
    hoje,
  )
const recado = (a: DinheiroQueEscapa, escolhas = {}) => {
  const r = recadoDoEscapa(a, '2027-05', { escolhas, em2029: v => v / 2 })
  return { ...r, tudo: `${r.forte} ${r.resto}`.replace(/\u00a0/g, ' ') }
}
const ABERTO = ['2027-06-02']

describe('quantos meses completos há, quantos faltam e quando chega', () => {
  it('nenhum mês: começa a contar pelo mês que vem', () => {
    const a = olhar([])
    expect([a.todoMes, a.subiu]).toEqual([null, null])
    expect(a.falta).toEqual({ completos: 0, chega: { todoMes: '2027-10', subiu: '2027-11' }, pelaMetade: null })
    expect(recado(a).tudo).toMatch(/^Falta informar\. Ainda não há nenhum mês.*faltam 3.*outubro.*faltam 4.*novembro/)
  })
  it('dois meses: falta 1 para o que sai todo mês e 2 para o que subiu', () => {
    const a = olhar(['2027-04-02', '2027-05-03', ...ABERTO])
    expect([a.todoMes, a.subiu]).toEqual([null, null])
    expect(recado(a).tudo).toMatch(/já têm 2 meses completos.*falta 1, e chega em julho.*faltam 2, e chega em agosto/)
  })
  it('três meses: já diz o que sai todo mês, e só falta a comparação', () => {
    const a = olhar(['2027-03-01', '2027-04-02', '2027-05-03', ...ABERTO])
    expect(a.todoMes).toHaveLength(1)
    expect(a.subiu).toBeNull()
    const r = recado(a)
    expect(r.forte).toBe('Falta informar só a comparação.')
    expect(r.tudo).toMatch(/3 meses completos.*falta 1, e chega em julho/)
    expect(r.tudo).not.toContain('sai todo mês')
  })
  it('quatro meses: não falta nada', () => {
    const a = olhar(['2027-02-01', '2027-03-01', '2027-04-02', '2027-05-03'])
    expect(a.falta).toBeUndefined()
    expect(a.todoMes).toHaveLength(1)
    expect(a.subiu).toEqual([])
  })
  it('mês que ficou sem nenhuma anotação recomeça a conta', () => {
    expect(olhar(['2027-02-01', '2027-03-01', '2027-05-03', ...ABERTO]).falta!.completos).toBe(1)
  })
  it('atravessa o ano sem errar o mês', () => {
    const a = olhar(['2026-10-02', '2026-11-02', '2026-12-02'], '2026-12-20')
    expect(a.falta!.chega).toEqual({ todoMes: '2027-01', subiu: '2027-02' })
  })
})

describe('mês pela metade', () => {
  const seguintes = ['2027-03-02', '2027-04-02', '2027-05-02', ...ABERTO]
  it('começou dia 2: conta como completo', () => {
    expect(olhar(['2027-02-02', ...seguintes]).falta).toBeUndefined()
  })
  it('começou dia 20: não entra na comparação, e o recado diz por quê', () => {
    const a = olhar(['2027-02-20', ...seguintes])
    expect(a.subiu).toBeNull()
    expect(a.todoMes).toHaveLength(1)
    expect(a.falta!.pelaMetade).toEqual({ mes: '2027-02', dia: 20 })
    expect(recado(a).tudo).toMatch(/Não contei fevereiro.*dia 20.*pode parecer aumento/)
  })
  it('começou dia 20 e é um dos 3 últimos: também não entra no que sai todo mês', () => {
    const a = olhar(['2027-03-20', '2027-04-02', '2027-05-02', ...ABERTO])
    expect(a.todoMes).toBeNull()
    expect(a.falta!.completos).toBe(2)
  })
  it('começou no mês de hoje, no dia 12: o mês de hoje também não conta', () => {
    expect(olhar(['2027-06-12']).falta!.chega.todoMes).toBe('2027-10')
  })
  it('com o olho fechado, não diz o mês nem o dia', () => {
    const a = olhar(['2027-02-20', ...seguintes])
    esconderValores(true)
    expect(recado(a).tudo).not.toMatch(/fevereiro|dia 20/)
  })
})

describe('corte marcado com aumento sem resposta', () => {
  const subiu = (nome: string, aumento: number) => ({
    nome,
    antes: 1000,
    agora: 1000 + aumento,
    aumento,
    pct: aumento / 10,
    motivo: 'mais caro' as const,
  })
  const a: DinheiroQueEscapa = { subiu: [subiu('Mercado', 400), subiu('Luz', 150)], todoMes: [], emDobro: [] }
  it('mostra o ganho e continua cobrando o que falta', () => {
    const r = recado(a, { 'subiu:2027-05:Mercado': 'volta' })
    expect(r.tom).toBe('alerta')
    expect(r.tudo).toMatch(/2029 ganha R\$ 200.*Falta responder sobre um gasto que subiu R\$ 150/)
  })
  it('só fica bom quando não falta nenhum', () => {
    const r = recado(a, { 'subiu:2027-05:Mercado': 'volta', 'subiu:2027-05:Luz': 'fica' })
    expect(r.tom).toBe('bom')
    expect(r.tudo).not.toContain('Falta responder')
  })
})
