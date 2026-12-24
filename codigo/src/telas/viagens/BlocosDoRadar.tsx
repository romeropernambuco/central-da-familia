// Os outros blocos do radar na aba Viagens (dono, 24/12/2026): todos os radares, a comparação com o vizinho, as
// passagens já compradas e o que a equipe fez na última rodada. Só mostram; nada é enviado, comprado nem pago.
import { Map, ScanSearch, Ticket, Users } from 'lucide-react'
import { useOlhoApp } from '../../app/contexto'
import { Din } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { POR_ID } from '../../lib/escritorio/equipe'
import { dataBr, dataCurta, plural } from '../../lib/formato'
import { PONTOS, textoPrivado } from '../../lib/olho'
import { faltaParaAMeta, rodadaDaEquipe, rotuloDoRadar, type LinhaDoRadar } from '../../lib/radarPassagens'
import { passagensCompradas, type RoteiroViagem } from '../../lib/viagemRoteiro'
import { quemViaja, type RadarLido } from './RadarDeHoje'

/** Todos os radares, do melhor para o pior. Preço que não é oportunidade aparece aqui, com o nome certo. */
export function Radares({ linhas }: { linhas: LinhaDoRadar[] }) {
  const { oculto } = useOlhoApp()
  if (linhas.length === 0) return null
  return (
    <section className="card vj-radar" aria-labelledby="vjRadares">
      <div className="card-h">
        <h2 id="vjRadares">
          <Icone desenho={ScanSearch} /> Radares
        </h2>
        <span className="sub">{plural(linhas.length, 'destino vigiado', 'destinos vigiados')}</span>
      </div>
      <ul className="vj-achados">
        {linhas.map(l => {
          const rotulo = rotuloDoRadar(l)
          const falta = faltaParaAMeta(l)
          return (
            <li key={l.id} className="vj-achado">
              <p className="vj-nome">
                <b>{textoPrivado(l.destino, oculto)}</b>
                <span className={`chip ${rotulo.tom}`}>{oculto ? PONTOS : rotulo.texto}</span>
              </p>
              <p className="sub">{oculto ? PONTOS : quemViaja(l.pessoas)}</p>
              <p className="vj-precos">
                <span>
                  Por pessoa <Din v={l.porPessoa / 100} tam="mid" />
                </span>
                <span>
                  Meta <Din v={l.meta / 100} tam="mid" />
                </span>
                {l.tipico !== null && (
                  <span>
                    Preço típico <Din v={l.tipico / 100} tam="mid" />
                  </span>
                )}
              </p>
              {falta > 0 && (
                <p className="sub">
                  Falta cair <Din v={falta / 100} /> por pessoa para chegar na meta.
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Voo direto contra voar para o vizinho e completar por terra, por pessoa. Empate perde. */
export function Vizinhos({ linhas }: { linhas: LinhaDoRadar[] }) {
  const { oculto } = useOlhoApp()
  const comVizinho = linhas.filter(l => l.vizinho && l.contraVizinho)
  if (comVizinho.length === 0) return null
  return (
    <section className="card vj-radar" aria-labelledby="vjVizinho">
      <div className="card-h">
        <h2 id="vjVizinho">
          <Icone desenho={Map} /> Comparação com o vizinho
        </h2>
      </div>
      <p className="sub">Às vezes sai mais barato voar para a cidade vizinha e completar por terra.</p>
      <ul className="vj-achados">
        {comVizinho.map(l => {
          const v = l.vizinho!
          const c = l.contraVizinho!
          return (
            <li key={l.id} className="vj-achado">
              <p className="vj-nome">
                <b>{textoPrivado(l.destino, oculto)}</b>
                <span className={`chip ${c.perde ? 'warn' : 'ok'}`}>
                  {oculto ? PONTOS : c.perde ? 'O vizinho ganha' : 'O voo direto ganha'}
                </span>
              </p>
              <p className="vj-precos">
                <span>
                  Voo direto <Din v={l.porPessoa / 100} tam="mid" />
                </span>
                <span>
                  Por {textoPrivado(v.nome, oculto)} <Din v={c.peloVizinho / 100} tam="mid" />
                </span>
              </p>
              <p className="sub">
                O caminho pelo vizinho soma o voo, de <Din v={v.porPessoa / 100} />, e o trecho por terra, de{' '}
                <Din v={v.terraPorPessoa / 100} />. Diferença: <Din v={c.diferenca / 100} /> por pessoa
                {l.pessoas !== null && (
                  <>
                    , <Din v={(c.diferenca * l.pessoas) / 100} /> no grupo
                  </>
                )}
                .
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** As passagens já pagas das viagens marcadas. Vem do roteiro de cada viagem, não do radar. */
export function Compradas({ roteiros }: { roteiros: RoteiroViagem[] }) {
  const { oculto } = useOlhoApp()
  const compradas = passagensCompradas(roteiros)
  return (
    <section className="card vj-radar" aria-labelledby="vjCompradas">
      <div className="card-h">
        <h2 id="vjCompradas">
          <Icone desenho={Ticket} /> Compradas
        </h2>
      </div>
      {compradas.length === 0 ? (
        <p className="sub">
          Nenhuma passagem comprada ainda. Quando vocês marcarem a passagem como paga numa viagem, ela aparece aqui.
        </p>
      ) : (
        <ul className="vj-achados">
          {compradas.map(p => (
            <li key={p.id} className="vj-achado">
              <p className="vj-nome">
                <b>{textoPrivado(p.nome, oculto)}</b>
              </p>
              <p className="sub">
                {oculto ? PONTOS : `${dataCurta(p.ida)} a ${dataBr(p.volta)}`} ·{' '}
                {oculto ? PONTOS : plural(p.pessoas, 'pessoa', 'pessoas')}
              </p>
              <p className="vj-precos">
                <span>
                  Pago em passagens <Din v={p.pago} tam="mid" />
                </span>
                <span>
                  Por pessoa <Din v={p.porPessoa} tam="mid" />
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Quem da equipe fez o quê na última rodada. A equipe mostra o trabalho; quem pesquisa é a rotina do radar. */
export function UltimaRodada({ radar }: { radar: RadarLido }) {
  if (!radar.resumo) return null
  return (
    <section className="card vj-radar" aria-labelledby="vjRodada">
      <div className="card-h">
        <h2 id="vjRodada">
          <Icone desenho={Users} /> Última rodada da equipe
        </h2>
        <span className="sub">
          {radar.parado ? 'Radar parado desde' : 'Rodada de'} {dataCurta(radar.resumo.vistoEm)}
        </span>
      </div>
      <ul className="vj-rodada">
        {rodadaDaEquipe(radar.linhas).map(t => (
          <li key={t.quem}>
            <b>{POR_ID[t.quem]?.nome ?? t.quem}</b>
            <span>{t.fez}</span>
          </li>
        ))}
      </ul>
      <p className="sub">
        A equipe é o jeito de a Central mostrar o trabalho. Quem pesquisa os preços é a rotina do radar, fora da
        Central.
      </p>
    </section>
  )
}
