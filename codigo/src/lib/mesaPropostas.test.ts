import { expect, it } from 'vitest'
import type { FuturoEntrada } from './futuro'
import { montarMesa } from './mesaDecisoes'
import { decisaoDaProposta, MAXIMO_NA_TELA, mesaInicial, propostasDoCadastro } from './mesaPropostas'

const imovel = (id: string, extra: object = {}) => ({
  id,
  dono: 'Teste',
  apelido: `Imóvel ${id}`,
  valor: 50_000_000,
  uso: 'parado' as const,
  aluguel_bruto: 0,
  custos_mes: 0,
  vacancia: '0',
  tem_contrato: false,
  contrato_ate: null,
  venda_valor: null,
  venda_mes: null,
  venda_contrato: false,
  ...extra,
})
const desejo = (id: string, extra: object = {}) => ({
  id,
  dono: 'Teste',
  valor: 3_000_000,
  mes: '2027-06',
  volta_de: 'nada' as const,
  volta: 0,
  volta_mes: null,
  antecipado: null,
  volta_certa: false,
  situacao: 'pensando' as const,
  ...extra,
})
function entrada(extra: Partial<FuturoEntrada> = {}): FuturoEntrada {
  return {
    hoje: '2026-12-23',
    saldo_caixa: 100_000_000,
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
      gasto_2029_hoje: 900_000,
      renda_certa_2029: 0,
      margem: '0.10',
      taxa_real_trabalho: '0.04',
      taxa_bruta_ano: { 2026: '0.12', 2027: '0.11', 2028: '0.10' },
      ipca_ano: { 2026: '0.04', 2027: '0.04', 2028: '0.04' },
      aliq_proj: '0.225',
      aliq_renda: '0.15',
      aliq_aluguel: '0.275',
      piso_meses: 6,
      teto_mes: 1_000_000,
      mes_reajuste: 1,
    },
    ...extra,
  }
}
const ids = (e: FuturoEntrada) => propostasDoCadastro(e).map(p => p.id)

it('a casa onde a família mora e o imóvel já vendido não viram decisão', () => {
  const e = entrada({ imoveis: [imovel('A', { uso: 'mora' }), imovel('B', { venda_contrato: true }), imovel('C')] })
  expect(ids(e)).toEqual(['alugar:C', 'vender:C', 'gastar_menos', 'guardar', 'entrada'])
})

it('imóvel com contrato que já conta em 2029 só oferece a venda', () => {
  const e = entrada({ imoveis: [imovel('A', { uso: 'aluga', tem_contrato: true, contrato_ate: '2029-12' })] })
  expect(ids(e)).toContain('vender:A')
  expect(ids(e)).not.toContain('alugar:A')
})

it('valor que falta no cadastro fica sem número e não entra na conta', () => {
  const p = propostasDoCadastro(entrada({ imoveis: [imovel('A')] })).find(x => x.id === 'alugar:A')!
  expect(p.valor).toBeNull()
  expect(decisaoDaProposta(p, p.valor, p.mes)).toBeNull()
  expect(decisaoDaProposta(p, 200_000, p.mes)).toMatchObject({ imovel: 'A', aluguel: 200_000, mes: '2027-03' })
})

it('compra sugere adiar um ano; feita, abandonada ou de 2029 em diante não aparece', () => {
  const e = entrada({
    desejos: [
      desejo('a'),
      desejo('b', { situacao: 'feito' }),
      desejo('c', { situacao: 'desisti' }),
      desejo('d', { mes: '2029-03' }),
      desejo('e', { volta_de: 'contrato' }),
      desejo('f', { mes: '2028-12' }),
    ],
  })
  const p = propostasDoCadastro(e, { a: 'Sofá fictício' })
  expect(p.filter(x => x.alvo.startsWith('desejo:')).map(x => x.id)).toEqual([
    'adiar:a',
    'desistir:a',
    'desistir:e',
    'desistir:f',
  ])
  expect(p[0]).toMatchObject({ nome: 'Sofá fictício', mes: '2028-06' })
  expect(p[0].meses[0]).toBe('2027-07')
  expect(p.find(x => x.id === 'desistir:e')!.nome).toBe('compra de jun/27')
})

it('a Mesa abre com até 6, uma por coisa, as prontas primeiro', () => {
  const e = entrada({
    imoveis: [imovel('A'), imovel('B', { uso: 'vende', venda_valor: 40_000_000, venda_mes: '2028-05' })],
    desejos: [desejo('a'), desejo('b', { valor: 9_000_000 }), desejo('c')],
  })
  const mesa = mesaInicial(propostasDoCadastro(e))
  expect(mesa).toEqual(['vender:B', 'adiar:b', 'adiar:a', 'adiar:c', 'gastar_menos', 'guardar'])
  expect(mesa).toHaveLength(MAXIMO_NA_TELA)
})

it('tudo que a Mesa sugere pronto é aceito pela conta', () => {
  const e = entrada({
    imoveis: [
      imovel('A', { uso: 'aluga', aluguel_bruto: 300_000 }),
      imovel('B', { uso: 'vende', venda_valor: 40_000_000, venda_mes: '2025-01' }),
    ],
    desejos: [desejo('a'), desejo('b', { mes: '2026-11' }), desejo('c', { mes: '2028-11' })],
  })
  const prontas = propostasDoCadastro(e).flatMap(p => decisaoDaProposta(p, p.valor, p.mes) ?? [])
  expect(prontas.map(d => d.id).sort()).toEqual(
    ['alugar:A', 'vender:A', 'vender:B', ...['a', 'b', 'c'].flatMap(x => [`adiar:${x}`, `desistir:${x}`])].sort(),
  )
  for (const d of prontas) expect(montarMesa(e, [d], [d.id]).decisoes[0], d.id).toMatchObject({ erro: null })
})

it('depois da virada não há decisão para comparar', () => {
  expect(propostasDoCadastro(entrada({ hoje: '2029-01-10', imoveis: [imovel('A')] }))).toEqual([])
})
