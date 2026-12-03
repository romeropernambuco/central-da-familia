import { useState } from 'react'
import { useAcoes } from '../../app/contexto'
import { Sheet } from '../../componentes/base'
import { CampoPrivado } from '../../componentes/privacidade'

/** O link do mapa da família: só aceita endereço https. Em branco, tira o link. */
export function FolhaMapa({
  link,
  fechar,
  salvar,
}: {
  link: string
  fechar: () => void
  salvar: (link: string) => Promise<boolean>
}) {
  const { toast } = useAcoes()
  const [v, setV] = useState(link)
  const ok = async () => {
    const limpo = v.trim()
    if (limpo && !/^https:\/\/[^\s"'<>]+$/.test(limpo)) {
      toast('O link precisa começar com https:// e não ter espaço.')
      return
    }
    if (await salvar(limpo)) fechar()
  }
  return (
    <Sheet titulo="Link do mapa" fechar={fechar}>
      <div className="vj-folha">
        <label className="campo">
          <span>Endereço do mapa</span>
          <CampoPrivado
            className="inp"
            inputMode="url"
            maxLength={300}
            value={v}
            onChange={e => setV(e.target.value)}
          />
          <small>Em branco, o link sai da tela.</small>
        </label>
        <button className="btn primary full" type="button" onClick={ok}>
          Salvar
        </button>
      </div>
    </Sheet>
  )
}
