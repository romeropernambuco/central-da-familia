import { Din } from '../../componentes/base'
import { useOculto } from '../../app/useOculto'
import { textoPrivado } from '../../lib/olho'
import { plural } from '../../lib/formato'
import type { Projecao } from '../../lib/projecao'
import type { PontoRitmo } from '../../lib/projecaoRitmo'
import {
  cenariosByd,
  cenariosReserva,
  type CenarioByd,
  type CenarioReserva,
  type DadosByd,
  type DadosReserva,
  type Decisao,
} from '../../lib/projecaoDecisoes'
import { DinSinal } from './GraficoRitmo'

const NOME_DA_BASE = { patrimonio: 'Só o que protege o patrimônio', todas: 'Todas as contas fixas' } as const

/** O que ainda está para decidir, cada decisão com os cenários lado a lado e o efeito calculado agora. */
export function DecisoesEmAberto({ projecao, pontos }: { projecao: Projecao; pontos: PontoRitmo[] }) {
  const abertas = projecao.decisoes.filter(d => d.estado === 'aberta' && d.tipo !== 'outro')
  if (!abertas.length || !pontos.length) return null
  const comEntrega = projecao.entregas.filter(e => e.valor !== 0).map(e => e.ordem)
  const desde = comEntrega.length ? Math.max(...comEntrega) : pontos[0].ordem
  const ultimaBase = projecao.linhaDeBase[projecao.linhaDeBase.length - 1]
  const ate = ultimaBase ? ultimaBase.ordem : pontos[pontos.length - 1].ordem
  return (
    <section aria-labelledby="projecaoDecisoes" className="projecao-secao">
      <h2 id="projecaoDecisoes" className="projecao-h">
        Decisões em aberto
      </h2>
      {abertas.map(d => (
        <Cabeca key={d.id} d={d}>
          {d.tipo === 'reserva' && <Reserva d={d} pontos={pontos} desde={desde} ate={ate} />}
          {d.tipo === 'byd' && <Byd d={d} pontos={pontos} taxa={projecao.taxaMes} desde={desde} ate={ate} />}
        </Cabeca>
      ))}
    </section>
  )
}

function Cabeca({ d, children }: { d: Decisao; children: React.ReactNode }) {
  const oculto = useOculto()
  return (
    <article className="card projecao-decisao" aria-labelledby={`decisao-${d.id}`}>
      <div className="projecao-decisao-topo">
        <h3 id={`decisao-${d.id}`}>{textoPrivado(d.titulo, oculto)}</h3>
        <span className="chip warn">Em aberto · decide {textoPrivado(d.quemDecide, oculto)}</span>
      </div>
      <p className="sub">{textoPrivado(d.pergunta, oculto)}</p>
      {children}
      <p className="projecao-fonte">Origem: {textoPrivado(d.origem, oculto)}</p>
    </article>
  )
}

function Reserva({ d, pontos, desde, ate }: { d: DadosReserva; pontos: PontoRitmo[]; desde: number; ate: number }) {
  const oculto = useOculto()
  const cenarios = cenariosReserva(d, pontos, desde, ate)
  const hoje = pontos.find(p => p.ordem === desde)
  const fim = pontos.find(p => p.ordem === ate)
  const recomendado = cenarios.find(c => c.recomendado)
  return (
    <>
      <div className="projecao-tres">
        <span>
          <small>Hoje o plano usa uma reserva fixa de</small>
          <Din v={d.colchaoAtual} tam="mid" />
        </span>
        {hoje && (
          <span>
            <small>Guardado em {hoje.rotulo}</small>
            <DinSinal v={hoje.projetado} tam="mid" />
          </span>
        )}
      </div>
      <ul className="projecao-cenarios" aria-label="Cenários da reserva">
        {d.opcoesMeses.map(meses => (
          <li key={meses} className="projecao-cenario-grupo">
            <h4>{plural(meses, 'mês', 'meses')}</h4>
            <ul>
              {cenarios
                .filter(c => c.meses === meses)
                .map(c => (
                  <LinhaReserva key={c.base} c={c} fim={fim?.rotulo || ''} hoje={hoje?.rotulo || ''} />
                ))}
            </ul>
          </li>
        ))}
      </ul>
      {recomendado && d.motivo && (
        <p className="projecao-recomendo">
          <b>
            Recomendação do Galdino: {plural(recomendado.meses, 'mês', 'meses')},{' '}
            {NOME_DA_BASE[recomendado.base].toLowerCase()}.
          </b>{' '}
          {textoPrivado(d.motivo, oculto)}
        </p>
      )}
      <p className="sub">
        "Fura" = o guardado, nesse ritmo, fica abaixo da reserva. 3 e 12 meses são proporcionais aos 6 meses.
      </p>
    </>
  )
}

function LinhaReserva({ c, fim, hoje }: { c: CenarioReserva; fim: string; hoje: string }) {
  return (
    <li className={c.recomendado ? 'recomendado' : ''}>
      <span>
        <b>{NOME_DA_BASE[c.base]}</b>
        {c.recomendado && <span className="chip ok">Recomendado</span>}
      </span>
      <Din v={c.valor} />
      {c.fura ? (
        <span className="projecao-neg">
          {c.fura.rotulo === hoje ? 'já está abaixo hoje' : `fura em ${c.fura.rotulo}`} (faltam{' '}
          <Din v={c.fura.falta} />){c.cobreDesde ? `; coberta a partir de ${c.cobreDesde}` : `; não cobre até ${fim}`}
        </span>
      ) : (
        <span className="projecao-pos">coberta, não fura até {fim}</span>
      )}
    </li>
  )
}

function Byd({
  d,
  pontos,
  taxa,
  desde,
  ate,
}: {
  d: DadosByd
  pontos: PontoRitmo[]
  taxa: number
  desde: number
  ate: number
}) {
  const oculto = useOculto()
  const r = cenariosByd(d, pontos, taxa, desde, ate)
  const mesQuitacao = pontos.find(p => p.ordem === d.quitacao.ordem)?.rotulo || ''
  const fim = pontos.find(p => p.ordem === ate)?.rotulo || ''
  return (
    <>
      {r ? (
        <>
          <div className="projecao-lado-a-lado">
            <ColunaByd
              titulo={`Quitar em ${mesQuitacao}`}
              como={
                <>
                  sai <Din v={d.quitacao.valor} /> de uma vez
                </>
              }
              c={r.quitar}
              fim={fim}
            />
            <ColunaByd
              titulo="Seguir pagando as parcelas"
              como={
                <>
                  <Din v={d.parcela} /> por mês{d.ultimaParcela ? ` até ${d.ultimaParcela}` : ''}
                </>
              }
              c={r.seguir}
              fim={fim}
            />
          </div>
          <p className="projecao-recomendo">
            Em {fim}, o caixa limpo (guardado menos a dívida do carro) fica{' '}
            <DinSinal v={Math.abs(r.seguir.caixaLimpo - r.quitar.caixaLimpo)} />{' '}
            {r.seguir.caixaLimpo >= r.quitar.caixaLimpo ? 'maior' : 'menor'} seguindo as parcelas
            {r.seguir.parcelaDepois > 0 && (
              <>
                , mas em 2029 sai <Din v={r.seguir.parcelaDepois} /> por mês a mais
              </>
            )}
            .
          </p>
        </>
      ) : (
        <p className="sub">O mês da quitação não está na projeção. Os cenários aparecem quando estiver.</p>
      )}
      <div className="projecao-suspenso">
        <h4>Financiamento suspenso</h4>
        <p className="sub">{textoPrivado(d.suspenso.texto, oculto) || 'Sem descrição no Caixa.'}</p>
        {d.suspenso.valor === null ? (
          <p className="todo warn">Falta o valor: ainda não está no Caixa, por isso não entra na conta.</p>
        ) : (
          <p className="sub">
            Valor: <Din v={d.suspenso.valor} />
          </p>
        )}
      </div>
    </>
  )
}

function ColunaByd({ titulo, como, c, fim }: { titulo: string; como: React.ReactNode; c: CenarioByd; fim: string }) {
  return (
    <div className="projecao-coluna">
      <h4>{titulo}</h4>
      <p className="sub">{como}</p>
      <dl>
        <dt>Mês mais baixo</dt>
        <dd>
          {c.menor ? (
            <>
              <DinSinal v={c.menor.valor} className={c.menor.valor < 0 ? 'projecao-neg' : ''} /> em {c.menor.rotulo}
            </>
          ) : (
            '—'
          )}
        </dd>
        <dt>Meses no negativo</dt>
        <dd>{c.mesesNegativos ? plural(c.mesesNegativos, 'mês', 'meses') : 'nenhum'}</dd>
        <dt>Guardado em {fim}</dt>
        <dd>
          <DinSinal v={c.fim} />
        </dd>
        <dt>Dívida do carro em {fim}</dt>
        <dd>{c.dividaNoFim ? <Din v={c.dividaNoFim} /> : 'nenhuma'}</dd>
        <dt>Caixa limpo em {fim}</dt>
        <dd>
          <DinSinal v={c.caixaLimpo} tam="mid" />
        </dd>
        <dt>Em 2029</dt>
        <dd>
          {c.parcelaDepois ? (
            <>
              <Din v={c.parcelaDepois} /> por mês de parcela
            </>
          ) : (
            'sem parcela'
          )}
        </dd>
      </dl>
    </div>
  )
}
