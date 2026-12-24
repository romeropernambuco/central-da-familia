// A previsão da Caixa da Família para a conta de 2029: uma leitura só, dividida entre as telas do casal.
// Fica só na memória (nada no aparelho nem na config) e some ao trocar de pessoa, de família ou ao sair da Caixa.
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { caixaLigada, ErroCaixaDesligado, ErroCaixaSemPermissao, ErroCaixaSemSessao, lerProjecao } from '../api/caixa'
import { futuro } from '../lib/futuro'
import { entradaDoCenario, type EntradaPronta } from '../lib/futuroReceitas'
import { aoLimparLeituras } from '../lib/invalidacao'
import { ligarCaixa } from '../lib/previsaoDaCaixa'
import type { Projecao } from '../lib/projecao'
import { useSessaoAtual } from './contexto'
import { useFuturo } from './useDados2'

export interface PrevisaoDaCaixa {
  estado: 'parada' | 'lendo' | 'pronta' | 'sem-login' | 'sem-permissao' | 'falhou' | 'desligada'
  projecao: Projecao | null
}
const PARADA: PrevisaoDaCaixa = { estado: 'parada', projecao: null }
/** Depois disso, abrir uma tela busca de novo, sem tirar o número que já está nela. */
const VALE_POR = 5 * 60_000

let atual = PARADA
let lidaEm = 0
let pedido = 0
let lendo = false
const ouvintes = new Set<() => void>()
const assinar = (f: () => void) => {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}
const guardar = (nova: PrevisaoDaCaixa) => {
  atual = nova
  ouvintes.forEach(f => f())
}

/** Esquece o que leu e descarta a resposta que ainda estiver a caminho. */
export function esquecerPrevisao() {
  pedido++
  lendo = false
  lidaEm = 0
  if (atual !== PARADA) guardar(PARADA)
}
aoLimparLeituras(esquecerPrevisao)

const estadoDoErro = (e: unknown): PrevisaoDaCaixa['estado'] =>
  e instanceof ErroCaixaSemSessao
    ? 'sem-login'
    : e instanceof ErroCaixaSemPermissao
      ? 'sem-permissao'
      : e instanceof ErroCaixaDesligado
        ? 'desligada'
        : 'falhou'

async function ler() {
  const meu = ++pedido
  lendo = true
  if (!atual.projecao) guardar({ estado: 'lendo', projecao: null })
  let nova: PrevisaoDaCaixa
  try {
    nova = { estado: 'pronta', projecao: await lerProjecao() }
  } catch (e) {
    nova = { estado: estadoDoErro(e), projecao: null }
  }
  if (meu !== pedido) return
  lendo = false
  lidaEm = Date.now()
  guardar(nova)
}

/** Só o casal dispara a leitura e só o casal recebe o resultado. */
export function usePrevisaoDaCaixa(ativa = true): PrevisaoDaCaixa {
  const { familia } = useSessaoAtual()
  const pode = ativa && familia?.papel === 'casal' && caixaLigada()
  const previsao = useSyncExternalStore(
    assinar,
    () => atual,
    () => PARADA,
  )
  const parada = previsao === PARADA
  useEffect(() => {
    if (pode && !lendo && (parada || Date.now() - lidaEm > VALE_POR)) void ler()
  }, [pode, parada])
  return pode ? previsao : PARADA
}

/** A entrada de 2029 com a previsão ligada, quando ela existe e está completa. */
export function useComPrevisao(crua: EntradaPronta | null) {
  const previsao = usePrevisaoDaCaixa()
  const ligada = useMemo(
    () => (crua ? ligarCaixa(crua, previsao.projecao) : { ent: null, aviso: null }),
    [crua, previsao.projecao],
  )
  const { ent } = ligada
  return {
    ...ligada,
    estado: previsao.estado,
    /** a entrada que vale na conta: com a previsão, se ligada */
    entrada: ent?.daCaixa ? entradaDoCenario(ent, 'garantido') : ent?.entrada,
    faltaGasto: ent?.daCaixa?.gasto === 'falta',
  }
}

/** A conta de 2029 já com a previsão; sem ela, a da Central, como sempre. Só o casal: para os outros, `saida` é null. */
export function useFuturoComPrevisao() {
  const { familia } = useSessaoAtual()
  const { ent: crua, saida: daCentral } = useFuturo()
  const previsao = useComPrevisao(crua)
  const { ent } = previsao
  const saida = useMemo(
    () => (ent?.daCaixa ? futuro(entradaDoCenario(ent, 'garantido')!) : daCentral),
    [ent, daCentral],
  )
  return { previsao, saida: familia?.papel === 'casal' ? saida : null }
}
