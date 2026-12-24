import type { Envelope } from '../../api/tipos'

/**
 * 20/12: o limite deste orçamento existe neste mês? Sem tela: dá para testar sozinho.
 * O banco (produto._resumo) manda sem_limite = true, com livre e hoje nulos, quando o envelope não tem limite no mês.
 * A leitura (api/normaliza.ts) transforma o nulo em 0, e a tela mostrava "Pode gastar hoje R$ 0" como conta feita.
 * - sem_limite: o banco disse que não há limite neste mês
 * - indisponivel: "livre" não veio como número e o banco não disse que falta limite (resposta incompleta)
 * - com_limite: há limite; um 0 aqui é zero de verdade
 * O modo de exemplo não manda sem_limite: lá tudo cai em com_limite, como antes.
 * Só muda o texto da tela. Nenhuma conta muda.
 */
export type SituacaoDoLimite = 'com_limite' | 'sem_limite' | 'indisponivel'

export function situacaoDoLimite(
  e: Pick<Envelope, 'livre'> & { sem_limite?: unknown },
  ausentes: readonly string[],
): SituacaoDoLimite {
  if (e.sem_limite === true) return 'sem_limite'
  if (ausentes.includes('livre')) return 'indisponivel'
  return 'com_limite'
}

/** As frases de cada lugar da aba. Nenhuma leva valor nem nome: valem também com o olho fechado. */
export const TEXTO_DO_LIMITE = {
  sem_limite: {
    rotulo: 'Sem limite neste mês',
    numero: 'Este orçamento não tem limite neste mês. Crie em Planejamento.',
    sobra: 'Sem limite neste mês, não há sobra para calcular.',
    previsao: 'Sem limite neste mês, não dá para prever o fim do mês.',
    simular: 'Sem limite neste mês, não dá para simular.',
  },
  indisponivel: {
    rotulo: 'Valor indisponível agora',
    numero: 'Não foi possível conferir este valor agora. Seus registros continuam guardados.',
    sobra: 'A sobra não pôde ser calculada agora.',
    previsao: 'Não foi possível conferir a previsão agora.',
    simular: 'Não foi possível conferir o limite agora.',
  },
} as const
