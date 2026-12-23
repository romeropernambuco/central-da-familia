// A escolha de quem paga o desejo: a família (entra na fila do casal) ou o salário de quem pediu (dono, 23/12/2026).
import type { DesejoTela } from '../api/tipos'
import type { QuemPaga } from '../lib/desejosDoSalario'
import { textoPrivado } from '../lib/olho'

const OPCOES: { v: QuemPaga; nome: string }[] = [
  { v: 'familia', nome: 'Da família' },
  { v: 'salario', nome: 'Do meu salário' },
]

export function QuemPagaDesejo({
  valor,
  mudar,
  rotulo,
  classe = '',
}: {
  valor: QuemPaga
  mudar: (v: QuemPaga) => void
  rotulo: string
  classe?: string
}) {
  return (
    <span className={`pills ${classe}`.trim()} role="group" aria-label={rotulo}>
      {OPCOES.map(o => (
        <button
          key={o.v}
          type="button"
          className="pill"
          aria-pressed={valor === o.v}
          onClick={() => valor !== o.v && mudar(o.v)}
        >
          {o.nome}
        </button>
      ))}
    </span>
  )
}

/** Na lista: a resposta do desejo pago com o salário e, para o dono dele, a troca. Com dinheiro de volta, não há troca. */
export function QuemPagaNaLista({
  desejo: d,
  salario,
  cabe,
  frase,
  oculto,
  lido,
  mudar,
}: {
  desejo: DesejoTela
  salario: boolean
  cabe: boolean
  frase: string
  oculto: boolean
  /** a escolha guardada já foi lida: antes disso, não dá para trocar */ lido: boolean
  mudar: (v: QuemPaga) => void
}) {
  const porFazer = d.situacao === 'pensando' || d.situacao === 'combinado'
  return (
    <>
      {salario && !oculto && (
        <small className={'desejo-cabe ' + (cabe ? 'ok' : 'warn')}>
          <b>{textoPrivado(d.meu ? 'Do meu salário.' : `Do salário de ${d.dono_nome || 'quem pediu'}.`)}</b>{' '}
          {textoPrivado(frase)}
        </small>
      )}
      {d.meu && lido && porFazer && d.volta_de === 'nada' && (
        <QuemPagaDesejo
          classe="desejo-sit"
          valor={salario ? 'salario' : 'familia'}
          mudar={mudar}
          rotulo={textoPrivado(`Quem paga: ${d.nome}`)}
        />
      )}
    </>
  )
}
