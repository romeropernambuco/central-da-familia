import { diasEntre } from '../formato'
import type { CasaDaEquipe, Fatura, FaturaBanco, Lembrete } from '../../api/tipos'

/**
 * 19/12: "Próximos dias" no quadro Precisa de você (Escritório → Hoje, só o casal).
 * Junta o que já existe com data nos próximos 7 dias (hoje incluso): fatura que vence e não foi paga, visita prevista
 * de serviço da Casa, lembrete não feito e aviso do gás. Só lê: não cria lançamento, não marca nada.
 * Cada item diz de onde vem, o estado e leva para a aba onde se resolve. Sem valores em dinheiro.
 */
export type OrigemProximo = 'fatura' | 'servico' | 'lembrete' | 'gas'
export interface ItemProximo {
  id: string
  data: string
  origem: OrigemProximo
  /** nome da fonte, como aparece no app */
  fonte: string
  titulo: string
  estado: string
  href: string
}
export interface FontesProximos {
  faturas?: Fatura[] | null
  faturasBanco?: FaturaBanco[] | null
  casa?: Pick<CasaDaEquipe, 'prestadores' | 'gas'> | null
  lembretes?: Lembrete[] | null
}

export const DIAS_PROXIMOS = 7
const ORDEM: Record<OrigemProximo, number> = { fatura: 0, lembrete: 1, servico: 2, gas: 3 }

/** "hoje", "amanhã", "em 3 dias" */
export function quandoTexto(hoje: string, data: string): string {
  const n = diasEntre(hoje, data)
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`
}

export function proximosDias(f: FontesProximos, hoje: string, dias = DIAS_PROXIMOS): ItemProximo[] {
  const dentro = (d: string | null | undefined): d is string => {
    if (!d) return false
    const n = diasEntre(hoje, d.slice(0, 10))
    return n >= 0 && n < dias
  }
  const itens: ItemProximo[] = []
  const pagas = new Set((f.faturasBanco || []).filter(b => !!b.paga_em).map(b => `${b.cartao_id}|${b.mes.slice(0, 7)}`))
  for (const x of f.faturas || []) {
    if (!dentro(x.vencimento) || x.total <= 0 || pagas.has(`${x.cartao_id}|${x.mes.slice(0, 7)}`)) continue
    const d = x.vencimento.slice(0, 10)
    itens.push({
      id: `fatura:${x.cartao_id}:${x.mes}`,
      data: d,
      origem: 'fatura',
      fonte: 'Cartões',
      titulo: `Fatura ${x.cartao}`,
      estado: `vence ${quandoTexto(hoje, d)}${x.fechada ? '' : ', ainda aberta'}`,
      href: `#/cartoes?secao=fatura&entidade=${encodeURIComponent(x.cartao_id)}&periodo=${x.mes.slice(0, 7)}`,
    })
  }
  for (const l of f.lembretes || []) {
    if (l.feito_em || !dentro(l.quando)) continue
    const d = l.quando.slice(0, 10)
    itens.push({
      id: `lembrete:${l.id}`,
      data: d,
      origem: 'lembrete',
      fonte: 'Lembretes',
      titulo: l.titulo,
      estado: `para ${quandoTexto(hoje, d)}`,
      href: '#/escritorio?aba=lembretes',
    })
  }
  for (const p of f.casa?.prestadores || []) {
    if (!dentro(p.proxima_visita)) continue
    const d = p.proxima_visita.slice(0, 10)
    itens.push({
      id: `servico:${p.id}:${d}`,
      data: d,
      origem: 'servico',
      fonte: 'Casa',
      titulo: `${p.servico}: ${p.nome}`,
      estado: `visita prevista ${quandoTexto(hoje, d)}`,
      href: '#/casa',
    })
  }
  const gas = f.casa?.gas?.avisar_em
  if (dentro(gas)) {
    const d = gas.slice(0, 10)
    itens.push({
      id: `gas:${d}`,
      data: d,
      origem: 'gas',
      fonte: 'Casa',
      titulo: 'Gás de cozinha',
      estado: `conferir ${quandoTexto(hoje, d)}`,
      href: '#/casa',
    })
  }
  return itens.sort((a, b) => a.data.localeCompare(b.data) || ORDEM[a.origem] - ORDEM[b.origem])
}
