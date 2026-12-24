import { describe, expect, it } from 'vitest'
import type { RecebimentoTela } from '../api/tipos'
import { mapaDaConta, type Parte } from './mapaCarteira'
import {
  comDecisao,
  comMudanca,
  decisaoDe,
  entradasDoMes,
  gastoAMais,
  linhasDaCarteira,
  mexer,
  pedidoDoMes,
  somaDosDestinos,
  totaisDaCarteira,
  type Combinado,
  type Decisoes,
  type EntradaDoMes,
  type PedidoDoMes,
  type Sugestao,
} from './sugestaoCarteira'

// Família inventada, em 23/12/2026.
const HOJE = '2026-12-23'
const entrada = (id: string, valor: number, data = HOJE): EntradaDoMes => ({ id, nome: id, data, valor, extra: false })
const PEDIDO: PedidoDoMes = {
  contas: 10000,
  salarios: [
    { id: 'ana', nome: 'Ana', valor: 4000 },
    { id: 'bruno', nome: 'Bruno', valor: 3000 },
  ],
  livre: 5000,
  falta: 0,
}
const ok = (sug: Sugestao, mais: Partial<Combinado> = {}): Combinado => ({
  s: 'ok',
  contas: sug.contas,
  salarios: sug.salarios,
  guarda: sug.guarda,
  sobra: sug.sobra,
  sug,
  modo: 'mes',
  em: HOJE,
  ...mais,
})
const linhas = (es: EntradaDoMes[], cru: unknown = {}, pedido = PEDIDO, conferido: string | null = HOJE) =>
  linhasDaCarteira(es, pedido, cru, conferido)

describe('a sugestão', () => {
  it('segue a ordem contas, salário de cada um e guardar', () => {
    const [l] = linhas([entrada('a', 20000)])
    expect(l.destinos).toMatchObject({ contas: 10000, salarios: { ana: 4000, bruno: 3000 }, guarda: 3000, sobra: 0 })
  })

  it('a soma dos destinos é sempre o que entrou, com centavos e com qualquer valor', () => {
    for (const livre of [null, 0, 1234.56, 50000])
      for (const valor of [0.01, 99.99, 10000.01, 17333.33, 90000]) {
        const es = [entrada('a', valor), entrada('b', 5000.55)]
        for (const l of linhas(es, {}, { ...PEDIDO, livre })) expect(somaDosDestinos(l.destinos)).toBe(l.entrada.valor)
      }
  })

  it('nunca sugere guardar mais do que está livre, somando todas as entradas', () => {
    const ls = linhas([entrada('a', 20000), entrada('b', 9000)])
    expect(ls.map(l => l.destinos.guarda)).toEqual([3000, 2000])
    expect(ls[1].destinos.sobra).toBe(7000)
    expect(totaisDaCarteira(ls).guarda).toBe(PEDIDO.livre)
  })

  it('sem o saldo da conta, não promete nada para guardar', () => {
    const [l] = linhas([entrada('a', 20000)], {}, { ...PEDIDO, livre: null, falta: null })
    expect(l.destinos).toMatchObject({ guarda: 0, sobra: 3000, bolsa: 'sem-saldo' })
  })

  it('"Agora não" fica sem destino e deixa o lugar para o próximo dinheiro', () => {
    const ls = linhas([entrada('a', 20000), entrada('b', 20000)], { a: { s: 'depois', em: HOJE } })
    expect(ls[0].situacao).toBe('depois')
    expect(ls[1].destinos.contas).toBe(10000)
    expect(totaisDaCarteira(ls)).toMatchObject({ entrou: 40000, contas: 10000, guarda: 3000, sobra: 20000 })
  })
})

describe('o que foi confirmado', () => {
  const [a] = linhas([entrada('a', 20000)])

  it('continua ocupando o livre até o casal guardar e conferir o saldo de novo', () => {
    const es = [entrada('a', 20000), entrada('b', 9000)]
    const guarda = (d: Combinado, conferido: string) => linhas(es, { a: d }, PEDIDO, conferido)[1].destinos.guarda
    expect(guarda(ok(a.sug), HOJE)).toBe(2000)
    expect(guarda(ok(a.sug, { feito: HOJE }), HOJE)).toBe(2000)
    expect(guarda(ok(a.sug, { feito: '2026-12-22' }), HOJE)).toBe(5000)
    expect(totaisDaCarteira(linhas(es, { a: ok(a.sug, { feito: HOJE }) })).guardaPorFazer).toBe(2000)
  })

  it('salário que o casal diminuiu não é completado pelo dinheiro seguinte', () => {
    const menor = comMudanca(a.sug, { contas: 10000, salarios: { ana: 1000, bruno: 3000 } })!
    const ls = linhas([entrada('a', 20000), entrada('b', 1000)], { a: ok(a.sug, menor) })
    expect(ls[0].destinos.guarda).toBe(6000)
    expect(ls[1].destinos.salarios).toEqual({ ana: 0, bruno: 0 })
  })

  it('se o valor do dinheiro foi corrigido, ou a decisão veio estragada, volta a sugerir', () => {
    const e = entrada('a', 20000)
    expect(decisaoDe({ a: ok(a.sug) }, e)?.s).toBe('ok')
    expect(decisaoDe({ a: ok(a.sug) }, { ...e, valor: 21000 })).toBeNull()
    for (const d of [null, 7, {}, { s: 'ok', em: HOJE }, ok(a.sug, { guarda: -1 }), ok(a.sug, { guarda: NaN })])
      expect(decisaoDe({ a: d }, e)).toBeNull()
    expect(decisaoDe('estragado', e)).toBeNull()
  })

  it('gravar troca só esta entrada e tira as decisões de outro mês', () => {
    const velhas: Decisoes = { velha: { s: 'depois', em: '2026-11-30' }, b: { s: 'depois', em: HOJE } }
    const novas = comDecisao(velhas, 'a', ok(a.sug), '2026-12')
    expect(Object.keys(novas).sort()).toEqual(['a', 'b'])
    expect(Object.keys(comDecisao(novas, 'a', null, '2026-12'))).toEqual(['b'])
  })
})

describe('mudar', () => {
  const [{ sug }] = linhas([entrada('a', 20000)])

  it('salário maior sai do que seria guardado, e a soma não muda', () => {
    const d = mexer(sug, sug, 'ana', 1, 500)!
    expect(d).toMatchObject({ salarios: { ana: 4500, bruno: 3000 }, guarda: 2500, sobra: 0 })
    expect(somaDosDestinos(d)).toBe(20000)
    expect(gastoAMais(d, sug)).toBe(500)
  })

  it('salário menor vira guardado; conta menor não vira economia', () => {
    expect(mexer(sug, sug, 'ana', -1, 500)).toMatchObject({ guarda: 3500, sobra: 0 })
    const conta = mexer(sug, sug, 'contas', -1, 500)!
    expect(conta).toMatchObject({ contas: 9500, guarda: 3000, sobra: 500 })
    expect(gastoAMais(conta, sug)).toBe(0)
  })

  it('para quando acaba o que guardar, e nada fica negativo', () => {
    let d = mexer(sug, sug, 'ana', 1, 500)!
    let toques = 1
    for (let n = mexer(d, sug, 'ana', 1, 500); n; n = mexer(d, sug, 'ana', 1, 500)) {
      d = n
      toques++
    }
    expect(toques).toBe(6)
    expect(d.guarda).toBe(0)
    let m = mexer(sug, sug, 'bruno', -1, 700)!
    for (let n = mexer(m, sug, 'bruno', -1, 700); n; n = mexer(m, sug, 'bruno', -1, 700)) m = n
    expect(m.salarios.bruno).toBe(0)
    expect(somaDosDestinos(m)).toBe(20000)
  })

  it('menos e depois mais volta à sugestão, mesmo com valor quebrado', () => {
    const [{ sug: s }] = linhas([entrada('a', 10200.5)])
    expect(s.salarios.ana).toBe(200.5)
    const menor = mexer(s, s, 'ana', -1, 500)!
    expect(menor.salarios.ana).toBe(0)
    expect(mexer(menor, s, 'ana', 1, 500)!.salarios.ana).toBe(200.5)
  })

  it('se falta dinheiro para as contas, não dá para aumentar nada', () => {
    const [{ sug: s }] = linhas([entrada('a', 12000)], {}, { ...PEDIDO, livre: 0, falta: 900 })
    expect(mexer(s, s, 'bruno', 1, 500)).toBeNull()
  })
})

describe('o que o mês ainda pede', () => {
  const env = (id: string, livre: number, mais = {}) => ({
    id,
    nome: id,
    livre,
    casa: false,
    dono: id,
    dono_id: id,
    dono_papel: 'casal' as const,
    ...mais,
  })
  const envelopes = [
    env('ana', 4000),
    env('bruno', 3000),
    env('bia', 300, { dono_papel: 'pessoa' }),
    env('casa', 1000, { casa: true, dono: null, dono_id: null, dono_papel: null }),
  ]
  const partes: Parte[] = [
    { id: 'faturas', valor: 7000, itens: [] },
    { id: 'contas', valor: 500, itens: [] },
    { id: 'dia', valor: 5000, itens: [] },
    { id: 'viagens', valor: 200, itens: [] },
  ]

  it('salário é o limite de cada um do casal; o resto é conta; nada é contado duas vezes', () => {
    const mapa = mapaDaConta(20000, partes)
    const p = pedidoDoMes(partes, envelopes, mapa)
    expect(p.contas).toBe(9000)
    expect(p.salarios.map(s => s.valor)).toEqual([4000, 3000])
    // o mapa vê só o limite de quem olha (livre 7.300); aqui entra também o salário do outro
    expect(p.livre).toBe(4000)
    expect(p.livre!).toBeLessThanOrEqual(mapa.livre)
    expect(p.falta).toBe(0)
  })

  it('o livre nunca passa do mapa, e o que falta aparece', () => {
    expect(pedidoDoMes(partes, [], mapaDaConta(20000, partes)).livre).toBe(7300)
    expect(pedidoDoMes(partes, envelopes, mapaDaConta(10000, partes))).toMatchObject({ livre: 0, falta: 6000 })
    expect(pedidoDoMes(partes, envelopes, null)).toMatchObject({ livre: null, falta: null })
  })
})

describe('o que entrou no mês', () => {
  const rec = (id: string, mais: Partial<RecebimentoTela>): RecebimentoTela => ({
    id,
    dono_membro: '',
    dono_nome: '',
    descricao: id,
    valor: 1000,
    mes_previsto: '2026-12',
    mes_novo: null,
    tipo: 'salario',
    certo: true,
    recebido_em: null,
    valor_recebido: null,
    meu: true,
    ...mais,
  })
  const vazio = { recebimentos: [], fontes: {}, controle: {}, anotadas: [], caderno: {}, apelidos: {} }

  it('junta recebimentos, aluguel e dinheiro anotado; o que não chegou fica de fora', () => {
    const r = entradasDoMes('2026-12', HOJE, {
      ...vazio,
      recebimentos: [
        rec('salario', { recebido_em: '2026-12-05', valor_recebido: 900 }),
        rec('retorno', { recebido_em: '2026-12-20', tipo: 'retorno' }),
        rec('ainda nao', {}),
        rec('mes passado', { recebido_em: '2026-11-30' }),
      ],
      controle: { fixo: { recebidas: { '2026-12': { valor: 1 } } } } as never,
      caderno: {
        im1: { dia_vencimento: 4, recebimentos: [{ mes: '2026-12', data: '2026-12-04', valor: 3000 }], despesas: [] },
      },
      apelidos: { im1: 'Sala' },
      anotadas: [
        { id: 'x', data: '2026-12-11', valor: 300, de: 'Reembolso', destino: 'na conta' },
        { id: 'y', data: '2026-12-12', valor: 50, de: 'Vaquinha', destino: 'gasto combinado' },
        { id: 'z', data: '2026-12-30', valor: 70, de: 'Futuro', destino: 'na conta' },
      ],
    })
    expect(r.lista.map(e => [e.nome, e.valor, e.extra])).toEqual([
      ['Aluguel: Sala', 3000, false],
      ['salario', 900, false],
      ['Reembolso', 300, true],
      ['retorno', 1000, true],
    ])
    expect(r.jaTemDestino).toBe(50)
  })

  it('recebimento repetido vem do controle, em centavos, sem contar a mesma vez duas vezes', () => {
    const r = entradasDoMes('2026-12', HOJE, {
      ...vazio,
      recebimentos: [rec('fixo', { recebido_em: '2026-12-01' })],
      controle: {
        fixo: {
          recebidas: {
            '2026-12': { valor: 100000, data: '2026-12-01' },
            '2027-01': { valor: 120050, data: '2026-12-22' },
          },
        },
      } as never,
    })
    expect(r.lista.map(e => e.valor)).toEqual([1000, 1200.5])
    expect(new Set(r.lista.map(e => e.id)).size).toBe(2)
  })

  it('sem nada anotado, a lista fica vazia', () => {
    expect(entradasDoMes('2026-12', HOJE, vazio)).toEqual({ lista: [], jaTemDestino: 0 })
  })
})
