// De onde a aba Desejos tira o "quanto falta em 2029": a mesma entrada do Planejamento (com a previsão da Caixa, se
// ligada), com os desejos por cima. Aqui não se faz conta: ela mora em lib/contaDosDesejos.ts e no motor.
import { useMemo } from 'react'
import type { DesejoTela, FamiliaMinha, ResumoHoje } from '../../api/tipos'
import { useComPrevisao } from '../../app/usePrevisaoDaCaixa'
import { contaDosDesejos } from '../../lib/contaDosDesejos'
import type { QuemPaga } from '../../lib/desejosDoSalario'
import { entradaDoCenario, type EntradaPronta } from '../../lib/futuroReceitas'
import { daTelaProMotor } from '../../componentes/frasesDoDesejo'

/** O limite cheio do mês, em centavos: o mesmo da conta de 2029. O limite_mes pode vir já reduzido pelo que faltou. */
const limiteCheio = (e: { limite_base?: number; limite_mes: number }) =>
  Math.round((e.limite_base ?? e.limite_mes) * 100)

/** O limite do mês de cada pessoa, em centavos (o mesmo que o plano já desconta). */
function limitesDoMes(resumo: ResumoHoje | null, familia: FamiliaMinha | null): Record<string, number> {
  const limites: Record<string, number> = {}
  for (const e of resumo?.envelopes || []) if (e.dono_id) limites[e.dono_id] = limiteCheio(e)
  const meu = resumo?.envelopes.find(e => e.id === familia?.envelopeId)
  if (meu) limites[familia?.membroId || ''] = limiteCheio(meu)
  return limites
}

export function useConta2029(o: {
  ent: EntradaPronta | null
  lista: DesejoTela[] | null
  quemPaga: Record<string, QuemPaga>
  resumo: ResumoHoje | null
  familia: FamiliaMinha | null
  /** a última leitura dos números de 2029 falhou: o que está na tela pode ser antigo */ antiga: boolean
}) {
  const { ent, lista, quemPaga, resumo, familia, antiga } = o
  const limites = useMemo(() => limitesDoMes(resumo, familia), [resumo, familia])
  const previsao = useComPrevisao(ent)
  const base = useMemo(
    () => (previsao.ent && !previsao.faltaGasto ? entradaDoCenario(previsao.ent, 'garantido') : null),
    [previsao.ent, previsao.faltaGasto],
  )
  const calculo = useMemo(
    () => (base && lista ? contaDosDesejos(base, lista.map(daTelaProMotor), quemPaga, limites) : null),
    [base, lista, quemPaga, limites],
  )
  const aviso = antiga
    ? 'Não foi possível atualizar os números de 2029. Este pode ser antigo.'
    : previsao.estado === 'lendo'
      ? 'Buscando a previsão da Caixa. Este número ainda pode mudar.'
      : ''
  const conta = useMemo(() => calculo && { ...calculo, aviso }, [calculo, aviso])
  return { limites, previsao, conta }
}
