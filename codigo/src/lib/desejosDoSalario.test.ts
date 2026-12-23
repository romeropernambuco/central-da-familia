import { describe, expect, it } from 'vitest'
import { cabemNoLimite, fraseDoSalario, lerQuemPaga, semDesejosDoSalario, type DesejoDoMes } from './desejosDoSalario'
import type { FuturoBanco } from './futuroReceitas'

const d = (id: string, centavos: number, extra: Partial<DesejoDoMes> = {}): DesejoDoMes => ({
  id,
  dono: 'ana',
  centavos,
  mes: '2027-02',
  volta_de: 'nada',
  situacao: 'pensando',
  ...extra,
})
const salario = (...ids: string[]) => Object.fromEntries(ids.map(i => [i, 'salario' as const]))

describe('quem paga o desejo', () => {
  it('só lê as 2 respostas; o resto segue da família', () => {
    expect(lerQuemPaga({ a: 'salario', b: 'familia', c: 'outro', d: 1 })).toEqual({ a: 'salario', b: 'familia' })
    expect(lerQuemPaga(null)).toEqual({})
    expect(lerQuemPaga(['salario'])).toEqual({})
  })
  it('sem escolha, nada sai da conta', () => {
    expect(cabemNoLimite([d('a', 60_000)], {}, { ana: 100_000 }).size).toBe(0)
  })
  it('cabe até o limite exato e não passa 1 centavo', () => {
    expect([...cabemNoLimite([d('a', 100_000)], salario('a'), { ana: 100_000 })]).toEqual(['a'])
    expect(cabemNoLimite([d('a', 100_001)], salario('a'), { ana: 100_000 }).size).toBe(0)
  })
  it('soma os do mesmo dono no mesmo mês, do menor para o maior', () => {
    const lista = [d('g', 70_000), d('p', 40_000)]
    expect([...cabemNoLimite(lista, salario('g', 'p'), { ana: 100_000 })]).toEqual(['p'])
    expect(
      cabemNoLimite([lista[0], d('p', 40_000, { mes: '2027-03' })], salario('g', 'p'), { ana: 100_000 }).size,
    ).toBe(2)
    expect(
      cabemNoLimite([lista[0], d('p', 40_000, { dono: 'bia' })], salario('g', 'p'), { ana: 100_000, bia: 50_000 }).size,
    ).toBe(2)
  })
  it('com dinheiro de volta, feito, desisti ou sem limite conhecido, não sai', () => {
    const todos = salario('a')
    expect(cabemNoLimite([d('a', 1, { volta_de: 'venda' })], todos, { ana: 100 }).size).toBe(0)
    expect(cabemNoLimite([d('a', 1, { situacao: 'feito' })], todos, { ana: 100 }).size).toBe(0)
    expect(cabemNoLimite([d('a', 1, { situacao: 'desisti' })], todos, { ana: 100 }).size).toBe(0)
    expect(cabemNoLimite([d('a', 1)], todos, {}).size).toBe(0)
  })
})

describe('os dados de 2029', () => {
  const linha = (id: string, valor_centavos: number) => ({
    id,
    dono_membro: 'ana',
    valor_centavos,
    mes: '2027-02-01',
    volta_de: 'nada' as const,
    volta_centavos: 0,
    volta_mes: null,
    antecipado_centavos: null,
    volta_certa: false,
    situacao: 'pensando' as const,
  })
  const j = {
    limites_mes: [{ envelope_id: 'env-ana', limite_centavos: 100_000 }],
    desejos: [linha('tenis', 60_000), linha('viagem', 1_200_000)],
  } as unknown as FuturoBanco
  const ids = (x: FuturoBanco) => x.desejos.map(y => y.id)

  it('tira só o do salário que cabe no limite e não mexe no original', () => {
    expect(ids(semDesejosDoSalario(j, salario('tenis', 'viagem'), { ana: 'env-ana' }))).toEqual(['viagem'])
    expect(ids(j)).toEqual(['tenis', 'viagem'])
  })
  it('sem escolha ou sem saber o limite, tudo continua na conta', () => {
    expect(semDesejosDoSalario(j, {}, { ana: 'env-ana' })).toBe(j)
    expect(semDesejosDoSalario(j, salario('tenis'), {})).toBe(j)
    expect(semDesejosDoSalario(j, salario('tenis'), { ana: null })).toBe(j)
  })
})

it('as frases dizem se cabe, se passa e o que falta', () => {
  expect(fraseDoSalario({ valor: 600, limite: 1000, cabe: true })).toMatch(
    /^Cabe no limite .*Não desconta de novo em 2029\.$/,
  )
  expect(fraseDoSalario({ valor: 600, limite: 1000, cabe: true, sobra: 200 })).toMatch(/Neste mês só sobram R\$\s?200/)
  expect(fraseDoSalario({ valor: 1200, limite: 1000, cabe: false })).toMatch(/continua na conta de 2029/)
  expect(fraseDoSalario({ valor: 600, limite: 0, cabe: false })).toMatch(/^Falta informar o limite/)
})
