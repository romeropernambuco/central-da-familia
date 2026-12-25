import { useState } from 'react'
import { ArrowRight, Trophy, Wrench } from 'lucide-react'
import { useDadosDoDia, useOlhoApp, useSessaoAtual } from '../app/contexto'
import { useLeituraRemota } from '../app/useLeituraRemota'
import { dataCurta, hojeRecife, mesLongo, plural, reais } from '../lib/formato'
import { mascararTexto } from '../lib/olho'
import { lerLancamentosMes } from '../lib/resumo/leituras'
import { Botao, Din, Sheet } from './base'
import {
  consertoDaSemana,
  falasDaEquipe,
  fraseComparacao,
  resumoDaSemana,
  semanaFechada,
  vitoriaDaSemana,
  type ResumoSemana,
} from './resumoSemanaDados'
import { ResumoDoMesVista, RetrospectivaVista } from './ResumoPeriodos'
import { anoDaRetrospectiva, mesFechado } from './resumoPeriodoDados'
import './resumo-semana.css'

const INICIAIS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

/** Os meses que a semana e a semana anterior tocam (1 ou 2). */
function mesesDaSemana(hoje: string): string[] {
  const { de, ate } = semanaFechada(hoje)
  const antes = new Date(Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10) - 7)).toISOString().slice(0, 7)
  return [...new Set([antes, de.slice(0, 7), ate.slice(0, 7)])]
}

/**
 * Resumo da semana (25/12/2026): cartão no Início que abre a semana fechada de 2 jeitos, à escolha de quem olha.
 * "Cartaz": 1 número, os 7 dias, 1 vitória e 1 conserto. "Equipe": a mesma semana contada pela equipe.
 * Só lê o que o app já lê; não grava nada. Quem ajuda na casa não chega aqui (o Início não abre para a equipe).
 */
export function ResumoDaSemana() {
  const { api, familia } = useSessaoAtual()
  const { resumo, versao } = useDadosDoDia()
  const { oculto } = useOlhoApp()
  const [aberto, setAberto] = useState(false)
  const hoje = hojeRecife()
  const r = useLeituraRemota(
    'inicio-semana',
    familia
      ? async () => (await Promise.all(mesesDaSemana(hoje).map(m => lerLancamentosMes(api, familia.id, m)))).flat()
      : null,
    [api, versao, hoje],
    'lancamentos',
  )
  if (!familia || familia.papel === 'equipe') return null
  const s = r.dado ? resumoDaSemana(r.dado, resumo?.envelopes ?? [], hoje) : null
  const periodo = (() => {
    const { de, ate } = semanaFechada(hoje)
    return `${dataCurta(de)} a ${dataCurta(ate)}`
  })()
  return (
    <section className="card semana-cartao" aria-labelledby="semanaT">
      <div className="card-h">
        <h2 id="semanaT">Resumo da semana</h2>
        <span className="semana-periodo">{periodo}</span>
      </div>
      {r.carregando && !s ? (
        <p className="resumo-esqueleto" role="status">
          Conferindo...
        </p>
      ) : r.erro && !s ? (
        <p role="alert">
          Não foi possível conferir{' '}
          <Botao type="button" onClick={r.repetir}>
            Tentar de novo
          </Botao>
        </p>
      ) : s && s.compras ? (
        <>
          <p className="semana-rot">A casa gastou</p>
          <Din v={s.total} tam="big" />
          <Comparacao s={s} oculto={oculto} />
          <button type="button" className="btn primary semana-abrir" onClick={() => setAberto(true)}>
            Abrir o resumo <ArrowRight size={20} aria-hidden="true" />
          </button>
          <p className="sub semana-tambem">Dentro tem também o mês e o ano.</p>
        </>
      ) : s ? (
        <p className="sub">Nenhum gasto anotado nessa semana.</p>
      ) : null}
      {aberto && s && <FolhaDaSemana s={s} periodo={periodo} oculto={oculto} fechar={() => setAberto(false)} />}
    </section>
  )
}

function Comparacao({ s, oculto }: { s: ResumoSemana; oculto: boolean }) {
  const c = fraseComparacao(s)
  if (!c) return null
  return (
    <p className="sub semana-comp">
      <b>{oculto ? mascararTexto(c.forte) : c.forte}</b>
      {c.resto}
    </p>
  )
}

function FolhaDaSemana({
  s,
  periodo,
  oculto,
  fechar,
}: {
  s: ResumoSemana
  periodo: string
  oculto: boolean
  fechar: () => void
}) {
  const [periodo2, setPeriodo2] = useState<'semana' | 'mes' | 'ano'>('semana')
  const [jeito, setJeito] = useState<'cartaz' | 'equipe'>('cartaz')
  const esconde = (t: string) => (oculto ? mascararTexto(t) : t)
  const hoje = hojeRecife()
  const titulo =
    periodo2 === 'semana'
      ? 'Resumo da semana'
      : periodo2 === 'mes'
        ? `Resumo de ${mesLongo(mesFechado(hoje) + '-01')}`
        : `Retrospectiva de ${anoDaRetrospectiva(hoje)}`
  return (
    <Sheet titulo={titulo} subtitulo={periodo2 === 'semana' ? periodo : undefined} fechar={fechar}>
      <div className="seg semana-periodos" role="group" aria-label="Qual período ver">
        <button type="button" aria-pressed={periodo2 === 'semana'} onClick={() => setPeriodo2('semana')}>
          Semana
        </button>
        <button type="button" aria-pressed={periodo2 === 'mes'} onClick={() => setPeriodo2('mes')}>
          Mês
        </button>
        <button type="button" aria-pressed={periodo2 === 'ano'} onClick={() => setPeriodo2('ano')}>
          Ano
        </button>
      </div>
      {periodo2 === 'semana' && (
        <>
          <div className="pills semana-jeito" role="group" aria-label="Como ver a semana">
            <button type="button" className="pill" aria-pressed={jeito === 'cartaz'} onClick={() => setJeito('cartaz')}>
              Cartaz
            </button>
            <button type="button" className="pill" aria-pressed={jeito === 'equipe'} onClick={() => setJeito('equipe')}>
              Equipe
            </button>
          </div>
          {jeito === 'cartaz' ? (
            <Cartaz s={s} oculto={oculto} esconde={esconde} />
          ) : (
            <Equipe s={s} oculto={oculto} esconde={esconde} />
          )}
        </>
      )}
      {periodo2 === 'mes' && <ResumoDoMesVista oculto={oculto} />}
      {periodo2 === 'ano' && <RetrospectivaVista oculto={oculto} />}
      <a className="btn line semana-gastos" href="#/lancamentos" onClick={fechar}>
        Ver tudo em Gastos <ArrowRight size={20} aria-hidden="true" />
      </a>
    </Sheet>
  )
}

function Cartaz({ s, oculto, esconde }: { s: ResumoSemana; oculto: boolean; esconde: (t: string) => string }) {
  const teto = Math.max(s.valorDoDia, ...s.dias.map(d => d.valor), 1)
  const vitoria = vitoriaDaSemana(s)
  const conserto = consertoDaSemana(s, oculto)
  return (
    <div className="semana-cartaz">
      <p className="semana-rot">A casa gastou</p>
      <Din v={s.total} tam="hero" />
      <Comparacao s={s} oculto={oculto} />
      <ol
        className="semana-dias"
        style={{ ['--linha' as string]: s.valorDoDia > 0 ? String(s.valorDoDia / teto) : '-1' }}
        aria-label="Gasto de cada dia da semana"
      >
        {s.dias.map((d, i) => (
          <li
            key={d.data}
            className={`sm-${d.estado}`}
            aria-label={`${dataCurta(d.data)}: ${d.estado === 'vazio' ? 'sem anotação' : esconde(reais(d.valor))}${d.estado === 'passou' ? ', passou do valor do dia' : ''}`}
          >
            <i style={{ blockSize: `${Math.max(d.estado === 'vazio' ? 0 : 6, (d.valor / teto) * 100)}%` }} />
            <span aria-hidden="true">{INICIAIS[i]}</span>
          </li>
        ))}
      </ol>
      <p className="semana-leg">
        <span className="sm-dentro">{plural(s.dentro, 'dia dentro', 'dias dentro')}</span>
        {s.passaram > 0 && <span className="sm-passou">{plural(s.passaram, 'passou', 'passaram')}</span>}
        {s.semAnotar > 0 && <span className="sm-vazio">{s.semAnotar} sem anotar</span>}
        {s.valorDoDia > 0 && <span className="sm-linha">valor do dia: {esconde(reais(s.valorDoDia))}</span>}
      </p>
      {vitoria && (
        <div className="semana-nota">
          <Trophy size={20} aria-hidden="true" />
          <p>
            <b>Vitória</b>
            {esconde(vitoria)}
          </p>
        </div>
      )}
      {conserto && (
        <div className="semana-nota conserto">
          <Wrench size={20} aria-hidden="true" />
          <p>
            <b>Conserto</b>
            {esconde(conserto)}
          </p>
        </div>
      )}
    </div>
  )
}

function Equipe({ s, oculto, esconde }: { s: ResumoSemana; oculto: boolean; esconde: (t: string) => string }) {
  return (
    <ul className="semana-equipe">
      {falasDaEquipe(s, oculto).map(f => (
        <li key={f.quem}>
          <img src={`./orcamento-3d/retrato-${f.retrato}.webp`} alt="" width={48} height={48} loading="lazy" />
          <p>
            <b>{f.quem}</b>
            {esconde(f.fala)}
          </p>
        </li>
      ))}
    </ul>
  )
}
