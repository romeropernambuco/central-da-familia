// Projeção do Caixa no modo de exemplo: números redondos inventados, no mesmo formato da função central_projecao.
// Nada aqui é da família de verdade. Só os builds de exemplo e demo carregam este arquivo (api/index.ts).

const PLANO_MENSAL = { previsto_entra: 30000, previsto_sai: 24000 }
const NOMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** out/2026 até dez/2028: 27 meses, como o plano do Caixa. */
const ROTULOS = Array.from(
  { length: 27 },
  (_, ordem) => `${NOMES[(9 + ordem) % 12]}/${2026 + Math.floor((9 + ordem) / 12)}`,
)
/** Plano do início: guardar 50 mil por mês. O plano atual guarda 45 mil e começou 20 mil atrás. */
const BASE_POR_MES = 50000
const fica = (ordem: number) => 45000 * (ordem + 1) - 20000

function mesVazio(ordem: number) {
  const ano = 2026 + Math.floor((9 + ordem) / 12)
  const mes = ((9 + ordem) % 12) + 1
  return {
    ordem,
    rotulo: ROTULOS[ordem],
    ano,
    mes,
    ...PLANO_MENSAL,
    previsto_fica: fica(ordem),
    realizado_entra: 0,
    realizado_sai: 0,
    aberto_entra: PLANO_MENSAL.previsto_entra,
    aberto_sai: PLANO_MENSAL.previsto_sai,
    linhas_abertas: 18,
    lancamentos: 0,
    fora_do_previsto: [] as { tipo: string; descricao: string; valor: number; data: string }[],
    diferentes: [] as { tipo: string; descricao: string; previsto: number; realizado: number }[],
    fechado_em: null as string | null,
    retrato: null,
  }
}

export const PROJECAO_EXEMPLO = {
  gerado_em: '2026-12-09T08:00:00-03:00',
  taxa_mes: 0.01,
  linha_de_base: ROTULOS.map((_, ordem) => ({ ordem, fica: BASE_POR_MES * (ordem + 1) })),
  entregas: [
    { ordem: 0, valor: 48000, origem: 'Caixa' },
    { ordem: 1, valor: 42000, origem: 'Caixa' },
  ],
  justificativas: [
    { texto: 'Juros das dívidas maiores que o previsto', efeito: -100000, origem: 'retrato do Caixa' },
    { texto: 'Mercado acima do plano', efeito: -75000, origem: 'retrato do Caixa' },
    { texto: 'Renda extra adiantada', efeito: 20000, origem: 'retrato do Caixa' },
  ],
  decisoes: [
    {
      id: 'reserva',
      titulo: 'Reserva de emergência',
      pergunta: 'Trocar a reserva fixa por uma reserva de N meses das contas fixas? Quantos meses, e contando o quê?',
      quem_decide: 'Dono',
      estado: 'aberta',
      origem: 'exemplo',
      dados: {
        tipo: 'reserva',
        colchao_atual: 60000,
        seis_meses: { patrimonio: 120000, todas: 240000 },
        opcoes_meses: [3, 6, 12],
        recomendacao: { meses: 6, base: 'patrimonio' },
        motivo: 'A reserva cobre o que, se atrasar, faz perder um bem. O resto dá para cortar numa emergência.',
      },
    },
    {
      id: 'byd',
      titulo: 'Carro financiado e o financiamento suspenso',
      pergunta: 'Quitar o carro em jun/27 ou seguir pagando as parcelas? E o financiamento suspenso?',
      quem_decide: 'Dono',
      estado: 'aberta',
      origem: 'exemplo',
      dados: {
        tipo: 'byd',
        quitacao: { ordem: 8, valor: 90000 },
        parcela: 3000,
        juro_mes: 0.015,
        ultima_parcela: 'dez/2030',
        suspenso: { texto: 'Fora do plano. A ideia é quitar em janeiro com dinheiro extra, sem certeza.', valor: null },
      },
    },
  ],
  meses: ROTULOS.map((_, ordem) => {
    const m = mesVazio(ordem)
    if (ordem === 0)
      return {
        ...m,
        realizado_entra: 30000,
        realizado_sai: 23800,
        aberto_entra: 0,
        aberto_sai: 0,
        linhas_abertas: 0,
        lancamentos: 42,
        diferentes: [{ tipo: 'saida', descricao: 'Conta de luz', previsto: 400, realizado: 450 }],
        fechado_em: '2026-11-03T09:00:00-03:00',
      }
    if (ordem === 1)
      return {
        ...m,
        realizado_entra: 31000,
        realizado_sai: 27500,
        aberto_entra: 0,
        aberto_sai: 600,
        linhas_abertas: 2,
        lancamentos: 38,
        fora_do_previsto: [
          { tipo: 'saida', descricao: 'Conserto do carro', valor: 2500, data: '2026-11-12' },
          { tipo: 'entrada', descricao: 'Venda da bicicleta', valor: 1000, data: '2026-11-20' },
        ],
        diferentes: [
          { tipo: 'saida', descricao: 'Mercado', previsto: 3000, realizado: 3600 },
          { tipo: 'entrada', descricao: 'Aluguel recebido', previsto: 2000, realizado: 1800 },
        ],
      }
    return m
  }),
}
