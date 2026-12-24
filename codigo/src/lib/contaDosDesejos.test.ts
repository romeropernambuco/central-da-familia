import { describe, expect, it, vi } from 'vitest'
import { comAMudanca, contaDosDesejos, planoComALista } from './contaDosDesejos'
import { juntarEdicao, soOQueMudou } from './edicaoDoDesejo'
import { faltaEm2029 } from './efeitoDoDesejo'
import { futuro, type Desejo, type FuturoEntrada } from './futuro'

vi.mock('./futuro', async original => {
  const m = await original<typeof import('./futuro')>()
  return { ...m, futuro: vi.fn(m.futuro) }
})

// Família inventada: R$ 100.000 guardados e limite de R$ 1.000 por mês para a pessoa "m".
const base: FuturoEntrada = {
  hoje: '2026-12-23',
  saldo_caixa: 10_000_000,
  aplicacoes: [],
  recebimentos: [],
  compromissos: [],
  dividas: [],
  desvios: [],
  desejos: [],
  imoveis: [],
  parametros: {
    mes_base: '2026-12',
    virada: '2029-01',
    gasto_2029_hoje: 100_000,
    renda_certa_2029: 0,
    margem: '0.10',
    taxa_real_trabalho: '0.04',
    taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
    ipca_ano: { 2026: '0', 2027: '0', 2028: '0' },
    aliq_proj: '0.225',
    piso_meses: 1,
    teto_mes: 100_000,
    mes_reajuste: 1,
  },
}
const d = (id: string, valor: number, extra: Partial<Desejo> = {}): Desejo => ({
  id,
  dono: 'm',
  valor,
  mes: '2027-05',
  volta_de: 'nada',
  volta: 0,
  volta_mes: null,
  antecipado: null,
  volta_certa: false,
  situacao: 'pensando',
  ...extra,
})
const limites = { m: 100_000 }
const ids = (e: FuturoEntrada) => e.desejos.map(x => x.id)

describe('a lista inteira por cima do plano', () => {
  it('tira feito, desisti e o que cabe no limite do salário', () => {
    const lista = [d('a', 50_000), d('b', 1, { situacao: 'feito' }), d('c', 1, { situacao: 'desisti' }), d('e', 90_000)]
    expect(ids(planoComALista(base, lista, { e: 'salario' }, limites))).toEqual(['a'])
    // sem saber o limite, o desejo do salário continua na conta
    expect(ids(planoComALista(base, lista, { e: 'salario' }, {}))).toEqual(['a', 'e'])
  })

  it('o mesmo plano roda o motor uma vez só, por mais que a tela pergunte', () => {
    const lista = [d('a', 50_000), d('b', 60_000)]
    const c = contaDosDesejos(base, lista, {}, limites)
    vi.mocked(futuro).mockClear()
    for (let i = 0; i < 5; i++) c.comparar(lista, comAMudanca(lista, 'a', { apagar: true }))
    c.comparar(lista, comAMudanca(lista, 'b', { apagar: true }))
    expect(futuro).toHaveBeenCalledTimes(3)
  })

  it('um desejo novo do salário que tira outro de dentro do limite piora 2029, e a conta mostra', () => {
    const lista = [d('grande', 90_000)]
    const quem = { grande: 'salario' as const }
    const c = contaDosDesejos(base, lista, quem, limites)
    const e = c.comparar(lista, [...lista, d('novo', 20_000)], { ...quem, novo: 'salario' })!
    expect(e.antes).toBe(faltaEm2029(base))
    expect(e.depois).toBeGreaterThan(e.antes)
  })

  it('desistir do pequeno faz o grande caber de novo e melhora 2029', () => {
    const lista = [d('grande', 90_000), d('pequeno', 20_000)]
    const c = contaDosDesejos(base, lista, { grande: 'salario', pequeno: 'salario' }, limites)
    const e = c.comparar(lista, comAMudanca(lista, 'pequeno', { situacao: 'desisti' }))!
    expect(e.depois).toBeLessThan(e.antes)
    expect(e.depois).toBe(faltaEm2029(base))
  })

  it('mudar mexe só no desejo pedido; tirar da lista o que já saiu não muda 2029', () => {
    const lista = [d('a', 500_000), d('b', 300_000, { situacao: 'feito' })]
    expect(comAMudanca(lista, 'a', { mes: '2027-10' }).map(x => x.mes)).toEqual(['2027-10', '2027-05'])
    const e = contaDosDesejos(base, lista, {}, limites).comparar(lista, comAMudanca(lista, 'b', { apagar: true }))!
    expect(e.antes).toBe(e.depois)
  })
})

describe('editar manda só o que a pessoa mudou', () => {
  const antes = {
    nome: 'Sofá',
    valor: 2000,
    mes: '2027-05',
    volta_de: 'nada' as const,
    volta: 0,
    volta_mes: null,
    antecipado: null,
    volta_certa: false,
  }
  it('nome, valor e mês vão separados; os campos da volta vão juntos', () => {
    expect(soOQueMudou(antes, { ...antes, volta_certa: true })).toEqual({})
    expect(soOQueMudou(antes, { ...antes, nome: ' Sofá novo ' })).toEqual({ nome: 'Sofá novo' })
    const venda = { ...antes, volta_de: 'venda' as const, volta: 500, volta_mes: '2027-08', volta_certa: true }
    expect(soOQueMudou(antes, venda)).toEqual({
      volta_de: 'venda',
      volta: 500,
      volta_mes: '2027-08',
      antecipado: null,
      volta_certa: true,
    })
  })
  it('o que mudou em outro lugar entra nos campos que a pessoa não mexeu', () => {
    const escrito = { nome: 'Sofá azul', mes: '2027-05' }
    expect(juntarEdicao(escrito, { nome: 'Sofá', mes: '2027-05' }, { nome: 'Sofá', mes: '2027-09' })).toEqual({
      nome: 'Sofá azul',
      mes: '2027-09',
    })
  })
})
