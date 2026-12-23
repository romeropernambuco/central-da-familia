// Dados INVENTADOS do desenho gastos-escapa.html e a conta real de lib/dinheiroQueEscapa.ts (ramo claude/mesa-e-fila).
// Vira ideias/gastos-escapa.js (global Escapa). Nada aqui é dado da família real.
import { dinheiroQueEscapa, efeitoDeCortar } from '../codigo/src/lib/dinheiroQueEscapa'
import { familia } from './exemplo.entrada'

export const HOJE = '2026-12-23'
let n = 0
const gasto = (data: string, descricao: string, valor: number) =>
  ({ id: String(++n), data, descricao, valor, criado_em: data, apagado_em: null, envelope_id: 'x', parcela: null, parcelas: null, tipo: null }) as any
const espalha = (mes: string, vezes: number, valor: number, nome: string) =>
  Array.from({ length: vezes }, (_, i) => gasto(`${mes}-${String(1 + Math.floor((i * 28) / vezes)).padStart(2, '0')}`, nome, valor))

const MESES = ['2026-08', '2026-09', '2026-10', '2026-11']
const DELIVERY = [[8, 80], [8, 78], [8, 82], [12, 82]]
const FEIRA = [[4, 372], [4, 375], [4, 378], [4, 420]]
const PADARIA = [[20, 18], [21, 18], [20, 18], [22, 18]]
const POSTO = [[3, 190], [3, 190], [3, 195], [3, 210]]
const LUZ = [232.4, 268.9, 301.2, 279.8]
export const lancamentos = [
  ...MESES.flatMap((m, i) => [
    ...espalha(m, DELIVERY[i][0], DELIVERY[i][1], 'Delivery'),
    ...espalha(m, FEIRA[i][0], FEIRA[i][1], 'Mercado da semana'),
    ...espalha(m, PADARIA[i][0], PADARIA[i][1], 'Padaria'),
    ...espalha(m, POSTO[i][0], POSTO[i][1], 'Combustível'),
    gasto(`${m}-05`, 'Conta de luz', LUZ[i]),
    gasto(`${m}-08`, 'Internet', 119.9),
    gasto(`${m}-10`, 'Academia', 139.9),
    gasto(`${m}-12`, 'Curso de inglês on-line', 89.9),
    gasto(`${m}-15`, 'Streaming de filmes', 55.9),
    gasto(`${m}-18`, 'Aplicativo de música', 34.9),
  ]),
  gasto('2026-12-05', 'Conta de luz', 286.5),
  gasto('2026-12-07', 'Luz', 286.5),
  gasto('2026-12-14', 'Farmácia', 84.9),
  gasto('2026-12-15', 'Farmácia', 84.9),
]

/** poucos = como fica para quem só tem um mês fechado anotado. */
export const conta = (poucos = false) =>
  dinheiroQueEscapa(poucos ? lancamentos.filter(l => l.data >= '2026-11') : lancamentos, HOJE)
/** Quanto 2029 melhora por mês, em reais, com este corte por mês. */
export const em2029 = (porMes: number) => (porMes ? efeitoDeCortar(familia, porMes)! / 100 : 0)
/** Quanto saiu em cada um dos 4 meses, com quantas compras. */
export const historia = (nome: string) =>
  MESES.map(m => {
    const l = lancamentos.filter(x => x.data.startsWith(m) && nome === x.descricao)
    return { mes: m, vezes: l.length, total: l.reduce((s, x) => s + x.valor, 0) }
  })
