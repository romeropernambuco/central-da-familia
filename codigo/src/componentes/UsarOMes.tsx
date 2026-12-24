// Leva para o plano o mês em que o desejo cabe, com um toque. O antes e o depois de 2029 ficam à vista em cima do botão.
import { useMemo, useState } from 'react'
import type { DesejoTela } from '../api/tipos'
import { comAMudanca, type ContaDosDesejos } from '../lib/contaDosDesejos'
import { podeUsarOMes } from '../lib/efeitoDoDesejo'
import { textoPrivado } from '../lib/olho'
import { Botao } from './base'
import { Efeito2029 } from './Efeito2029'
import { mesAno } from './Linha2028'

export function UsarOMes({
  d,
  mes,
  conta,
  usar,
}: {
  d: DesejoTela
  mes: string
  conta: ContaDosDesejos
  usar: (d: DesejoTela, mes: string) => Promise<void>
}) {
  const [gravando, setGravando] = useState(false)
  const direto = podeUsarOMes(d, mes)
  const efeito = useMemo(
    () => (d.meu && direto ? conta.comparar(conta.lista, comAMudanca(conta.lista, d.id, { mes })) : null),
    [d, mes, direto, conta],
  )
  if (!d.meu) return <small>{textoPrivado(`Só ${d.dono_nome || 'quem anotou'} pode mudar o mês no plano.`)}</small>
  if (!direto) return <small>Para mudar o mês, toque em Editar na lista: a volta do dinheiro também muda.</small>
  return (
    <span className="desejo-usar">
      {efeito ? (
        <Efeito2029 efeito={efeito} antes={`Em ${mesAno(d.mes)}`} depois={`Em ${mesAno(mes)}`} aviso={conta.aviso} />
      ) : (
        <small>Sem conta de 2029 para mostrar agora.</small>
      )}
      <Botao
        variante="secundario"
        type="button"
        disabled={gravando}
        aria-label={textoPrivado(`Usar ${mesAno(mes)} no plano: ${d.nome}`)}
        onClick={async () => {
          setGravando(true)
          await usar(d, mes)
          setGravando(false)
        }}
      >
        Usar {mesAno(mes)} no plano
      </Botao>
    </span>
  )
}
