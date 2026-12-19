import { CalendarDays } from 'lucide-react'
import { useOlhoApp, useSessaoAtual } from '../../app/contexto'
import { useLeituraRemota } from '../../app/useLeituraRemota'
import { Icone } from '../../componentes/Icone'
import { dataCurta, diaSemana, hojeRecife } from '../../lib/formato'
import { PONTOS, textoPrivado } from '../../lib/olho'
import { proximosDias, DIAS_PROXIMOS, type FontesProximos } from '../../lib/escritorio/proximosDias'

const NOMES: Record<keyof FontesProximos, string> = {
  faturas: 'faturas',
  faturasBanco: 'faturas pagas',
  casa: 'serviços e gás',
  lembretes: 'lembretes',
}

/**
 * 19/12: a linha "Próximos dias" dentro de Precisa de você (Escritório → Hoje). Só o casal: faturas são do casal e a
 * equipe e as pessoas da família não abrem esta parte. Só lê o que já existe; cada item leva para a aba que resolve.
 */
export function ProximosDias() {
  const { api, familia } = useSessaoAtual()
  const { oculto } = useOlhoApp()
  const casal = familia?.papel === 'casal'
  const id = familia?.id || ''
  const r = useLeituraRemota<{ fontes: FontesProximos; falhas: string[] }>(
    'proximos-dias',
    casal
      ? async () => {
          const [faturas, faturasBanco, casa, lembretes] = await Promise.allSettled([
            api.faturas(id, 2),
            api.faturasBanco(id),
            api.casaDaEquipe(id),
            api.lembretes(id),
          ])
          const ok = <T,>(p: PromiseSettledResult<T>) => (p.status === 'fulfilled' ? p.value : null)
          const fontes: FontesProximos = {
            faturas: ok(faturas),
            faturasBanco: ok(faturasBanco),
            casa: ok(casa),
            lembretes: ok(lembretes),
          }
          const falhas = (Object.keys(fontes) as (keyof FontesProximos)[])
            .filter(k => fontes[k] === null)
            .map(k => NOMES[k])
          return { fontes, falhas }
        }
      : null,
    [id],
  )
  if (!casal) return null
  const hoje = hojeRecife()
  const itens = r.dado ? proximosDias(r.dado.fontes, hoje) : []
  return (
    <div className="iso-proximos" aria-labelledby="isoProxT">
      <h4 id="isoProxT">
        <Icone desenho={CalendarDays} />
        Próximos {DIAS_PROXIMOS} dias
      </h4>
      {r.carregando && !r.dado ? (
        <p>Conferindo faturas, serviços e lembretes…</p>
      ) : r.erro && !r.dado ? (
        <p>
          Não deu para ler agora.{' '}
          <button type="button" className="lnk" onClick={r.repetir}>
            Tentar de novo
          </button>
        </p>
      ) : itens.length ? (
        <ol>
          {itens.map(x => (
            <li key={x.id}>
              <a href={x.href}>
                <time dateTime={x.data}>
                  {diaSemana(x.data).slice(0, 3)} {dataCurta(x.data)}
                </time>
                <span>
                  <b>{oculto ? PONTOS : textoPrivado(x.titulo)}</b>
                  <small>
                    {x.fonte} · {x.estado}
                  </small>
                </span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p>Nada com data nos próximos {DIAS_PROXIMOS} dias.</p>
      )}
      {!!r.dado?.falhas.length && <p className="sub">Não deu para ler: {r.dado.falhas.join(', ')}.</p>}
    </div>
  )
}
