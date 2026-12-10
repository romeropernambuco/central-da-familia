import { Din } from '../../componentes/base'
import { useOculto } from '../../app/useOculto'
import { textoPrivado } from '../../lib/olho'
import { textoPercentual, variacao } from '../../lib/projecao'
import {
  textoAbaixo,
  type AteAgora,
  type CartaoFamilia,
  type Fim,
  type ItemFora,
  type LinhaJustificativa,
} from '../../lib/projecaoRitmo'
import { DinSinal } from './GraficoRitmo'

const classeDoValor = (v: number) => (v < 0 ? 'projecao-neg' : v > 0 ? 'projecao-pos' : '')

/** A resposta em uma linha: quanto teremos no fim do plano, nesse ritmo, contra o plano do início. */
export function Hero({ fim }: { fim: Fim }) {
  const abaixo = fim.abaixo !== null && fim.abaixo > 0
  return (
    <section className="card projecao-hero" aria-labelledby="projecaoHero">
      <h2 id="projecaoHero" className="projecao-rotulo">
        Em {fim.rotulo}, nesse ritmo
      </h2>
      <DinSinal v={fim.projetado} tam="hero" />
      <p className="projecao-chips">
        <span className={`chip ${abaixo ? 'warn' : 'ok'}`}>{textoAbaixo(fim.abaixo)} do planejado no início</span>
      </p>
      <p className="sub">
        Planejado no início: <Din v={fim.base} />
      </p>
      <p className="sub">Seguindo o plano daqui pra frente, com as dívidas das casas quitadas pelo caminho.</p>
    </section>
  )
}

function CartaoDoMes({ c }: { c: CartaoFamilia }) {
  if (c.entregue !== null)
    return (
      <li className="card projecao-familia-mes">
        <h3>{c.rotulo}</h3>
        <small>Entregue</small>
        <DinSinal v={c.entregue} tam="mid" />
        {c.previstoNoInicio !== null && (
          <>
            <p className="sub">
              previsto no início <DinSinal v={c.previstoNoInicio} />
            </p>
            <span className="chip">{textoPercentual(variacao(c.previstoNoInicio, c.entregue))}</span>
          </>
        )}
      </li>
    )
  return (
    <li className="card projecao-familia-mes futuro">
      <h3>{c.rotulo}</h3>
      <small>Ainda nada</small>
      <p className="sub">
        previsto: <DinSinal v={c.previstoAgora} />
      </p>
      <p className="sub">
        fim do mês, entrando o previsto: <DinSinal v={c.projetado} />
      </p>
    </li>
  )
}

/** O que chegou para a família em cada mês, e o que vem nos próximos. */
export function ParaAFamilia({ cartoes }: { cartoes: CartaoFamilia[] }) {
  if (!cartoes.length) return null
  return (
    <section aria-labelledby="projecaoFamilia" className="projecao-secao">
      <h2 id="projecaoFamilia" className="projecao-h">
        Para a família, mês a mês
      </h2>
      <ul className="projecao-familia">
        {cartoes.map(c => (
          <CartaoDoMes key={c.ordem} c={c} />
        ))}
      </ul>
    </section>
  )
}

/** Acumulado até o último mês com entrega e o que saiu do plano até aqui. */
export function AteAgoraCard({ ate, fora }: { ate: AteAgora | null; fora: { itens: ItemFora[]; total: number } }) {
  const oculto = useOculto()
  if (!ate && !fora.itens.length) return null
  return (
    <section className="card projecao-ate" aria-labelledby="projecaoAte">
      <h2 id="projecaoAte" className="projecao-h">
        Até agora{ate ? ` (${ate.rotulo})` : ''}
      </h2>
      {ate && (
        <div className="projecao-tres">
          <span>
            <small>Deveríamos ter</small>
            <DinSinal v={ate.deveriamosTer} tam="mid" />
          </span>
          <span>
            <small>Temos</small>
            <DinSinal v={ate.temos} tam="mid" />
          </span>
          <span className={`chip ${ate.aMenos !== null && ate.aMenos > 0 ? 'warn' : 'ok'}`}>
            {textoAbaixo(ate.aMenos, ['a menos', 'a mais'])}
          </span>
        </div>
      )}
      {fora.itens.length > 0 && (
        <details className="projecao-detalhe">
          <summary>
            {fora.total >= 0 ? 'Gastamos' : 'Sobrou'}&nbsp;
            <Din v={Math.abs(fora.total)} />
            &nbsp;{fora.total >= 0 ? 'fora do previsto' : 'a mais que o previsto'}
          </summary>
          <ul className="projecao-itens">
            {fora.itens.map((item, i) => (
              <li key={i}>
                <span>
                  <b>{textoPrivado(item.descricao, oculto) || 'Sem descrição'}</b>
                  <small>
                    {item.rotulo} · {item.valor >= 0 ? 'contra o plano' : 'a favor do plano'}
                  </small>
                </span>
                <Din v={Math.abs(item.valor)} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

/** Por que o fim do plano está abaixo (ou acima) do plano do início, do maior efeito para o menor. */
export function PorQue({ fim, linhas, total }: { fim: Fim; linhas: LinhaJustificativa[]; total: number }) {
  const oculto = useOculto()
  if (!linhas.length) return null
  return (
    <section className="card projecao-porque" aria-labelledby="projecaoPorque">
      <h2 id="projecaoPorque" className="projecao-h">
        Por que {fim.rotulo} está {fim.diferenca < 0 ? 'abaixo' : 'acima'}
      </h2>
      <ul className="projecao-itens">
        {linhas.map((l, i) => (
          <li key={i}>
            <span>
              <b>
                {l.privado ? textoPrivado(l.texto, oculto) : l.texto}
                {l.exemplos?.length ? ` (${l.exemplos.map(e => textoPrivado(e, oculto)).join(', ')}...)` : ''}
              </b>
              <small>{l.origem}</small>
            </span>
            <DinSinal v={l.efeito} className={classeDoValor(l.efeito)} />
          </li>
        ))}
        <li className="projecao-total-linha">
          <b>Total</b>
          <DinSinal v={total} className={classeDoValor(total)} />
        </li>
      </ul>
    </section>
  )
}
