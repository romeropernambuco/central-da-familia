import type { ReactNode } from 'react'
import { Din } from '../../componentes/base'
import { useOculto } from '../../app/useOculto'
import { textoPrivado } from '../../lib/olho'
import { dataCurta, plural } from '../../lib/formato'
import {
  comparar,
  type Comparacao,
  TEXTO_DO_SINAL,
  textoPercentual,
  variacao,
  type MesProjecao,
  type Sinal,
  type TipoMovimento,
} from '../../lib/projecao'

const CLASSE_DO_SINAL: Record<Sinal, string> = { melhor: 'ok', igual: '', pior: 'warn', 'sem-dados': '' }
const NOME_DO_TIPO: Record<TipoMovimento, string> = { entrada: 'Entrada', saida: 'Saída' }

/** Selo "Melhor / Igual / Pior que a projeção". Amarelo no pior; o vermelho é só para dinheiro em risco. */
export function SeloSinal({ sinal }: { sinal: Sinal }) {
  return <span className={`chip projecao-selo ${CLASSE_DO_SINAL[sinal]}`}>{TEXTO_DO_SINAL[sinal]}</span>
}

function Linha({ nome, previsto, realizado, comDados }: LinhaProps) {
  return (
    <div className="projecao-linha">
      <span className="projecao-linha-nome">{nome}</span>
      <span>
        <small>Previsto</small>
        <Din v={previsto} />
      </span>
      <span>
        <small>Realizado</small>
        {comDados ? <Din v={realizado} /> : <b className="sub">ainda nada</b>}
      </span>
      <span className="projecao-pct">{comDados ? textoPercentual(variacao(previsto, realizado)) : ''}</span>
    </div>
  )
}
interface LinhaProps {
  nome: string
  previsto: number
  realizado: number
  comDados: boolean
}

function Detalhe({ titulo, quantos, children }: { titulo: string; quantos: number; children: ReactNode }) {
  if (!quantos) return null
  return (
    <details className="projecao-detalhe">
      <summary>
        {titulo} ({quantos})
      </summary>
      <ul className="projecao-itens">{children}</ul>
    </details>
  )
}

/** Quanto saiu do plano, em palavras: "R$ X a menos que o plano". Atraso não conta, só o que fugiu do previsto. */
export function Desvio({ c }: { c: Comparacao }) {
  const d = c.diferencaSobra
  return (
    <p className="sub">
      {c.sinal === 'igual' || d === 0 ? (
        <>Dentro do plano: o que fugiu do previsto ficou na margem.</>
      ) : (
        <>
          Saiu do plano: <Din v={Math.abs(d)} /> {d < 0 ? 'a menos' : 'a mais'} de sobra que o previsto.
        </>
      )}{' '}
      Contando o que já foi lançado e o que ainda está em aberto, {c.sobraEsperada < 0 ? 'falta' : 'sobra'}{' '}
      <Din v={Math.abs(c.sobraEsperada)} />; o plano era {c.sobraPrevista < 0 ? 'faltar' : 'sobrar'}{' '}
      <Din v={Math.abs(c.sobraPrevista)} />.
    </p>
  )
}

/** Um mês do plano: previsto × realizado nas entradas e nas saídas, a sobra, o que está em aberto e o que mudou. */
export function CartaoMes({ mes }: { mes: MesProjecao }) {
  const oculto = useOculto()
  const c = comparar(mes)
  const comDados = mes.lancamentos > 0
  return (
    <li className="card projecao-mes" data-ordem={mes.ordem}>
      <div className="card-h">
        <h3>{mes.rotulo}</h3>
        <span className="projecao-selos">
          {mes.fechadoEm && <span className="chip">Mês fechado</span>}
          {comDados && <SeloSinal sinal={c.sinal} />}
        </span>
      </div>
      <Linha nome="Entradas" previsto={mes.previstoEntra} realizado={mes.realizadoEntra} comDados={comDados} />
      <Linha nome="Saídas" previsto={mes.previstoSai} realizado={mes.realizadoSai} comDados={comDados} />
      {comDados ? (
        <Desvio c={c} />
      ) : (
        <p className="sub projecao-sobra">
          {c.sobraPrevista < 0 ? 'Falta prevista' : 'Sobra prevista'} <Din v={Math.abs(c.sobraPrevista)} />
        </p>
      )}
      <p className="sub">
        {comDados ? plural(mes.lancamentos, 'lançamento', 'lançamentos') : 'Ainda sem lançamentos neste mês.'}
        {mes.linhasAbertas > 0 && (
          <>
            {' · Em aberto: '}
            {plural(mes.linhasAbertas, 'linha', 'linhas')}, entra <Din v={mes.abertoEntra} />, sai{' '}
            <Din v={mes.abertoSai} />
          </>
        )}
      </p>
      <Detalhe titulo="Fora do previsto" quantos={mes.foraDoPrevisto.length}>
        {mes.foraDoPrevisto.map((item, i) => (
          <li key={i}>
            <span>
              <b>{textoPrivado(item.descricao, oculto) || 'Sem descrição'}</b>
              <small>
                {NOME_DO_TIPO[item.tipo]}
                {/^\d{4}-\d{2}-\d{2}$/.test(item.data) ? ` em ${dataCurta(item.data)}` : ''}
              </small>
            </span>
            <Din v={item.valor} />
          </li>
        ))}
      </Detalhe>
      <Detalhe titulo="Saiu diferente do plano" quantos={mes.diferentes.length}>
        {mes.diferentes.map((item, i) => (
          <li key={i}>
            <span>
              <b>{textoPrivado(item.descricao, oculto) || 'Sem descrição'}</b>
              <small>
                {NOME_DO_TIPO[item.tipo]}, {textoPercentual(variacao(item.previsto, item.realizado))}
              </small>
            </span>
            <span className="projecao-de-para">
              <Din v={item.previsto} /> → <Din v={item.realizado} />
            </span>
          </li>
        ))}
      </Detalhe>
    </li>
  )
}
