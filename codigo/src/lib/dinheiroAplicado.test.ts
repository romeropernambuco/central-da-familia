import { beforeAll, expect, it } from 'vitest'
import { apiExemplo } from '../api/exemplo'
import type { GuardadoHoje } from '../api/tipos'
import {
  comEntendi,
  comparar,
  comTaxa,
  dinheirosAplicados,
  efeitoDaTroca,
  ID_DA_CONTA,
  lerRegra,
  lerTaxa,
  rendePorMes,
  resumoDoAplicado,
  taxaDosBancos,
  type OutroInvestimento,
} from './dinheiroAplicado'
import type { FuturoEntrada } from './futuro'
import { entradaDoCenario } from './futuroReceitas'
import { CDI_DIA_PADRAO, cdiDiaDoAno, rendeNoMesEstimado, rendeQuanto } from './guardado'
import { efeitoNoPlano } from './tudoQueRende'

type AplicacaoHoje = GuardadoHoje['aplicacoes'][number]

// Família inventada.
const HOJE = '2026-12-23'
const CDI = { pct_ano: 13.65 } as never
const BANCO = cdiDiaDoAno(13.65)
const app = (id: string, mais: Partial<AplicacaoHoje> = {}) =>
  ({
    id,
    nome: id,
    banco: 'Banco',
    tipo: 'cdb',
    pct_cdi: 100,
    saldo: 10000,
    liquidez: 'diaria',
    vence_em: null,
    ir_faixa: 22.5,
    ...mais,
  }) as AplicacaoHoje
const lista = (aplicacoes: AplicacaoHoje[], regra: unknown = {}, saldoDaConta: number | null = null) =>
  dinheirosAplicados({
    guardado: { cdi_usado: CDI, aplicacoes },
    doPlano: [],
    saldoDaConta,
    regra: lerRegra(regra),
    hoje: HOJE,
  })

let e: FuturoEntrada
beforeAll(async () => {
  const fid = (await apiExemplo.sessao())!.familias[0].id
  e = entradaDoCenario(await apiExemplo.futuroEntradas!(fid), 'garantido')!
})

it('taxa em branco é "falta informar", nunca zero; o que está no cadastro vale mais que o informado', () => {
  const [falta, cadastro, tesouro, poupanca] = lista(
    [
      app('a', { pct_cdi: 0 }),
      app('b'),
      app('t', { tipo: 'tesouro_selic', pct_cdi: 0 }),
      app('p', { tipo: 'poupanca', pct_cdi: 0 }),
    ],
    { taxas: { b: { pct: 50, em: HOJE } } },
  )
  expect(falta).toMatchObject({ pct: null, porDia: null, informada: false })
  expect(cadastro).toMatchObject({ pct: 100, informada: false })
  expect(tesouro.pct).toBe(100)
  expect(poupanca.porDia).toBeGreaterThan(0)
  expect(rendeQuanto({ tipo: 'cdb', pct_cdi: 0 })).toBe('falta a taxa no cadastro')
})

it('a taxa informada e o zero confirmado contam; a conta corrente também', () => {
  const regra = { taxas: { a: { pct: 90, em: HOJE }, z: { pct: 0, em: HOJE } } }
  const l = lista([app('a', { pct_cdi: 0 }), app('z', { pct_cdi: 0 }), app('f', { pct_cdi: 0 })], regra, 5000)
  expect(l.map(x => [x.id, x.pct])).toEqual([
    ['a', 90],
    ['z', 0],
    ['f', null],
    [ID_DA_CONTA, null],
  ])
  expect(resumoDoAplicado(l)).toMatchObject({ rendendo: 10000, falta: 15000, naoRende: 10000 })
})

it('por mês: a mesma conta, já sem imposto, que o Guardado usa', () => {
  const [a, isenta] = lista([app('a'), app('l', { tipo: 'lci_lca', ir_faixa: 0 })])
  for (const [x, tipo] of [
    [a, 'cdb'],
    [isenta, 'lci_lca'],
  ] as const) {
    const guardado = rendeNoMesEstimado({ cdi_usado: CDI, aplicacoes: [app('g', { tipo, ir_faixa: x.imposto })] })
    expect(rendePorMes(x, x.porDia!)).toBeCloseTo(guardado, 2)
  }
  expect(rendePorMes(isenta, isenta.porDia!)).toBeGreaterThan(rendePorMes(a, a.porDia!))
})

it('o plano dá o dia da aplicação e se há imposto', () => {
  const [x] = dinheirosAplicados({
    guardado: { cdi_usado: CDI, aplicacoes: [app('a')] },
    doPlano: [{ id: 'a', isenta: true, aplicada_em: '2026-12-13' }],
    saldoDaConta: null,
    regra: lerRegra({}),
    hoje: HOJE,
  })
  expect(x).toMatchObject({ isento: true, imposto: 0, dias: 10 })
})

it('sem a taxa dos bancos do dia, usa a última conhecida e diz que não chegou', () => {
  expect(taxaDosBancos({ cdi_usado: undefined as never })).toMatchObject({ dia: CDI_DIA_PADRAO, chegou: false })
  expect(taxaDosBancos({ cdi_usado: CDI }).chegou).toBe(true)
})

const outro = (mais: Partial<OutroInvestimento>): OutroInvestimento => ({
  unidade: 'cdi',
  taxa: 100,
  isento: false,
  dias: 365,
  ...mais,
})

it('compara já sem imposto: melhor, pior e o ponto de empate', () => {
  const [x] = lista([app('a')])
  const hoje = { ...x, porDia: x.porDia! }
  expect(comparar(10000, hoje, outro({ taxa: 120 }), BANCO).diferenca).toBeGreaterThan(0)
  expect(comparar(10000, hoje, outro({ taxa: 80 }), BANCO).diferenca).toBeLessThan(0)
  expect(comparar(10000, hoje, outro({ taxa: 100 }), BANCO).diferenca).toBe(0)
  // 1 ano a 13,65%, menos 17,5% de imposto: 1.126,13
  expect(comparar(10000, hoje, outro({ taxa: 100 }), BANCO).fica).toBeCloseTo(1126.13, 0)
  // sem imposto, 90% da taxa rende mais que 100% com imposto
  expect(comparar(10000, hoje, outro({ taxa: 90, isento: true }), BANCO).diferenca).toBeGreaterThan(0)
  for (const unidade of ['cdi', 'ano'] as const) {
    const { empate } = comparar(10000, hoje, outro({ unidade, taxa: 5 }), BANCO)
    expect(Math.abs(comparar(10000, hoje, outro({ unidade, taxa: empate }), BANCO).diferenca)).toBeLessThan(0.02)
  }
})

it('o imposto do outro recomeça: a mesma taxa rende menos do que um dinheiro antigo', () => {
  const [x] = lista([app('a', { ir_faixa: 15 })])
  const c = comparar(10000, { ...x, porDia: x.porDia! }, outro({}), BANCO)
  expect(x.dias).toBeGreaterThan(720)
  expect(c.imposto).toBe(17.5)
  expect(c.diferenca).toBeLessThan(0)
  expect(c.empate).toBeGreaterThan(100)
})

it('2029: a troca melhor ajuda, a pior atrapalha menos do que gastar, e o plano não muda', () => {
  const a = e.aplicacoes.find(y => y.saldo >= 500000)!
  const antes = JSON.stringify(e)
  const x = { id: a.id, isento: false, dias: 0, porDia: BANCO }
  const troca = (taxa: number) => efeitoDaTroca(e, 5000, x, outro({ taxa }), BANCO)!
  expect(troca(130)).toBeGreaterThan(0)
  expect(troca(100)).toBeCloseTo(0, 1)
  expect(troca(50)).toBeLessThan(0)
  expect(troca(50)).toBeGreaterThan(efeitoNoPlano(e, { agora: -5000 })!)
  expect(efeitoDaTroca(e, 5000, { ...x, id: ID_DA_CONTA }, outro({ taxa: 130 }), BANCO)!).toBeGreaterThan(0)
  expect(JSON.stringify(e)).toBe(antes)
})

it('o que veio estragado da config fica de fora; guardar e desfazer voltam ao começo', () => {
  expect(lerRegra(null)).toEqual({ taxas: {}, entendi: {} })
  expect(lerRegra({ taxas: { a: { pct: 999 }, b: 3, c: { pct: '1' } }, entendi: { m: 1 } })).toEqual({
    taxas: {},
    entendi: {},
  })
  const zero = lerRegra({})
  const um = comEntendi(comTaxa(zero, 'a', 100, HOJE), 'm', HOJE)
  expect(um).toEqual({ taxas: { a: { pct: 100, em: HOJE } }, entendi: { m: HOJE } })
  expect(comEntendi(comTaxa(um, 'a', null, HOJE), 'm', null)).toEqual(zero)
})

it('taxa digitada: vírgula vale, vazio falta e absurdo não passa', () => {
  expect([lerTaxa('100'), lerTaxa('102,5%'), lerTaxa('0'), lerTaxa(' ')]).toEqual([100, 102.5, 0, null])
  for (const ruim of ['301', '-1', 'abc', '1,2,3']) expect(lerTaxa(ruim)).toBeNaN()
  expect(lerTaxa('101', 100)).toBeNaN()
})
