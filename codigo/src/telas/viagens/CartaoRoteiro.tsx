import { useState } from 'react'
import { ListChecks, Plane } from 'lucide-react'
import { useOlhoApp } from '../../app/contexto'
import { Botao, Din } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { dataBr, dataCurta, diasEntre, plural } from '../../lib/formato'
import { textoPrivado } from '../../lib/olho'
import {
  CATEGORIAS,
  diasDe,
  estadoDaTarefa,
  noitesDe,
  proximaTarefa,
  sugestaoDaRegua,
  tarefasEmOrdem,
  totaisDoRoteiro,
  type Regua,
  type RoteiroViagem,
  type TotaisRoteiro,
} from '../../lib/viagemRoteiro'

export const quando = (r: RoteiroViagem) => `${dataCurta(r.ida)} a ${dataBr(r.volta)}`
export const gente = (r: RoteiroViagem) =>
  `${plural(r.pessoas, 'pessoa', 'pessoas')} · ${plural(noitesDe(r), 'noite', 'noites')}`
type Trocar = (r: RoteiroViagem, msg: string) => Promise<boolean>

/** O topo: quanto falta, quanto custa, quanto já está pago e a próxima coisa a resolver. */
export function Proxima({ r, hoje, comCompras }: { r: RoteiroViagem; hoje: string; comCompras: boolean }) {
  const { oculto } = useOlhoApp()
  const t = totaisDoRoteiro(r, comCompras)
  const faltam = diasEntre(hoje, r.ida)
  const prox = proximaTarefa(r)
  const estado = prox ? estadoDaTarefa(prox, hoje) : null
  const abertas = r.tarefas.filter(x => !x.feita).length
  const comTudo = comCompras && (t.compras > 0 || t.aReceber > 0)
  return (
    <section className="card vj-proxima" aria-labelledby="vjProx">
      <h2 id="vjProx" className="lbl">
        <Icone desenho={Plane} /> Próxima viagem
      </h2>
      <p className="vj-nome">
        <b>{textoPrivado(r.nome, oculto)}</b>{' '}
        <span className="chip">{faltam > 0 ? `faltam ${plural(faltam, 'dia', 'dias')}` : 'é agora'}</span>
      </p>
      <p className="sub">
        {quando(r)} · {gente(r)}
      </p>
      <Din v={t.total} tam="big" />
      <p className="sub">
        {comTudo ? 'A viagem com as compras, já tirando o que ainda volta.' : 'A viagem inteira, sem compras.'} Já pago:{' '}
        <Din v={t.pago} />. Falta pagar: <Din v={t.falta} />.
      </p>
      {prox && (
        <p className={`todo ${estado === 'atrasada' || estado === 'perto' ? 'warn' : 'quieto'}`}>
          <Icone desenho={ListChecks} />
          <span>
            <b>Agora:</b> {textoPrivado(prox.texto, oculto)}
            {prox.ate ? ` (até ${dataBr(prox.ate)})` : ''}. {abertas > 1 ? `Depois, mais ${abertas - 1}.` : ''}
          </span>
        </p>
      )}
      {!prox && r.tarefas.length > 0 && (
        <p className="todo ok">
          <Icone nome="salvo" />
          <span>Tudo resolvido antes da viagem.</span>
        </p>
      )}
    </section>
  )
}

/** Uma viagem marcada: a lista "antes de ir", o orçamento por parte, as compras à parte e o que ainda volta. */
export function Roteiro({
  r,
  hoje,
  comCompras,
  regua,
  mudar,
  trocar,
  apagar,
}: {
  r: RoteiroViagem
  hoje: string
  comCompras: boolean
  regua: Regua | null
  mudar: () => void
  trocar: Trocar
  apagar: () => void
}) {
  const { oculto } = useOlhoApp()
  const [confirma, setConfirma] = useState(false)
  const t = totaisDoRoteiro(r, comCompras)
  return (
    <section className="card vj-roteiro" aria-label={`Viagem ${textoPrivado(r.nome, oculto)}`}>
      <div className="card-h">
        <h2>{textoPrivado(r.nome, oculto)}</h2>
        <button className="lnk" type="button" onClick={mudar}>
          Mudar
        </button>
      </div>
      <p className="sub">
        {quando(r)} · {gente(r)} · {plural(diasDe(r), 'dia', 'dias')}
      </p>
      <AntesDeIr r={r} hoje={hoje} trocar={trocar} />
      <QuantoCusta r={r} t={t} regua={oculto ? null : regua} />
      {(r.compras.ligado || r.aReceber.length > 0) && (
        <ComprasEVolta r={r} t={t} comCompras={comCompras} trocar={trocar} />
      )}
      <span className="row-btns">
        <Botao
          variante="fantasma"
          type="button"
          onClick={() =>
            trocar({ ...r, situacao: 'feita' }, 'Boa viagem! Agora anote em Mudar quanto custou de verdade.')
          }
        >
          Já fui
        </Botao>
        {confirma && (
          <Botao variante="perigo" type="button" onClick={apagar}>
            Apagar mesmo
          </Botao>
        )}
        <Botao variante="fantasma" type="button" onClick={() => setConfirma(!confirma)}>
          {confirma ? 'Não apagar' : 'Apagar'}
        </Botao>
      </span>
    </section>
  )
}

const ROTULO = { atrasada: 'Passou do prazo', perto: 'Está perto' } as const

function AntesDeIr({ r, hoje, trocar }: { r: RoteiroViagem; hoje: string; trocar: Trocar }) {
  const { oculto } = useOlhoApp()
  const tarefas = tarefasEmOrdem(r)
  const marcar = (id: string, feita: boolean) =>
    trocar(
      { ...r, tarefas: r.tarefas.map(x => (x.id === id ? { ...x, feita } : x)) },
      feita ? 'Feito.' : 'Voltou para a lista.',
    )
  return (
    <>
      <h3 className="vj-h3">Antes de ir</h3>
      {tarefas.length === 0 && (
        <p className="sub">Sem lista ainda. Toque em Mudar para montar a lista do que resolver antes.</p>
      )}
      {tarefas.length > 0 && (
        <ul className="vj-tarefas">
          {tarefas.map(x => {
            const e = estadoDaTarefa(x, hoje)
            return (
              <li key={x.id}>
                <label className="check">
                  <input type="checkbox" checked={x.feita} onChange={ev => marcar(x.id, ev.target.checked)} />
                  <span className={x.feita ? 'vj-feita' : undefined}>
                    {textoPrivado(x.texto, oculto)}
                    {x.ate && !x.feita && <small> até {dataBr(x.ate)}</small>}
                  </span>
                </label>
                {(e === 'atrasada' || e === 'perto') && <span className="chip warn">{ROTULO[e]}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

function QuantoCusta({ r, t, regua }: { r: RoteiroViagem; t: TotaisRoteiro; regua: Regua | null }) {
  const linhas = CATEGORIAS.filter(([k]) => r.orcado[k] || r.pago[k])
  const sug = regua ? sugestaoDaRegua(regua, r) : null
  return (
    <>
      <h3 className="vj-h3">Quanto custa</h3>
      {linhas.length === 0 && (
        <p className="sub">Sem valores ainda. Toque em Mudar para pôr o previsto de cada parte.</p>
      )}
      {linhas.length > 0 && (
        <table className="vj-tabela">
          <thead>
            <tr>
              <th scope="col">Parte</th>
              <th scope="col" className="num">
                Previsto
              </th>
              <th scope="col" className="num">
                Já pago
              </th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(([k, nome]) => (
              <tr key={k}>
                <th scope="row">{nome}</th>
                <td className="num">
                  <Din v={Math.max(r.orcado[k] || 0, r.pago[k] || 0)} />
                </td>
                <td className="num">{r.pago[k] ? <Din v={r.pago[k]} /> : '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">A viagem</th>
              <td className="num">
                <Din v={t.orcado} />
              </td>
              <td className="num">
                <Din v={t.pago} />
              </td>
            </tr>
          </tfoot>
        </table>
      )}
      {sug && (
        <p className="sub">
          Pela régua das viagens feitas: hospedagem <Din v={sug.hospedagem} />, dia a dia <Din v={sug.diaADia} /> e
          imprevistos <Din v={sug.taxas} />. É ponto de partida, não cotação.
        </p>
      )}
    </>
  )
}

function ComprasEVolta({
  r,
  t,
  comCompras,
  trocar,
}: {
  r: RoteiroViagem
  t: TotaisRoteiro
  comCompras: boolean
  trocar: Trocar
}) {
  const { oculto } = useOlhoApp()
  const c = r.compras
  const receber = (id: string, recebido: boolean) =>
    trocar(
      { ...r, aReceber: r.aReceber.map(x => (x.id === id ? { ...x, recebido } : x)) },
      recebido ? 'Recebido.' : 'Voltou para a receber.',
    )
  return (
    <>
      <h3 className="vj-h3">Compras e o que volta</h3>
      {c.ligado && (
        <p className="vj-linha">
          <span>Teto de compras</span>
          <Din v={c.teto} />
        </p>
      )}
      {c.ligado && c.gasto > 0 && (
        <p className="vj-linha">
          <span>Já comprado</span>
          <Din v={c.gasto} />
        </p>
      )}
      {c.ligado && c.teto > 0 && c.gasto > c.teto && (
        <p className="todo warn">
          <Icone nome="erro" />
          <span>
            As compras passaram do teto em <Din v={c.gasto - c.teto} />.
          </span>
        </p>
      )}
      {r.aReceber.length > 0 && (
        <ul className="vj-tarefas">
          {r.aReceber.map(a => (
            <li key={a.id}>
              <label className="check">
                <input type="checkbox" checked={a.recebido} onChange={ev => receber(a.id, ev.target.checked)} />
                <span className={a.recebido ? 'vj-feita' : undefined}>
                  {textoPrivado(a.nome, oculto)}
                  <small> {a.recebido ? 'recebido' : 'ainda volta'}</small>
                </span>
              </label>
              <Din v={a.valor} />
            </li>
          ))}
        </ul>
      )}
      {comCompras && (
        <p className="vj-linha vj-total">
          <span>A conta inteira, com compras</span>
          <Din v={t.total} />
        </p>
      )}
    </>
  )
}
