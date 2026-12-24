// O antes e o depois de 2029, em 2 linhas. A conta vem pronta de lib/efeitoDoDesejo.ts.
import { fraseDaFalta, type Efeito2029 as Efeito } from '../lib/efeitoDoDesejo'
import { textoPrivado } from '../lib/olho'

export function Efeito2029({
  efeito,
  antes = 'Sem ele',
  depois = 'Com ele',
  aviso,
}: {
  efeito: Efeito
  antes?: string
  depois?: string
  /** por que o número ainda pode mudar */ aviso?: string
}) {
  return (
    <span className="efeito-2029">
      <b>Em 2029</b>
      <span>{textoPrivado(`${antes}: ${fraseDaFalta(efeito.antes)}.`)}</span>
      <span>
        {textoPrivado(
          efeito.antes === efeito.depois ? `${depois}: não muda nada.` : `${depois}: ${fraseDaFalta(efeito.depois)}.`,
        )}
      </span>
      {aviso && <small>{aviso}</small>}
    </span>
  )
}
