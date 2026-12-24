import { expect, it } from 'vitest'
import type { ImovelTela, RecebimentoTela } from '../api/tipos'
import {
  aplicarMudancas,
  aprovar,
  comPlano,
  lerPlano,
  montarPlano,
  mudarDia,
  PLANO_VAZIO,
  prazo,
  tirarOuVoltar,
  type DadosDoPlano,
} from './planoDoMes'

const MES = '2027-02'
const VAZIO: DadosDoPlano = {
  faturas: [],
  faturasBanco: [],
  recebimentos: [],
  imoveis: [],
  caderno: {},
  contasFixas: null,
  contasAno: null,
  rendas: null,
  folha: null,
}
const fatura = { cartao_id: 'k', cartao: 'Azul', mes: MES, vencimento: `${MES}-08`, total: 900, fechada: false }
const recebimento = {
  id: 'r',
  descricao: 'Consultoria',
  valor: 5000,
  mes_previsto: MES,
  mes_novo: null,
  certo: true,
  recebido_em: null,
} as RecebimentoTela
const imovel = { id: 'i', apelido: 'Sala', uso: 'aluga', aluguel: 3000 } as ImovelTela
const CHEIO: DadosDoPlano = {
  ...VAZIO,
  faturas: [fatura],
  recebimentos: [recebimento],
  imoveis: [imovel],
  caderno: { i: { dia_vencimento: 31, recebimentos: [], despesas: [], desde: '2026-11' } },
  contasFixas: [
    { id: 'net', nome: 'Internet', valor: 120, dia: 12 },
    { id: 'luz', nome: 'Luz', valor: 300 },
  ],
  contasAno: [{ id: 'iptu', nome: 'IPTU', valor: 1200, mes: 1, dia: 20, parcelas: 10, pagas: [] }],
  rendas: [
    { id: 's', nome: 'Salário', valor: 7000, dia: 5 },
    { id: 'x', nome: 'Extra', valor: 100, tipo: 'extra' },
  ],
  folha: { pessoas: [{ id: 'p', nome: 'Lia', salario: 1800 }], daePaga: {} },
}

it('monta as tarefas com dia, dono e valor, na ordem dos dias', () => {
  const { tarefas, faltas } = montarPlano(CHEIO, MES)
  expect(tarefas.map(t => [t.dia, t.quem, t.nome, t.valor])).toEqual([
    [5, 'tesoureiro', 'Salário', 7000],
    [5, 'folha', 'Lia', 1800],
    [7, 'folha', '', null],
    [8, 'cartao', 'Azul', 900],
    [12, 'contador', 'Internet', 120],
    [20, 'contador', 'IPTU', 120],
    [28, 'imoveis', 'Sala', 3000], // dia 31 em fevereiro é o último dia
    [28, 'tesoureiro', 'Consultoria', 5000],
  ])
  expect(faltas.map(f => [f.nome, f.lugar])).toEqual([['Luz', 'contador']])
})
it('sem dados: nenhuma tarefa inventada, e diz onde informar', () => {
  const { tarefas, faltas } = montarPlano(VAZIO, MES)
  expect(tarefas).toEqual([])
  expect(faltas.map(f => f.lugar)).toEqual(['contador', 'cartoes', 'recebimentos'])
})
it('o que já foi resolvido não vira tarefa', () => {
  const { tarefas } = montarPlano(
    {
      ...CHEIO,
      faturasBanco: [{ cartao_id: 'k', mes: MES, valor_banco: 950, paga_em: '2027-02-01' }],
      recebimentos: [{ ...recebimento, recebido_em: '2027-01-30' }],
      caderno: { i: { ...CHEIO.caderno.i, recebimentos: [{ mes: MES, data: '2027-01-30', valor: 3000 }] } },
      contasAno: [{ id: 'iptu', nome: 'IPTU', valor: 1200, mes: 2, dia: 20, parcelas: 1, pagas: ['2027'] }],
      folha: { pessoas: [{ id: 'p', nome: 'Lia', salario: 1800 }], daePaga: { [MES]: true } },
    },
    MES,
  )
  expect(tarefas.map(t => t.nome)).toEqual(['Salário', 'Lia', 'Internet'])
})
it('fatura: vale o valor do banco; aberta avisa que vai mudar', () => {
  const da = (d: Partial<DadosDoPlano>) => montarPlano({ ...CHEIO, ...d }, MES).tarefas.find(t => t.id === 'fatura:k')!
  expect(da({}).aberta).toBe(true)
  const banco = da({ faturasBanco: [{ cartao_id: 'k', mes: MES, valor_banco: 950, paga_em: null }] })
  expect([banco.valor, banco.aberta]).toEqual([950, undefined])
})
it('aluguel sem dia confirmado e recebimento incerto não ganham data', () => {
  const { tarefas, faltas } = montarPlano(
    { ...CHEIO, caderno: {}, recebimentos: [{ ...recebimento, certo: false }] },
    MES,
  )
  expect(tarefas.some(t => t.nome === 'Sala' || t.nome === 'Consultoria')).toBe(false)
  expect(faltas.some(f => f.nome === 'Sala' && f.lugar === 'imoveis')).toBe(true)
})
it('aprovar, mudar e tirar: qualquer mudança desfaz a aprovação', () => {
  const { tarefas } = montarPlano(CHEIO, MES)
  const ver = (p: typeof PLANO_VAZIO) => aplicarMudancas(tarefas, p, MES)
  const ok = aprovar(PLANO_VAZIO, ver(PLANO_VAZIO), '2027-01-20')
  expect(ok.aprovado!.tarefas).toHaveLength(8)
  const mudado = mudarDia(ok, 'fatura:k', 10)
  expect(mudado.aprovado).toBeNull()
  expect(ver(mudado).find(t => t.id === 'fatura:k')).toMatchObject({ dia: 10, passaDoLimite: true })
  const sem = tirarOuVoltar(ok, 'guia')
  expect(sem.aprovado).toBeNull()
  expect(ver(sem).find(t => t.id === 'guia')!.fora).toBe(true)
  expect(tirarOuVoltar(sem, 'guia').fora).toEqual({})
})
it('tarefa que surge depois de aprovar aparece como nova', () => {
  const { tarefas } = montarPlano(CHEIO, MES)
  const ok = aprovar(PLANO_VAZIO, aplicarMudancas(tarefas.slice(1), PLANO_VAZIO, MES), '2027-01-20')
  expect(aplicarMudancas(tarefas, ok, MES).filter(t => t.nova)).toHaveLength(1)
})
it('o que fica guardado: só ids e dias, um plano por mês, no máximo 13', () => {
  const p = mudarDia(PLANO_VAZIO, 'fatura:k', 10)
  let cru: unknown = null
  for (let m = 1; m <= 12; m++) cru = comPlano(cru, `2026-${String(m).padStart(2, '0')}`, PLANO_VAZIO)
  cru = comPlano(comPlano(cru, '2027-01', PLANO_VAZIO), MES, p)
  expect(Object.keys(cru as object)).toHaveLength(13)
  expect(lerPlano(JSON.parse(JSON.stringify(cru)), MES)).toEqual(p)
  expect(lerPlano({ [MES]: { dias: { a: 99 }, aprovado: 'sim' } }, MES)).toEqual(PLANO_VAZIO)
})
it('o prazo é o dia 25 do mês anterior', () => {
  expect(prazo('2027-01')).toBe('2026-12-25')
})
