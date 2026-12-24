import { useMemo } from 'react'
import { useDadosDoDia, useSessaoAtual } from '../app/contexto'
import { useLeituraRemota } from '../app/useLeituraRemota'
import { lerCaderno } from '../lib/aluguel'
import type { FuturoEntrada } from '../lib/futuro'
import { fecharMes, type DadosDoMes, type MesFechado } from '../lib/mesInteiro'
import { mesMais } from '../lib/plano'
import { lerLancamentosMes, lerRecebimentos } from '../lib/resumo/leituras'

/** Lê o que o mês já teve e fecha o mês (lib/mesInteiro). `fechado` nulo = ainda lendo ou a leitura falhou. */
export function useMesInteiro(entrada: FuturoEntrada | null): {
  fechado: MesFechado | null
  erro: boolean
  repetir: () => void
} {
  const { api, familia } = useSessaoAtual()
  const { versao } = useDadosDoDia()
  const fid = familia!.id
  const mes = entrada?.hoje.slice(0, 7) ?? ''
  const r = useLeituraRemota<DadosDoMes>(
    `mes-inteiro:${mes}`,
    mes
      ? async () => {
          const [saldos, meses, cartoes, faturasBanco, receitas, caderno, rendas, entradas, viagens] =
            await Promise.all([
              api.saldosConta ? api.saldosConta(fid) : [],
              // as parcelas de compras de até 11 meses atrás ainda caem neste mês
              Promise.all(Array.from({ length: 12 }, (_, i) => lerLancamentosMes(api, fid, mesMais(mes, -i)))),
              api.cartoes(fid),
              api.faturasBanco(fid),
              api.recebimentos ? lerRecebimentos(api, fid) : { lista: [], fontes: {}, controle: {} },
              api.aluguelCaderno ? api.aluguelCaderno(fid) : null,
              api.config<unknown>(fid, 'rendas', []),
              api.config<unknown>(fid, 'entradas', []),
              api.config<unknown>(fid, 'viagens', []),
            ])
          return {
            saldos,
            lancamentos: meses.flat(),
            cartoes,
            faturasBanco,
            recebimentos: receitas.lista,
            fontes: receitas.fontes,
            controle: receitas.controle,
            caderno: lerCaderno(caderno),
            rendas,
            entradas,
            viagens,
          }
        }
      : null,
    [api, versao],
  )
  const fechado = useMemo(() => (entrada && r.dado ? fecharMes(entrada, r.dado) : null), [entrada, r.dado])
  return { fechado, erro: !!r.erro, repetir: r.repetir }
}
