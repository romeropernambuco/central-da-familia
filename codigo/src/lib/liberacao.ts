// Quanto do guardado está livre, quanto está travado e quando o próximo dinheiro solta.
// Só usa o que o banco já manda em produto.guardado_hoje: saldo, liquidez e vencimento de cada aplicação.
// "Travado" aqui é só o que sai no vencimento. Carência com data própria ainda não existe no banco.
// Sem tela e sem rede: dá pra testar sozinho.
import type { GuardadoAplicacao } from '../api/tipos'
import { centavos } from './formato'

export interface Liberacao {
  /** Pode sair hoje: liquidez diária, ou vencimento hoje ou já passado. Em reais. */
  livre: number
  /** Só sai no vencimento, ainda por vir. Inclui o que não tem data informada. */
  travado: number
  /** Parte do travado sem data de vencimento cadastrada. */
  travadoSemData: number
  /** O próximo dia em que algum dinheiro solta e quanto solta nesse dia; null se não houver data. */
  proxima: { data: string; valor: number } | null
}

type AplicacaoLiberacao = Pick<GuardadoAplicacao, 'saldo' | 'liquidez' | 'vence_em'>

export function liberacao(aplicacoes: readonly AplicacaoLiberacao[], hoje: string): Liberacao {
  let livre = 0
  let travado = 0
  let semData = 0
  const porData: Record<string, number> = {}
  for (const a of aplicacoes) {
    if (!Number.isFinite(a.saldo) || a.saldo <= 0) continue
    if (a.liquidez !== 'vencimento' || (a.vence_em && a.vence_em <= hoje)) {
      livre += a.saldo
      continue
    }
    travado += a.saldo
    if (a.vence_em) porData[a.vence_em] = (porData[a.vence_em] || 0) + a.saldo
    else semData += a.saldo
  }
  const primeira = Object.keys(porData).sort()[0]
  return {
    livre: centavos(livre),
    travado: centavos(travado),
    travadoSemData: centavos(semData),
    proxima: primeira ? { data: primeira, valor: centavos(porData[primeira]) } : null,
  }
}
