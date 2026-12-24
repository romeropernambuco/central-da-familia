import { beforeAll, expect, it } from 'vitest'
import { apiExemplo } from '../api/exemplo'
import type { Negocio } from './dinheiroNaRua'
import type { FuturoEntrada } from './futuro'
import { entradaDoCenario } from './futuroReceitas'
import { perdeEm2029 } from './mapaCarteira'
import { dinheiroFora, efeitoDaVolta, efeitoDeGuardarTodoMes, efeitoNoPlano, rumoDaCarteira } from './tudoQueRende'

const HOJE = '2026-12-23'
let e: FuturoEntrada
beforeAll(async () => {
  const fid = (await apiExemplo.sessao())!.familias[0].id
  e = entradaDoCenario(await apiExemplo.futuroEntradas!(fid), 'garantido')!
})

const negocio = (id: string, mais: Partial<Negocio>): Negocio => ({
  id,
  nome: id,
  tipo: 'emprestimo',
  minha_parte: 100,
  prazo: '2027-06-10',
  volta_prevista: null,
  movimentos: [{ id: `${id}1`, data: '2026-10-01', tipo: 'pus', valor: 20000 }],
  encerrado_em: null,
  criado_em: '2026-10-01',
  ...mais,
})

it('gastar a mais piora 2029, todo mês piora mais que uma vez só, e gastar a menos melhora', () => {
  const vez = efeitoNoPlano(e, { agora: -500 })!
  const mes = efeitoNoPlano(e, { agora: -500, porMes: 500 })!
  expect(vez).toBeLessThan(0)
  expect(mes).toBeLessThan(vez)
  expect(efeitoNoPlano(e, { agora: 500, porMes: -500 })!).toBeGreaterThan(0)
  expect(efeitoNoPlano(e, {})).toBe(0)
})

it('uma vez só dá o mesmo que a simulação de compra que a Carteira já tinha', () => {
  expect(efeitoNoPlano(e, { agora: -5000 })!).toBeCloseTo(-perdeEm2029(e, 5000)! / 100, 0)
})

it('guardar todo mês melhora 2029, e o plano original não é alterado', () => {
  const antes = JSON.stringify(e)
  expect(efeitoDeGuardarTodoMes(e, 1000)!).toBeGreaterThan(0)
  expect(efeitoDaVolta(e, [{ mes: '2027-06', valor: 20000 }])!).toBeGreaterThan(0)
  expect(efeitoDaVolta(e, [])).toBeNull()
  expect(JSON.stringify(e)).toBe(antes)
})

it('aluguel só conta em 2029 se o motor diz que conta', () => {
  const r = rumoDaCarteira(e)
  expect(r.alugueis.length).toBeGreaterThan(0)
  const conta = r.alugueis.filter(a => a.conta).reduce((s, a) => s + a.liquido, 0)
  expect(conta > 0).toBe(r.dosAlugueis > 0)
  expect(r.renda).toBeCloseTo(r.dasAplicacoes + r.dosAlugueis + r.rendaCerta, 0)
})

it('emprestado fica fora até voltar; sem empréstimo anotado é "não sei", não zero', () => {
  const f = dinheiroFora([negocio('a', {}), negocio('obra', { tipo: 'outro' as Negocio['tipo'] })], [], HOJE)
  expect(f).toMatchObject({ emprestado: 20000, emNegocios: 20000, retorno: null })
  expect(f.voltas).toEqual([{ mes: '2027-06', valor: 20000 }])
  expect(dinheiroFora([], [], HOJE)).toEqual({ emprestado: null, emNegocios: 0, retorno: null, voltas: [] })
})

it('retorno anotado no negócio e em Recebimentos é o mesmo dinheiro', () => {
  const n = negocio('obra', {
    tipo: 'outro' as Negocio['tipo'],
    movimentos: [
      { id: '1', data: '2026-10-01', tipo: 'pus', valor: 20000 },
      { id: '2', data: '2026-12-10', tipo: 'voltou', valor: 5000 },
    ],
  })
  const rec = (valor: number) => ({
    tipo: 'retorno' as const,
    recebido_em: '2026-12-10',
    valor,
    valor_recebido: null,
  })
  expect(dinheiroFora([n], [rec(5000)], HOJE).retorno).toBe(5000)
  expect(dinheiroFora([n], [rec(5000), rec(700)], HOJE).retorno).toBe(5700)
})
