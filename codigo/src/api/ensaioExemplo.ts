// Só no modo exemplo: 12 meses fechados inventados para o Ensaio de 2029 poder mostrar a comparação (escolha do dono,
// 24/12/2026: "Histórico próprio do Ensaio"). Nenhuma outra tela lê isto. Na família real vale o gasto de verdade.
// Só api/exemplo.ts carrega este arquivo: o app de verdade nunca recebe estes números.
import { mesesFechados, type LancamentoDaProva } from '../lib/provaDoGasto'

/** Valores inventados, sempre iguais para a mesma data: cerca de R$ 13.900 por mês no dia a dia. */
export function historicoDeExemplo(hoje: string): LancamentoDaProva[] {
  const out: LancamentoDaProva[] = []
  mesesFechados(hoje).forEach((m, i) => {
    const dia = (d: number) => `${m}-${String(d).padStart(2, '0')}`
    out.push(
      { data: dia(3), valor: 2_600 + (i % 3) * 90, descricao: 'Mercado do mês (exemplo)' },
      { data: dia(5), valor: 2_950, descricao: 'Escola (exemplo)' },
      { data: dia(8), valor: 1_480 + (i % 4) * 60, descricao: 'Plano de saúde (exemplo)' },
      { data: dia(12), valor: 890 + (i % 5) * 45, descricao: 'Combustível (exemplo)' },
      { data: dia(15), valor: 2_100, descricao: 'Ajuda em casa (exemplo)' },
      { data: dia(19), valor: 1_250 + (i % 2) * 180, descricao: 'Restaurantes (exemplo)' },
      { data: dia(23), valor: 1_340, descricao: 'Luz, água e internet (exemplo)' },
      { data: dia(27), valor: 980 + (i % 6) * 35, descricao: 'Farmácia e outros (exemplo)' },
    )
    if (i === 2) out.push({ data: dia(10), valor: 2_400, descricao: 'IPTU (exemplo)' })
    if (i === 7) out.push({ data: dia(18), valor: 4_200, descricao: 'Geladeira (exemplo)' })
  })
  return out
}

/** As contas do ano do histórico inventado. */
export const CONTAS_DO_EXEMPLO = ['IPTU']
