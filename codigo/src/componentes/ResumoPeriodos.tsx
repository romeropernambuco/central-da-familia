import type { Api, Lancamento } from '../api/tipos'
import { useDadosDoDia, useSessaoAtual } from '../app/contexto'
import { useLeituraRemota } from '../app/useLeituraRemota'
import { entradasDoAluguel, lerCaderno } from '../lib/aluguel'
import { dataCurta, hojeRecife, mesLongo, plural, reais } from '../lib/formato'
import { mascararTexto, textoPrivado } from '../lib/olho'
import { lerAplicacoes, lerLancamentosMes, lerRecebimentos } from '../lib/resumo/leituras'
import { totaisDoMes } from '../lib/resumo/movimentacao'
import { Botao, Din } from './base'
import { Icone } from './Icone'
import {
  anoDaRetrospectiva,
  mesAntesDe,
  mesFechado,
  mesesDoAno,
  resumoDoMes,
  retrospectivaDoAno,
  type Retrospectiva,
  type ResumoMes,
} from './resumoPeriodoDados'

const Maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const nomeDoMes = (mes: string) => mesLongo(mes + '-01')
const INICIAIS_MES = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

/**
 * O que entrou em cada mês pedido. A regra é a mesma do Início (totaisDoMes); aqui só se busca 1 vez o que serve
 * para vários meses. Quem não pode ver as entradas (ou sem esse dado) recebe `null`: a tela mostra só o que saiu.
 */
async function entrouPorMes(
  api: Api,
  id: string,
  meses: string[],
  hoje: string,
): Promise<Record<string, number> | null> {
  try {
    const [rec, anotadas, caderno] = await Promise.all([
      lerRecebimentos(api, id),
      api.config<{ data: string; valor: number }[]>(id, 'entradas', []),
      Promise.resolve()
        .then(() => (typeof api.aluguelCaderno === 'function' ? api.aluguelCaderno(id) : null))
        .catch(() => null),
    ])
    if (!Array.isArray(anotadas)) return null
    const aluguel = lerCaderno(caderno)
    return Object.fromEntries(
      meses.map(mes => [
        mes,
        totaisDoMes(
          mes,
          hoje,
          [],
          rec.lista,
          [...anotadas, ...entradasDoAluguel(aluguel, mes, hoje)],
          rec.fontes,
          rec.controle,
        ).entrou,
      ]),
    )
  } catch {
    return null
  }
}

function Estado({ carregando, erro, repetir }: { carregando: boolean; erro: unknown; repetir: () => void }) {
  if (carregando)
    return (
      <p className="resumo-esqueleto" role="status">
        Conferindo...
      </p>
    )
  if (erro)
    return (
      <p role="alert">
        Não foi possível conferir{' '}
        <Botao type="button" onClick={repetir}>
          Tentar de novo
        </Botao>
      </p>
    )
  return null
}

/** Entrou, saiu e sobrou (ou faltou). Sem o dado do que entrou, aparece só o que saiu, com o motivo. */
function EntrouSaiu({ entrou, saiu, sobrou }: { entrou: number | null; saiu: number; sobrou: number | null }) {
  if (entrou == null || sobrou == null)
    return (
      <p className="sub periodo-sem">
        O que entrou não aparece aqui: esse dado é só do casal ou ainda não foi cadastrado.
      </p>
    )
  return (
    <dl className="periodo-tres">
      <div>
        <dt>Entrou</dt>
        <dd>
          <Din v={entrou} />
        </dd>
      </div>
      <div>
        <dt>Saiu</dt>
        <dd>
          <Din v={saiu} />
        </dd>
      </div>
      <div className={sobrou < 0 ? 'faltou' : 'sobrou'}>
        <dt>{sobrou < 0 ? 'Faltou' : 'Sobrou'}</dt>
        <dd>
          <Din v={Math.abs(sobrou)} />
        </dd>
      </div>
    </dl>
  )
}

export function ResumoDoMesVista({ oculto }: { oculto: boolean }) {
  const { api, familia } = useSessaoAtual()
  const { resumo, versao } = useDadosDoDia()
  const hoje = hojeRecife()
  const mes = mesFechado(hoje)
  const r = useLeituraRemota(
    'resumo-mes',
    familia
      ? async () => {
          const [lanc, antes, entrou] = await Promise.all([
            lerLancamentosMes(api, familia.id, mes),
            lerLancamentosMes(api, familia.id, mesAntesDe(mes)),
            entrouPorMes(api, familia.id, [mes], hoje),
          ])
          return { lanc, antes, entrou: entrou ? entrou[mes] : null }
        }
      : null,
    [api, versao, mes],
    'lancamentos',
  )
  if (!r.dado) return <Estado carregando={r.carregando} erro={r.erro} repetir={r.repetir} />
  const s = resumoDoMes(mes, hoje, r.dado.lanc, r.dado.antes, r.dado.entrou, resumo?.envelopes ?? [])
  return <MesPronto s={s} oculto={oculto} />
}

function MesPronto({ s, oculto }: { s: ResumoMes; oculto: boolean }) {
  const esconde = (t: string) => (oculto ? mascararTexto(t) : t)
  if (!s.compras) return <p className="sub">Nenhum gasto anotado em {nomeDoMes(s.mes)}.</p>
  const teto = Math.max(...s.porPessoa.map(p => p.valor), 1)
  const antes = nomeDoMes(mesAntesDe(s.mes))
  return (
    <div className="periodo">
      <p className="semana-rot">Em {nomeDoMes(s.mes)} a casa gastou</p>
      <Din v={s.saiu} tam="hero" />
      {s.saiuAnterior > 0 && s.diferenca !== 0 && (
        <p className="sub semana-comp">
          <b>{esconde(`${reais(Math.abs(s.diferenca))} ${s.diferenca < 0 ? 'a menos' : 'a mais'}`)}</b> que em {antes}.
        </p>
      )}
      <EntrouSaiu entrou={s.entrou} saiu={s.saiu} sobrou={s.sobrou} />
      <h3 className="periodo-t">De qual limite saiu</h3>
      <ul className="periodo-barras-h">
        {s.porPessoa.map(p => (
          <li key={p.id}>
            <span className="n">{textoPrivado(p.nome, oculto)}</span>
            <Din v={p.valor} />
            <span className="b" aria-hidden="true">
              <i style={{ inlineSize: `${Math.max(3, (p.valor / teto) * 100)}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <h3 className="periodo-t">Onde pesou mais</h3>
      <ul className="list periodo-tipos">
        {s.tipos.map(t => (
          <li className="li" key={t.nome}>
            <span className="tile">{t.icone ? <Icone desenho={t.icone} /> : <Icone nome="gasto" />}</span>
            <span className="m">
              <b>{t.nome}</b>
              <small>{plural(t.n, 'compra', 'compras')}</small>
            </span>
            <Din v={t.valor} />
          </li>
        ))}
      </ul>
      <p className="sub periodo-rodape">
        {s.diasAnotados} de {plural(s.diasDoMes, 'dia', 'dias')} com gasto anotado.
      </p>
    </div>
  )
}

export function RetrospectivaVista({ oculto }: { oculto: boolean }) {
  const { api, familia } = useSessaoAtual()
  const { versao } = useDadosDoDia()
  const hoje = hojeRecife()
  const ano = anoDaRetrospectiva(hoje)
  const casal = familia?.papel === 'casal'
  const r = useLeituraRemota(
    'resumo-ano',
    familia
      ? async () => {
          const meses = mesesDoAno(ano).filter(m => m <= hoje.slice(0, 7))
          const [listas, entrou, guardado] = await Promise.all([
            Promise.all(meses.map(m => lerLancamentosMes(api, familia.id, m))),
            entrouPorMes(api, familia.id, meses, hoje),
            casal ? lerAplicacoes(api, familia.id).catch(() => null) : Promise.resolve(null),
          ])
          const porMes: Record<string, Lancamento[]> = Object.fromEntries(meses.map((m, i) => [m, listas[i]]))
          return { porMes, entrou, guardado }
        }
      : null,
    [api, versao, ano],
    'lancamentos',
  )
  if (!r.dado) return <Estado carregando={r.carregando} erro={r.erro} repetir={r.repetir} />
  const s = retrospectivaDoAno(ano, hoje, r.dado.porMes, r.dado.entrou)
  return <AnoPronto s={s} oculto={oculto} guardado={r.dado.guardado} />
}

function AnoPronto({
  s,
  oculto,
  guardado,
}: {
  s: Retrospectiva
  oculto: boolean
  guardado: { total: number; desdeInicio: number } | null
}) {
  const esconde = (t: string) => (oculto ? mascararTexto(t) : t)
  if (!s.compras) return <p className="sub">Nenhum gasto anotado em {s.ano}.</p>
  const teto = Math.max(...s.meses.map(m => m.saiu), 1)
  const fechado = s.ate.endsWith('-12-31')
  return (
    <div className="periodo">
      <p className="semana-rot">
        Em {s.ano} a casa gastou{fechado ? '' : `, até ${dataCurta(s.ate)}`}
      </p>
      <Din v={s.saiu} tam="hero" />
      <p className="sub">
        {plural(s.compras, 'compra', 'compras')} em {plural(s.mesesComGasto, 'mês', 'meses')} com anotação.
      </p>
      <ol
        className="semana-dias periodo-meses"
        style={{ ['--linha' as string]: '-1' }}
        aria-label="Gasto de cada mês do ano"
      >
        {s.meses.map((m, i) => (
          <li
            key={m.mes}
            className={m.futuro || !m.saiu ? 'sm-vazio' : m === s.maisCaro ? 'sm-passou' : 'sm-dentro'}
            aria-label={`${nomeDoMes(m.mes)}: ${m.futuro ? 'ainda não chegou' : m.saiu ? esconde(reais(m.saiu)) : 'sem anotação'}`}
          >
            <i style={{ blockSize: `${Math.max(m.saiu ? 6 : 0, (m.saiu / teto) * 100)}%` }} />
            <span aria-hidden="true">{INICIAIS_MES[i]}</span>
          </li>
        ))}
      </ol>
      <EntrouSaiu entrou={s.entrou} saiu={s.saiu} sobrou={s.sobrou} />
      <h3 className="periodo-t">Destaques do ano</h3>
      <dl className="periodo-destaques">
        {s.maisCaro && (
          <div>
            <dt>Mês mais caro</dt>
            <dd>
              {Maiuscula(nomeDoMes(s.maisCaro.mes))}: {esconde(reais(s.maisCaro.saiu))}
            </dd>
          </div>
        )}
        {s.maisBarato && (
          <div>
            <dt>Mês mais barato</dt>
            <dd>
              {Maiuscula(nomeDoMes(s.maisBarato.mes))}: {esconde(reais(s.maisBarato.saiu))}
            </dd>
          </div>
        )}
        {s.maiorCompra && (
          <div>
            <dt>Maior compra</dt>
            <dd>
              {textoPrivado(s.maiorCompra.descricao || 'Sem nome', oculto)}, em {dataCurta(s.maiorCompra.data)}:{' '}
              {esconde(reais(s.maiorCompra.valor))}
            </dd>
          </div>
        )}
        {s.repetido && (
          <div>
            <dt>O que mais voltou</dt>
            <dd>
              {textoPrivado(s.repetido.nome, oculto)}: {plural(s.repetido.n, 'vez', 'vezes')},{' '}
              {esconde(reais(s.repetido.total))}
            </dd>
          </div>
        )}
        <div>
          <dt>Dias com gasto anotado</dt>
          <dd>{s.diasAnotados}</dd>
        </div>
        {guardado && (
          <div>
            <dt>Guardado hoje</dt>
            <dd>
              {esconde(reais(guardado.total))}. Rendeu {esconde(reais(guardado.desdeInicio))} desde o início.
            </dd>
          </div>
        )}
      </dl>
    </div>
  )
}
