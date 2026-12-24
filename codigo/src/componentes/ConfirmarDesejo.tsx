// O "ok" de um desejo: mostra 2029 antes e depois, e só então grava (dono, 24/12/2026).
// "Feito" também pergunta se a compra já saiu do saldo: antes disso, tirar da conta faria 2029 parecer melhor do que é.
import { useEffect, useMemo, useRef } from 'react'
import type { DesejoTela, SituacaoDesejo } from '../api/tipos'
import { comAMudanca, type ContaDosDesejos, type MudancaNaLista } from '../lib/contaDosDesejos'
import type { QuemPaga } from '../lib/desejosDoSalario'
import { textoPrivado } from '../lib/olho'
import { Botao } from './base'
import { Efeito2029 } from './Efeito2029'
import { mesAno } from './Linha2028'

export type MudancaDoDesejo = MudancaNaLista | { quem: QuemPaga }

const pendente = (s: SituacaoDesejo) => s === 'pensando' || s === 'combinado'

export function perguntaDaMudanca(d: Pick<DesejoTela, 'nome'>, m: MudancaDoDesejo): string {
  if ('quem' in m)
    return m.quem === 'salario' ? `Pagar ${d.nome} com o seu salário?` : `Passar ${d.nome} para a família?`
  if ('mes' in m) return `Mudar ${d.nome} para ${mesAno(m.mes)}?`
  if ('apagar' in m) return `Tirar ${d.nome} da lista?`
  return {
    pensando: `Voltar ${d.nome} para pensando?`,
    combinado: `Combinar ${d.nome}?`,
    feito: `${d.nome} já foi comprado?`,
    desisti: `Desistir de ${d.nome}?`,
  }[m.situacao]
}

/** O que comparar e o nome de cada linha. Sair da conta mostra primeiro "com ele", que é como está hoje. */
function comparacao(c: ContaDosDesejos, d: DesejoTela, m: MudancaDoDesejo) {
  if ('quem' in m) {
    const nomes = ['Da família', 'Do meu salário']
    return {
      antes: c.lista,
      depois: c.lista,
      quem: { ...c.quemPaga, [d.id]: m.quem },
      nomes: m.quem === 'salario' ? nomes : nomes.reverse(),
    }
  }
  const depois = comAMudanca(c.lista, d.id, m)
  if ('mes' in m) return { antes: c.lista, depois, nomes: [`Em ${mesAno(d.mes)}`, `Em ${mesAno(m.mes)}`] }
  if ('situacao' in m && pendente(m.situacao))
    return { antes: comAMudanca(c.lista, d.id, { apagar: true }), depois, nomes: ['Sem ele', 'Com ele'] }
  // feito e desisti já estão fora da conta: tirar da lista não pode parecer que melhora 2029
  return { antes: c.lista, depois, nomes: pendente(d.situacao) ? ['Com ele', 'Sem ele'] : ['Hoje', 'Depois'] }
}

export function ConfirmarDesejo({
  desejo: d,
  mudanca,
  conta,
  semConta,
  nota,
  noLimite,
  ve2029,
  oculto,
  gravando,
  confirmar,
  aindaNao,
}: {
  desejo: DesejoTela
  mudanca: MudancaDoDesejo
  /** null = ainda buscando, ou não há números (aí `semConta` diz por quê) */ conta: ContaDosDesejos | null
  /** por que não dá para fazer a conta de 2029; vazio = dá, ou ainda está buscando */ semConta: string
  /** o que a mudança quer dizer, em uma frase */ nota?: string
  /** pago com o salário e dentro do limite, que o plano já desconta */ noLimite: boolean
  /** só o casal vê 2029 */ ve2029: boolean
  oculto: boolean
  gravando: boolean
  confirmar: () => void
  aindaNao: () => void
}) {
  const titulo = useRef<HTMLParagraphElement>(null)
  useEffect(() => titulo.current?.focus?.(), [])
  const c = useMemo(() => {
    if (!conta || !ve2029) return null
    const { antes, depois, quem, nomes } = comparacao(conta, d, mudanca)
    return { efeito: conta.comparar(antes, depois, quem), nomes }
  }, [conta, d, mudanca, ve2029])
  const feito = 'situacao' in mudanca && mudanca.situacao === 'feito'
  const jaNaConta = 'situacao' in mudanca && pendente(mudanca.situacao) && pendente(d.situacao)
  const buscando = ve2029 && !c && !semConta
  const fechado = ve2029 && oculto
  return (
    <div className="desejo-ok" role="group" aria-label={textoPrivado(perguntaDaMudanca(d, mudanca))}>
      <p ref={titulo} tabIndex={-1}>
        <b>{textoPrivado(perguntaDaMudanca(d, mudanca))}</b>
      </p>
      {feito && (
        <p>
          {ve2029
            ? 'A compra já foi anotada e o saldo já foi atualizado? Antes disso, 2029 parece melhor do que é.'
            : 'A compra já foi anotada?'}
        </p>
      )}
      {fechado ? (
        <p role="status">Abra o olho para ver o efeito em 2029 antes de confirmar.</p>
      ) : !ve2029 ? null : c?.efeito ? (
        noLimite && c.efeito.antes === c.efeito.depois ? (
          <p>Cabe no limite do salário: não muda 2029.</p>
        ) : (
          <>
            <Efeito2029 efeito={c.efeito} antes={c.nomes[0]} depois={c.nomes[1]} aviso={conta?.aviso} />
            {jaNaConta && <p>Ele já está nesta conta desde que entrou na lista.</p>}
            {nota && <p>{textoPrivado(nota)}</p>}
          </>
        )
      ) : (
        <p role="status">
          {buscando ? 'Fazendo a conta de 2029…' : semConta || 'Sem conta de 2029 para mostrar agora.'}
        </p>
      )}
      <span className="row-btns">
        <Botao variante="primario" type="button" disabled={fechado || buscando || gravando} onClick={confirmar}>
          {feito ? 'Sim, já foi' : 'Confirmar'}
        </Botao>
        <Botao variante="fantasma" type="button" disabled={gravando} onClick={aindaNao}>
          {feito ? 'Ainda não' : 'Voltar'}
        </Botao>
      </span>
    </div>
  )
}
