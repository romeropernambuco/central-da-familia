// Projeção do Caixa no modo de exemplo: números redondos inventados, no mesmo formato da função central_projecao.
// Nada aqui é da família de verdade. Só os builds de exemplo e demo carregam este arquivo (api/index.ts).

const PLANO_MENSAL = { previsto_entra: 30000, previsto_sai: 24000, previsto_fica: 6000 }
const ROTULOS = ['out/2026', 'nov/2026', 'dez/2026', 'jan/2027', 'fev/2027', 'mar/2027', 'abr/2027', 'mai/2027']

function mesVazio(ordem: number) {
  const ano = ordem < 3 ? 2026 : 2027
  const mes = ((9 + ordem) % 12) + 1
  return {
    ordem,
    rotulo: ROTULOS[ordem],
    ano,
    mes,
    ...PLANO_MENSAL,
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
