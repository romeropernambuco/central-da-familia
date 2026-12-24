import { useMemo, useState } from 'react'
import { ExternalLink, Globe, Plane, Plus, Ruler } from 'lucide-react'
import { useAcoes, useOlhoApp, useSessaoAtual } from '../../app/contexto'
import { useConfig } from '../../app/useConfig'
import { Botao, Din } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { ViagensPlanejadas } from '../../componentes/ViagensPlanejadas'
import { hojeRecife, plural } from '../../lib/formato'
import { PONTOS, textoPrivado } from '../../lib/olho'
import {
  lerLinkDoMapa,
  lerRoteiros,
  paraGuardar,
  proximaViagem,
  reguaDasFeitas,
  totaisDoRoteiro,
  type Regua,
  type RoteiroViagem,
} from '../../lib/viagemRoteiro'
import { Viagens } from '../lancamentos/Viagens'
import { gente, Proxima, quando, Roteiro } from './CartaoRoteiro'
import { FolhaMapa } from './FolhaMapa'
import { FolhaRoteiro } from './FolhaRoteiro'
import { Compradas, Radares, UltimaRodada, Vizinhos } from './BlocosDoRadar'
import { RadarDeHoje, useRadarDoDia } from './RadarDeHoje'
import './aba-viagens.css'

type Folha = RoteiroViagem | 'nova' | 'feita' | 'mapa' | null
const porIda = (a: RoteiroViagem, b: RoteiroViagem) => (a.ida < b.ida ? -1 : a.ida > b.ida ? 1 : 0)

/**
 * A aba Viagens (pedido do dono, 03/12/2026): a próxima viagem no topo, a lista "antes de ir" com prazo, o orçamento
 * por parte com o botão "sem compras / com compras", o que ainda volta para o bolso e a régua das viagens feitas.
 * Embaixo continuam os dois blocos que já existiam (o plano de dinheiro e os gastos por etiqueta). Só o casal vê.
 */
export function AbaViagens() {
  const { familia } = useSessaoAtual()
  const { toast } = useAcoes()
  const { oculto } = useOlhoApp()
  const [cru, salvar, falha, leu] = useConfig<unknown[]>('viagens_roteiro', [])
  const [comCompras, setComCompras] = useState(false)
  const [folha, setFolha] = useState<Folha>(null)
  const roteiros = useMemo(() => lerRoteiros(cru), [cru])
  const linkMapa = useMemo(() => lerLinkDoMapa(cru), [cru])
  const regua = useMemo(() => reguaDasFeitas(roteiros), [roteiros])
  const hoje = hojeRecife()
  const radar = useRadarDoDia(hoje)
  if (familia?.papel !== 'casal') return null
  const gravar = async (lista: RoteiroViagem[], msg: string, link = linkMapa) => {
    const ok = await salvar(paraGuardar(lista, link))
    if (ok) toast(msg)
    return ok
  }
  const trocar = (r: RoteiroViagem, msg: string) =>
    gravar(roteiros.some(x => x.id === r.id) ? roteiros.map(x => (x.id === r.id ? r : x)) : [...roteiros, r], msg)
  const proxima = proximaViagem(roteiros, hoje)
  const abertas = roteiros.filter(r => r.situacao === 'planejando').sort(porIda)
  const feitas = roteiros.filter(r => r.situacao === 'feita').sort((a, b) => porIda(b, a))
  return (
    <div className="aba-viagens">
      {falha && (
        <p className="todo warn" role="alert">
          Não deu para ler as viagens agora. {falha}
        </p>
      )}
      {proxima && <Proxima r={proxima} hoje={hoje} comCompras={comCompras} />}
      {!proxima && leu && <SemViagem marcar={() => setFolha('nova')} />}
      <RadarDeHoje radar={radar} />
      {abertas.some(r => r.compras.ligado || r.aReceber.length > 0) && (
        <div className="pills" role="group" aria-label="Como contar a viagem">
          <button type="button" className="pill" aria-pressed={!comCompras} onClick={() => setComCompras(false)}>
            Sem compras
          </button>
          <button type="button" className="pill" aria-pressed={comCompras} onClick={() => setComCompras(true)}>
            Com compras
          </button>
        </div>
      )}
      {abertas.map(r => (
        <Roteiro
          key={r.id}
          r={r}
          hoje={hoje}
          comCompras={comCompras}
          regua={regua}
          mudar={() => setFolha(r)}
          trocar={trocar}
          apagar={() =>
            gravar(
              roteiros.filter(x => x.id !== r.id),
              'Viagem apagada.',
            )
          }
        />
      ))}
      {proxima && (
        <Botao variante="secundario" type="button" onClick={() => setFolha('nova')}>
          <Icone desenho={Plus} /> Marcar outra viagem
        </Botao>
      )}
      <ReguaDasViagens regua={regua} feitas={feitas} oculto={oculto} comCompras={comCompras} abrir={setFolha} />
      <Radares linhas={radar.linhas} />
      <Vizinhos linhas={radar.linhas} />
      <Compradas roteiros={roteiros} />
      <UltimaRodada radar={radar} />
      <ViagensPlanejadas />
      <Viagens />
      <MapaDaFamilia link={linkMapa} mudar={() => setFolha('mapa')} />
      {folha && folha !== 'mapa' && (
        <FolhaRoteiro
          atual={typeof folha === 'object' ? folha : null}
          feita={folha === 'feita'}
          hoje={hoje}
          regua={regua}
          fechar={() => setFolha(null)}
          salvar={r =>
            trocar(r, r.situacao === 'feita' ? 'Viagem anotada. A régua já conta com ela.' : 'Viagem salva.')
          }
        />
      )}
      {folha === 'mapa' && (
        <FolhaMapa
          link={linkMapa}
          fechar={() => setFolha(null)}
          salvar={link => gravar(roteiros, link ? 'Link do mapa salvo.' : 'Link do mapa tirado.', link)}
        />
      )}
    </div>
  )
}

function SemViagem({ marcar }: { marcar: () => void }) {
  return (
    <section className="card" aria-labelledby="vjVazio">
      <h2 id="vjVazio" className="lbl">
        <Icone desenho={Plane} /> Próxima viagem
      </h2>
      <p className="sub">
        Nenhuma viagem marcada. Ponha as datas e quem vai: o app monta a lista do que resolver antes, com prazo.
      </p>
      <Botao variante="primario" type="button" onClick={marcar}>
        <Icone desenho={Plus} /> Marcar uma viagem
      </Botao>
    </section>
  )
}

/** A régua: quanto custou de verdade a noite e o dia nas viagens feitas, e a lista delas. */
function ReguaDasViagens({
  regua,
  feitas,
  oculto,
  comCompras,
  abrir,
}: {
  regua: Regua | null
  feitas: RoteiroViagem[]
  oculto: boolean
  comCompras: boolean
  abrir: (f: Folha) => void
}) {
  return (
    <section className="card" aria-labelledby="vjRegua">
      <div className="card-h">
        <h2 id="vjRegua">
          <Icone desenho={Ruler} /> O que as viagens custaram
        </h2>
        <button className="lnk" type="button" onClick={() => abrir('feita')}>
          <Icone desenho={Plus} /> Anotar uma viagem feita
        </button>
      </div>
      {regua ? (
        <>
          <dl className="vj-nums">
            <div>
              <dt>Uma noite, por quarto</dt>
              <dd>
                <Din v={regua.porNoite} tam="mid" />
              </dd>
            </div>
            <div>
              <dt>Um dia, por pessoa</dt>
              <dd>
                <Din v={regua.porPessoaDia} tam="mid" />
              </dd>
            </div>
            <div>
              <dt>Imprevistos</dt>
              <dd className="vj-pct">{oculto ? PONTOS : `${regua.imprevisto}%`}</dd>
            </div>
          </dl>
          <p className="sub">
            Média de {plural(regua.viagens, 'viagem feita', 'viagens feitas')}. O dia junta comida, transporte lá e
            passeios; passagem fica de fora.
          </p>
        </>
      ) : (
        <p className="sub">
          Anote quanto custou uma viagem que vocês já fizeram. Ela vira a régua para prever a próxima.
        </p>
      )}
      {feitas.length > 0 && (
        <ul className="list">
          {feitas.map(r => {
            const t = totaisDoRoteiro(r, comCompras)
            return (
              <li key={r.id}>
                <button className="li" type="button" onClick={() => abrir(r)}>
                  <span className="tile">
                    <Icone desenho={Plane} />
                  </span>
                  <span className="m">
                    <b>{textoPrivado(r.nome, oculto)}</b>
                    <small>
                      {quando(r)} · {gente(r)}
                      {comCompras && t.compras > 0 ? ' · com compras' : ''}
                    </small>
                  </span>
                  <span className="v">
                    <Din v={t.total} />
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function MapaDaFamilia({ link, mudar }: { link: string; mudar: () => void }) {
  return (
    <section className="card" aria-labelledby="vjMapa">
      <div className="card-h">
        <h2 id="vjMapa">
          <Icone desenho={Globe} /> Mapa da família
        </h2>
        <button className="lnk" type="button" onClick={mudar}>
          {link ? 'Trocar o link' : 'Pôr o link'}
        </button>
      </div>
      {link ? (
        <>
          <p className="sub">O mapa dos lugares onde vocês já foram abre em outra janela.</p>
          <a className="btn line" href={link} target="_blank" rel="noopener noreferrer">
            <Icone desenho={ExternalLink} /> Abrir o mapa
          </a>
        </>
      ) : (
        <p className="sub">Cole aqui o link do mapa dos lugares onde vocês já foram, para abrir daqui.</p>
      )}
    </section>
  )
}
