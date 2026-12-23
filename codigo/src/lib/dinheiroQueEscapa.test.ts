// Dinheiro que escapa (dono, 23/12/2026). Gastos e família inventados.
import { describe, expect, it } from 'vitest'
import type { Lancamento } from '../api/tipos'
import { dinheiroQueEscapa, efeitoDeCortar, fazParteDe } from './dinheiroQueEscapa'
import type { FuturoEntrada } from './futuro'

const HOJE = '2027-06-15'
let n = 0
const gasto = (data: string, descricao: string | null, valor: number, x: Partial<Lancamento> = {}): Lancamento => ({
  id: `g${++n}`,
  envelope_id: 'e',
  cartao_id: null,
  valor,
  data,
  descricao,
  apagado_em: null,
  criado_em: `${data}T12:00:00Z`,
  ...x,
})
/** o mesmo gasto em fev, mar, abr e mai de 2027, com o valor de cada mês */
const mensal = (nome: string, valores: number[], x: Partial<Lancamento> = {}) =>
  valores.map((v, i) => gasto(`2027-0${i + 2}-10`, nome, v, x))
const olhar = (l: Lancamento[]) => dinheiroQueEscapa(l, HOJE)

describe('o que sai todo mês', () => {
  it('separa a assinatura do costume e põe o maior primeiro', () => {
    const r = olhar([
      ...mensal('Canal de filmes', [60, 60, 60, 60]),
      ...mensal('Padaria', [100, 100, 100, 100]),
      gasto('2027-05-20', 'padaria ', 50),
    ])
    expect(r.todoMes).toEqual([
      { nome: 'padaria', porMes: 116.67, jeito: 'costume' },
      { nome: 'Canal de filmes', porMes: 60, jeito: 'assinatura' },
    ])
  })

  it('não conta o que falhou um mês, o que foi apagado nem compra parcelada', () => {
    const r = olhar([
      ...mensal('Presente', [90, 90, 90, 90]).filter(l => !l.data.startsWith('2027-04')),
      ...mensal('Academia', [80, 80, 80, 80], { apagado_em: '2027-05-30' }),
      ...mensal('Sofá', [300, 300, 300, 300], { parcelas: 10 }),
      ...mensal('Luz', [200, 200, 200, 200]),
    ])
    expect(r.todoMes!.map(x => x.nome)).toEqual(['Luz'])
  })

  it('sem meses suficientes diz que ainda não sabe, em vez de dizer que não há nada', () => {
    const r = olhar([gasto('2027-05-10', 'Luz', 200), gasto('2027-04-10', 'Luz', 200)])
    expect(r.todoMes).toBeNull()
    expect(r.subiu).toBeNull()
  })
})

describe('o que subiu', () => {
  it('mostra valor e % juntos, e diz se foi o preço', () => {
    expect(olhar(mensal('Supermercado', [2000, 2000, 2000, 2400])).subiu).toEqual([
      { nome: 'Mercado', antes: 2000, agora: 2400, aumento: 400, pct: 20, motivo: 'mais caro' },
    ])
  })

  it('diz quando o preço é o mesmo e foram mais vezes', () => {
    const r = olhar([...mensal('Supermercado', [500, 500, 500, 500]), gasto('2027-05-22', 'Supermercado', 500)])
    expect(r.subiu![0]).toMatchObject({ aumento: 500, pct: 100, motivo: 'mais vezes' })
  })

  it('só avisa acima de R$ 100: exatamente 100 não avisa', () => {
    expect(olhar(mensal('Supermercado', [2000, 2000, 2000, 2100])).subiu).toEqual([])
    expect(olhar(mensal('Supermercado', [2000, 2000, 2000, 2100.01])).subiu).toHaveLength(1)
  })

  it('o mês em andamento não entra na comparação', () => {
    const r = olhar([...mensal('Supermercado', [2000, 2000, 2000, 2000]), gasto('2027-06-05', 'Supermercado', 9000)])
    expect(r.subiu).toEqual([])
  })

  it('gasto sem tipo conhecido é comparado pelo próprio nome', () => {
    const r = olhar([...mensal('Zeladoria', [300, 300, 300, 500]), ...mensal('Clube', [500, 500, 500, 300])])
    expect(r.subiu).toMatchObject([{ nome: 'Zeladoria', aumento: 200 }])
  })
})

describe('o que parece em dobro', () => {
  const nomes = (l: Lancamento[]) => olhar(l).emDobro.map(p => p.map(x => x.descricao))

  it('acha a mesma conta anotada por duas pessoas com nomes parecidos', () => {
    expect(nomes([gasto('2027-06-10', 'Luz', 312.4), gasto('2027-06-12', 'Conta de luz', 312.4)])).toEqual([
      ['Luz', 'Conta de luz'],
    ])
  })

  it('não acusa valor diferente, dia distante, nome diferente nem gasto sem nome', () => {
    expect(nomes([gasto('2027-06-10', 'Luz', 312.4), gasto('2027-06-10', 'Luz', 312.5)])).toEqual([])
    expect(nomes([gasto('2027-06-01', 'Luz', 312.4), gasto('2027-06-05', 'Luz', 312.4)])).toEqual([])
    expect(nomes([gasto('2027-06-10', 'Luz', 50), gasto('2027-06-10', 'Farmácia', 50)])).toEqual([])
    expect(nomes([gasto('2027-06-10', null, 50), gasto('2027-06-10', 'Luz', 50)])).toEqual([])
  })

  it('o café de todo dia é costume, não engano', () => {
    expect(nomes(['10', '11', '12'].map(d => gasto(`2027-06-${d}`, 'Café', 8)))).toEqual([])
  })
})

describe('o efeito em 2029', () => {
  const entrada: FuturoEntrada = {
    hoje: HOJE,
    saldo_caixa: 100_000_000,
    aplicacoes: [],
    recebimentos: [],
    compromissos: [],
    dividas: [],
    desvios: [],
    desejos: [],
    imoveis: [],
    parametros: {
      mes_base: '2027-06',
      virada: '2029-01',
      gasto_2029_hoje: 1_000_000,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2027: '0.11', 2028: '0.10' },
      ipca_ano: { 2027: '0', 2028: '0' },
      aliq_proj: '0.225',
      piso_meses: 1,
      teto_mes: 100_000,
      mes_reajuste: 1,
    },
  }

  it('cortar R$ 60 por mês alivia 2029 em R$ 60 e mais a margem de 10%', () => {
    expect(efeitoDeCortar(entrada, 60)).toBe(6600)
  })

  it('não inventa número quando o corte passa do gasto previsto', () => {
    expect(efeitoDeCortar(entrada, 20_000)).toBeNull()
  })
})

it('sabe quando o gasto de todo mês já está dentro do grupo que subiu', () => {
  const lista = [
    ...mensal('Supermercado do clube', [100, 100, 100, 100]),
    ...mensal('Supermercado', [900, 900, 900, 1500]).map(l => ({ ...l, data: l.data.replace(/10$/, '12') })),
    ...mensal('Canal de filmes', [60, 60, 60, 60]),
  ]
  const r = olhar(lista)
  const clube = r.todoMes!.find(x => x.nome === 'Supermercado do clube')!
  const canal = r.todoMes!.find(x => x.nome === 'Canal de filmes')!
  expect(r.subiu).toHaveLength(1)
  expect(fazParteDe(lista, clube, r.subiu![0])).toBe(true)
  expect(fazParteDe(lista, canal, r.subiu![0])).toBe(false)
})
