// O desejo da tela (reais, 'AAAA-MM') no formato da tabela produto.desejos (centavos, 1º dia do mês).
import { arrumarDesejo } from '../lib/edicaoDoDesejo'
import type { NovoDesejo } from './tipos'

const emCentavos = (v: number) => Math.round(v * 100)
const primeiroDia = (mes: string) => `${mes}-01`

/** Só as colunas dos campos que vieram: mudar o mês não regrava o nome nem o valor. */
export function colunasDoDesejo(m: Partial<NovoDesejo>): Record<string, unknown> {
  const d = arrumarDesejo(m)
  const colunas: Record<string, unknown> = {}
  if (d.nome !== undefined) colunas.nome = d.nome
  if (d.valor !== undefined) colunas.valor_centavos = emCentavos(d.valor)
  if (d.mes !== undefined) colunas.mes = primeiroDia(d.mes)
  if (d.volta_de !== undefined) {
    colunas.volta_de = d.volta_de
    colunas.volta_centavos = emCentavos(d.volta ?? 0)
    colunas.volta_mes = d.volta_mes ? primeiroDia(d.volta_mes) : null
    colunas.antecipado_centavos = d.antecipado == null ? null : emCentavos(d.antecipado)
    colunas.volta_certa = d.volta_certa
  }
  return colunas
}
