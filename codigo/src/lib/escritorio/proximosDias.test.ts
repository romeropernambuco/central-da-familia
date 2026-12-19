import { expect, it } from 'vitest'
import { proximosDias, quandoTexto } from './proximosDias'
import type { Fatura, FaturaBanco, Lembrete } from '../../api/tipos'

// 19/12: "Próximos dias" só junta o que já existe com data, de hoje até 6 dias depois, sem valor em dinheiro.
const HOJE = '2026-12-19'
const fatura = (o: Partial<Fatura>): Fatura =>
  ({
    cartao_id: 'c1',
    cartao: 'Azul',
    mes: '2026-12',
    vencimento: '2026-12-21',
    total: 1781.5,
    fechada: true,
    ...o,
  }) as Fatura
const lembrete = (o: Partial<Lembrete>): Lembrete =>
  ({
    id: 'l1',
    titulo: 'Revisão do carro',
    detalhe: null,
    quando: '2026-12-23',
    repetir: 'nunca',
    para: 'casal',
    feito_em: null,
    ...o,
  }) as Lembrete
const casa = {
  prestadores: [
    { id: 'p1', nome: 'Maria', servico: 'Faxina', dia: 3, proxima_visita: '2026-12-23', ultima_vez: null },
    { id: 'p2', nome: 'João', servico: 'Piscina', dia: 5, proxima_visita: '2027-01-08', ultima_vez: null },
  ],
  gas: { trocas: [], media_dias: 40, proxima_troca: '2026-12-30', avisar_em: '2026-12-25' },
}

it('junta fatura, lembrete, serviço e gás da semana, em ordem de data, com origem, estado e a aba certa', () => {
  const itens = proximosDias({ faturas: [fatura({})], lembretes: [lembrete({})], casa }, HOJE)
  expect(itens.map(i => [i.data, i.fonte, i.titulo, i.estado, i.href])).toEqual([
    ['2026-12-21', 'Cartões', 'Fatura Azul', 'vence em 2 dias', '#/cartoes?secao=fatura&entidade=c1&periodo=2026-12'],
    ['2026-12-23', 'Lembretes', 'Revisão do carro', 'para em 4 dias', '#/escritorio?aba=lembretes'],
    ['2026-12-23', 'Casa', 'Faxina: Maria', 'visita prevista em 4 dias', '#/casa'],
    ['2026-12-25', 'Casa', 'Gás de cozinha', 'conferir em 6 dias', '#/casa'],
  ])
})

it('nunca mostra valor em dinheiro', () => {
  const txt = JSON.stringify(proximosDias({ faturas: [fatura({})], lembretes: [lembrete({})], casa }, HOJE))
  expect(txt).not.toMatch(/R\$|1781|1\.781/)
})

it('deixa de fora fatura paga, fatura zerada, lembrete feito e o que é antes de hoje ou depois de 7 dias', () => {
  const pagas: FaturaBanco[] = [{ cartao_id: 'c1', mes: '2026-12-01', valor_banco: null, paga_em: '2026-12-18' }]
  const itens = proximosDias(
    {
      faturas: [
        fatura({}),
        fatura({ cartao_id: 'c2', total: 0 }),
        fatura({ cartao_id: 'c3', vencimento: '2026-12-18' }),
      ],
      faturasBanco: pagas,
      lembretes: [lembrete({ feito_em: '2026-12-19T10:00:00Z' }), lembrete({ id: 'l2', quando: '2026-12-26' })],
      casa: { prestadores: casa.prestadores.slice(1), gas: { ...casa.gas, avisar_em: null } },
    },
    HOJE,
  )
  expect(itens).toEqual([])
})

it('fatura ainda aberta diz que está aberta; hoje e amanhã por extenso', () => {
  const [a, b] = proximosDias(
    { faturas: [fatura({ vencimento: HOJE, fechada: false }), fatura({ cartao_id: 'c9', vencimento: '2026-12-20' })] },
    HOJE,
  )
  expect(a.estado).toBe('vence hoje, ainda aberta')
  expect(b.estado).toBe('vence amanhã')
  expect(quandoTexto(HOJE, '2026-12-22')).toBe('em 3 dias')
})

it('fonte que não veio (falhou ou é nula) não quebra', () => {
  expect(proximosDias({ faturas: null, faturasBanco: null, casa: null, lembretes: null }, HOJE)).toEqual([])
})
