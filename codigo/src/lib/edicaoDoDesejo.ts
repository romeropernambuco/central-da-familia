// O que pode mudar num desejo, do jeito que o banco guarda. A tela, o exemplo e o banco usam a mesma regra; sem isso,
// o Desfazer compararia "certo" com "não certo" e acharia que outra pessoa mudou o desejo.
import type { NovoDesejo } from '../api/tipos'
import { centavos } from './formato'

/** Arruma só os campos que vieram. Quem muda "o dinheiro volta?" manda todos os campos da volta juntos. */
export function arrumarDesejo<T extends Partial<NovoDesejo>>(m: T): T {
  const pronto = { ...m }
  if (m.nome !== undefined) pronto.nome = m.nome.trim().slice(0, 80)
  if (m.valor !== undefined) pronto.valor = centavos(m.valor)
  if (m.volta_de === undefined) return pronto
  const nada = m.volta_de === 'nada'
  return {
    ...pronto,
    volta: nada ? 0 : centavos(m.volta ?? 0),
    volta_mes: nada ? null : (m.volta_mes ?? null),
    antecipado: m.volta_de === 'contrato' && m.antecipado != null ? centavos(m.antecipado) : null,
    volta_certa: !nada && !!m.volta_certa,
  }
}

/** Os meses do campo, com os que o desejo já usa: um mês fora da lista sumiria do campo e trocaria sozinho. */
export const mesesComOsDoDesejo = (meses: string[], ...usados: (string | null | undefined)[]) =>
  [...new Set([...meses, ...usados.filter((m): m is string => !!m)])].sort()

const DA_VOLTA = ['volta_de', 'volta', 'volta_mes', 'antecipado', 'volta_certa'] as const

/** Só o que a pessoa mudou. O que outra tela mudou enquanto isso fica como está. Os campos da volta andam juntos. */
export function soOQueMudou(antes: NovoDesejo, agora: NovoDesejo): Partial<NovoDesejo> {
  const a = arrumarDesejo({ ...antes })
  const d = arrumarDesejo({ ...agora })
  const m: Partial<NovoDesejo> = {}
  if (d.nome !== a.nome) m.nome = d.nome
  if (d.valor !== a.valor) m.valor = d.valor
  if (d.mes !== a.mes) m.mes = d.mes
  return DA_VOLTA.some(k => d[k] !== a[k]) ? { ...m, ...Object.fromEntries(DA_VOLTA.map(k => [k, d[k]])) } : m
}

/** O desejo mudou em outro lugar: atualiza os campos que a pessoa não mexeu e deixa os que ela escreveu. */
export const juntarEdicao = <T extends object>(escrito: T, antes: T, agora: T): T =>
  Object.fromEntries(
    Object.entries(escrito).map(([k, v]) => [k, v === antes[k as keyof T] ? agora[k as keyof T] : v]),
  ) as T
