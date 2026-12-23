// Quem paga o desejo (decisão do dono, 23/12/2026): "da família" entra na fila do casal; "do meu salário" sai da fila.
// O limite de cada pessoa já é descontado no plano (teto_mes). Por isso, o desejo do salário que cabe no limite do mês
// sai da conta de 2029, para não descontar 2 vezes. O que passa do limite continua na conta. Aqui não se calcula 2029.
import type { FuturoBanco } from './futuroReceitas'
import { reais } from './formato'

export type QuemPaga = 'familia' | 'salario'

export interface DesejoDoMes {
  id: string
  dono: string
  centavos: number
  /** 'AAAA-MM' */ mes: string
  volta_de: string
  situacao?: string
}

/** Só aceita as 2 respostas. Qualquer outra coisa guardada é ignorada, e o desejo segue sendo da família. */
export function lerQuemPaga(guardado: unknown): Record<string, QuemPaga> {
  if (!guardado || typeof guardado !== 'object' || Array.isArray(guardado)) return {}
  return Object.fromEntries(
    Object.entries(guardado).filter((x): x is [string, QuemPaga] => x[1] === 'familia' || x[1] === 'salario'),
  )
}

const pendente = (d: { situacao?: string }) => d.situacao !== 'feito' && d.situacao !== 'desisti'

/** Os desejos pagos com o salário: ainda por fazer e sem dinheiro de volta (com volta, a conta é do plano). */
export const doSalario = (d: Pick<DesejoDoMes, 'id' | 'volta_de' | 'situacao'>, quemPaga: Record<string, QuemPaga>) =>
  quemPaga[d.id] === 'salario' && d.volta_de === 'nada' && pendente(d)

/** Os ids que cabem no limite do dono, somando os do mesmo dono no mesmo mês, do menor para o maior. */
export function cabemNoLimite(
  desejos: DesejoDoMes[],
  quemPaga: Record<string, QuemPaga>,
  limite: Record<string, number>,
): Set<string> {
  const usado = new Map<string, number>()
  const cabem = new Set<string>()
  const ordem = desejos
    .filter(d => doSalario(d, quemPaga))
    .sort((a, b) => a.centavos - b.centavos || (a.id < b.id ? -1 : 1))
  for (const d of ordem) {
    const chave = `${d.dono}|${d.mes}`
    const total = (usado.get(chave) ?? 0) + d.centavos
    if (total > (limite[d.dono] ?? 0)) continue
    usado.set(chave, total)
    cabem.add(d.id)
  }
  return cabem
}

/** Tira dos dados de 2029 só o que cabe no limite. Sem saber o limite de alguém, o desejo dessa pessoa continua na conta. */
export function semDesejosDoSalario(
  j: FuturoBanco,
  guardado: unknown,
  envelopeDe: Record<string, string | null | undefined>,
): FuturoBanco {
  const porEnvelope = new Map((j.limites_mes || []).map(l => [l.envelope_id, Number(l.limite_centavos) || 0]))
  const limite = Object.fromEntries(Object.entries(envelopeDe).map(([m, e]) => [m, (e && porEnvelope.get(e)) || 0]))
  const cabem = cabemNoLimite(
    (j.desejos || []).map(d => ({
      id: String(d.id),
      dono: String(d.dono_membro),
      centavos: Number(d.valor_centavos) || 0,
      mes: String(d.mes).slice(0, 7),
      volta_de: d.volta_de,
      situacao: d.situacao,
    })),
    lerQuemPaga(guardado),
    limite,
  )
  return cabem.size ? { ...j, desejos: j.desejos.filter(d => !cabem.has(String(d.id))) } : j
}

/** A resposta do desejo pago com o salário. `sobra` só vem quando o desejo é para este mês. */
export function fraseDoSalario(o: { valor: number; limite: number; cabe: boolean; sobra?: number }): string {
  if (o.limite <= 0) return 'Falta informar o limite do mês. Até lá, continua na conta de 2029.'
  if (!o.cabe) return `Passa do limite de ${reais(o.limite)} do mês. Por isso, continua na conta de 2029.`
  const aviso =
    o.sobra !== undefined && o.valor > o.sobra + 0.005 ? ` Neste mês só sobram ${reais(Math.max(0, o.sobra))}.` : ''
  return `Cabe no limite de ${reais(o.limite)} do mês. Não desconta de novo em 2029.${aviso}`
}
