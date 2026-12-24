import { useCallback, useMemo, useState } from 'react'
import { useAcoes, useDadosDoDia } from '../app/contexto'
import { useConfig } from '../app/useConfig'
import { useFuturo } from '../app/useDados2'
import { cortePorMes, lerOpcoes, type FontesDaCasa, type OpcoesDaCasa, type Teste } from '../lib/custoDaCasa'
import { efeitoDeCortar } from '../lib/dinheiroQueEscapa'

const VAZIA: unknown[] = []

/** Junta o que o app já guarda sobre a casa. Só o casal chega aqui: quem monta é CustoDaCasa. */
export function useCustoDaCasa(hoje: string) {
  const { resumo } = useDadosDoDia()
  const { recarregar } = useAcoes()
  const { ent } = useFuturo()
  const [servicos, , falhaS, lidoS] = useConfig<unknown>('casa_prestadores', VAZIA)
  const [contasFixas, , falhaF, lidoF] = useConfig<unknown>('contas_fixas', VAZIA)
  const [contasAno, , falhaA, lidoA] = useConfig<unknown>('contas_ano', VAZIA)
  const [folha, , falhaP, lidoP] = useConfig<unknown>('casa_folha', null)
  const [cru, salvar, falhaO, lidoO] = useConfig<unknown>('casa_custo', null)
  const [gravando, setGravando] = useState(false)

  const fontes = useMemo<FontesDaCasa | null>(() => {
    if (!resumo || !lidoS || !lidoF || !lidoA || !lidoP || !lidoO) return null
    const feiras = resumo.envelopes
      .filter(e => e.casa && e.regra === 'semanal')
      .map(e => ({ id: e.id, nome: e.nome, teto: e.teto_semana && e.teto_semana > 0 ? e.teto_semana : null }))
    return { hoje, servicos, contasFixas, contasAno, folha, feiras, opcoes: lerOpcoes(cru) }
  }, [resumo, hoje, servicos, contasFixas, contasAno, folha, cru, lidoS, lidoF, lidoA, lidoP, lidoO])

  async function mudarOpcoes(novas: OpcoesDaCasa) {
    if (gravando || !lidoO) return
    setGravando(true)
    await salvar(novas)
    setGravando(false)
  }
  /** Quanto 2029 melhora por mês (reais) com o teste. null = não dá para calcular. */
  const em2029 = useCallback(
    (teste: Teste) => {
      const corte = fontes ? cortePorMes(fontes, teste) : 0
      if (!ent?.entrada || corte <= 0) return null
      try {
        const efeito = efeitoDeCortar(ent.entrada, corte)
        return efeito === null ? null : efeito / 100
      } catch {
        // sem conta possível, a tela diz que não deu para calcular
        return null
      }
    },
    [ent, fontes],
  )
  const gasto = ent?.entrada?.parametros.gasto_2029_hoje ?? 0
  return {
    fontes,
    falha: falhaS || falhaF || falhaA || falhaP || falhaO,
    repetir: () => void recarregar(),
    mudarOpcoes,
    gravando,
    em2029,
    /** o gasto previsto para 2029, em reais de hoje; null = ainda não informado */
    gasto2029: gasto > 0 ? gasto / 100 : null,
  }
}
