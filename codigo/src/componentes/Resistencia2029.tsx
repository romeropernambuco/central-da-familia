// "E se 2029 vier pior que o previsto?" Mora dentro do cartão Rumo a 2029, só no Planejamento.
// Duas frases à vista; os controles, o gráfico e as perguntas ficam fechados (regra do dono de 22/11).
import { useMemo, useState, type ReactNode } from 'react'
import { useOlhoApp } from '../app/contexto'
import type { FuturoEntrada } from '../lib/futuro'
import {
  medir2029,
  PROBLEMA_PEQUENO,
  problemasPequenos,
  testarResistencia,
  type Choque,
  type Medida,
  type Queda,
  type Resistencia,
} from '../lib/resistencia2029'
import { Din } from './base'

type Controle = 'gasto' | 'juros' | 'inflacao' | 'vazio'
type Teste = Record<Controle, number>
const NADA: Teste = { gasto: 0, juros: 0, inflacao: 0, vazio: 0 }

const numero = (n: number) => Math.abs(n).toLocaleString('pt-BR')
const mesNome = (m: string) =>
  `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(m.slice(5)) - 1]}/${m.slice(0, 4)}`
/** Valor inteiro em reais: para baixo no que cabe, para cima no que falta. Nunca promete a mais. */
const Reais = ({ c, cima = false }: { c: number; cima?: boolean }) => (
  <Din v={cima ? Math.ceil(c / 100) : Math.floor(c / 100)} />
)
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const nomes = (q: Queda) => q.problemas.map(p => p.texto).join(' e ')

/** A frase que diz o que a família aguenta. */
function FraseResistencia({ r }: { r: Resistencia }) {
  const pior = r.quedas[0]
  if (!pior) return <>Aguenta qualquer problema pequeno, e até dois juntos.</>
  const falta = (
    <>
      faltariam <Reais c={pior.falta} cima /> por mês
    </>
  )
  if (r.situacao === 'nao fecha')
    return (
      <>
        Hoje a conta ainda não fecha. O problema que mais pesaria: {nomes(pior)}. Nesse caso, {falta}.
      </>
    )
  if (r.situacao === 'sozinho')
    return (
      <>
        {r.quedas.length === 1
          ? 'Um problema sozinho já derruba: '
          : `${r.quedas.length} problemas derrubam sozinhos. O pior: `}
        {nomes(pior)}. Nesse caso, {falta}.
      </>
    )
  return r.quedas.length === 1 ? (
    <>
      Aguenta qualquer problema pequeno sozinho. {maiuscula(nomes(pior))}, juntos, derrubam: {falta}.
    </>
  ) : (
    <>
      Aguenta qualquer problema pequeno sozinho, mas {r.quedas.length} duplas derrubam. A pior: {nomes(pior)}. Nesse
      caso, {falta}.
    </>
  )
}

function textoDoControle(c: Controle, v: number): string {
  if (v === 0) return 'como no plano'
  if (c === 'vazio') return `mais ${v} ${v === 1 ? 'mês' : 'meses'} por ano`
  if (c === 'gasto') return `${numero(v)}% ${v > 0 ? 'maior' : 'menor'}`
  return `${numero(v)} ${Math.abs(v) <= 1 ? 'ponto' : 'pontos'} a ${v > 0 ? 'mais' : 'menos'}`
}
const CONTROLES: { id: Controle; nome: string; min: number; max: number; passo: number }[] = [
  { id: 'gasto', nome: 'Gasto da família', min: -30, max: 30, passo: 1 },
  { id: 'juros', nome: 'Juros por ano', min: -4, max: 2, passo: 0.5 },
  { id: 'inflacao', nome: 'Inflação por ano', min: -2, max: 4, passo: 0.5 },
  { id: 'vazio', nome: 'Imóveis alugados vazios', min: 0, max: 12, passo: 1 },
]

/** O resultado do que a pessoa montou nos controles. */
function Resultado({ m }: { m: Medida }) {
  return (
    <p className="rumo-teste-resultado" role="status">
      {m.falta > 0 ? (
        <>
          Não fecha: faltam <Reais c={m.falta} cima /> por mês.
        </>
      ) : (
        <>
          {m.gasto > m.cabe ? 'Fecha, mas usa a margem de segurança.' : 'Fecha com margem de segurança.'} O gasto é{' '}
          <Reais c={m.gasto} cima /> e {m.cabe > 0 ? <Reais c={m.cabe} /> : 'nada'} caberia com a margem inteira.
        </>
      )}
    </p>
  )
}

function GraficoPatrimonio({ base, m, mudou }: { base: Medida; m: Medida; mudou: boolean }) {
  const ano0 = Number(m.desde.slice(0, 4))
  const ultimo = m.patrimonio.length - 1
  const teto = Math.max(1, ...base.patrimonio, ...m.patrimonio)
  const pontos = (v: number[]) => v.map((x, i) => `${(i * 360) / ultimo},${98 - (x / teto) * 92}`).join(' ')
  const acaba = m.patrimonio.findIndex(x => x <= 0)
  const inicio = m.patrimonio[0]
  const fim = m.patrimonio[ultimo]
  const resposta: ReactNode =
    inicio <= 0 ? (
      'Não há dinheiro guardado para acompanhar.'
    ) : acaba > 0 ? (
      `Encolhe até acabar por volta de ${ano0 + acaba}.`
    ) : (
      <>
        {fim >= inicio ? 'Cresce' : 'Encolhe'}: de <Reais c={inicio} /> em {ano0} para <Reais c={fim} /> em{' '}
        {ano0 + ultimo}.
      </>
    )
  return (
    <figure className="rumo-grafico">
      <h3>O patrimônio cresce ou encolhe com este gasto?</h3>
      <p>{resposta}</p>
      <svg
        viewBox="0 0 360 100"
        role="img"
        aria-label={`Patrimônio estimado de ${ano0} a ${ano0 + ultimo}; a resposta está escrita acima`}
      >
        <line x1="0" y1="98" x2="360" y2="98" stroke="currentColor" />
        {mudou && (
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="4 4"
            points={pontos(base.patrimonio)}
          />
        )}
        <polyline
          fill="none"
          stroke={fim < inicio ? 'var(--warn)' : 'var(--accent)'}
          strokeWidth="3"
          points={pontos(m.patrimonio)}
        />
      </svg>
      <figcaption>
        {ano0} a {ano0 + ultimo}, em dinheiro de {mesNome(m.desde)}. Estimativa.
        {mudou && ' Linha pontilhada: o plano como está. Linha cheia: o seu teste.'}
      </figcaption>
    </figure>
  )
}

const PERGUNTAS = ['Quanto cabe?', 'O que derruba 2029?', 'Qual a menor mudança que fecha a conta?']

function Resposta({ qual, m, r, mudou }: { qual: number; m: Medida; r: Resistencia; mudou: boolean }) {
  const no = mudou ? 'No teste que você montou' : 'No plano de hoje'
  const passa = m.gasto - m.cabe
  if (qual === 0)
    return (
      <p>
        {no},{' '}
        {m.cabe > 0 ? (
          <>
            cabem até <Reais c={m.cabe} /> por mês, com margem de segurança.
          </>
        ) : (
          'ainda não cabe gasto com margem de segurança.'
        )}{' '}
        Quem paga: o que rende o guardado, os aluguéis com contrato e a renda certa do Objetivo.
      </p>
    )
  if (qual === 1)
    return (
      <>
        <p>
          <FraseResistencia r={r} /> Vale para o plano de hoje, sem o que você mexeu nos controles.
        </p>
        {r.quedas.length > 1 && (
          <ul>
            {r.quedas.slice(0, 5).map(q => (
              <li key={q.problemas.map(p => p.id).join('+')}>
                {maiuscula(nomes(q))}: faltariam <Reais c={q.falta} cima /> por mês.
              </li>
            ))}
          </ul>
        )}
      </>
    )
  return passa > 0 ? (
    <p>
      {no}, gastar <Reais c={passa} cima /> a menos por mês ({numero(Math.ceil((passa / m.gasto) * 1000) / 10)}% do
      gasto) fecha a conta com a margem inteira.
    </p>
  ) : (
    <p>{no}, nenhuma. O gasto já cabe, com margem de segurança.</p>
  )
}

export function Resistencia2029({ entrada }: { entrada: FuturoEntrada }) {
  const { oculto } = useOlhoApp()
  return oculto ? null : <Bloco entrada={entrada} />
}

function Bloco({ entrada }: { entrada: FuturoEntrada }) {
  const r = useMemo(() => testarResistencia(entrada), [entrada])
  if (r.situacao === 'sem gasto') return null
  const ano = r.base.desde.slice(0, 4)
  return (
    <div className="rumo-resistencia" data-bloco="resistencia2029">
      <p>
        {r.base.cabe > 0 ? (
          <>
            <b>
              Cabe gastar até <Reais c={r.base.cabe} /> por mês em {ano}
            </b>
            , com margem de segurança.
          </>
        ) : (
          <b>Ainda não cabe gasto com margem de segurança em {ano}.</b>
        )}
      </p>
      <p>
        <FraseResistencia r={r} /> <span className="sub">Estimativa.</span>
      </p>
      <details>
        <summary>Testar {ano}</summary>
        <Testador entrada={entrada} r={r} />
      </details>
    </div>
  )
}

function Testador({ entrada, r }: { entrada: FuturoEntrada; r: Resistencia }) {
  const [teste, setTeste] = useState<Teste>(NADA)
  const [pergunta, setPergunta] = useState<number | null>(null)
  const temImovel = useMemo(() => problemasPequenos(entrada).some(p => p.id.startsWith('imovel:')), [entrada])
  const mudou = CONTROLES.some(c => teste[c.id] !== 0)
  const m = useMemo(() => {
    const choque: Choque = teste
    return mudou ? medir2029(entrada, choque) : r.base
  }, [entrada, teste, mudou, r])
  return (
    <div className="rumo-teste">
      <p className="sub">Mexa à vontade: é só um teste. Nada muda no plano da família.</p>
      {CONTROLES.filter(c => c.id !== 'vazio' || temImovel).map(c => (
        <label key={c.id}>
          <span className="rumo-teste-nome">
            <span>{c.nome}</span>
            <b>{textoDoControle(c.id, teste[c.id])}</b>
          </span>
          <input
            type="range"
            min={c.min}
            max={c.max}
            step={c.passo}
            value={teste[c.id]}
            aria-valuetext={textoDoControle(c.id, teste[c.id])}
            onChange={ev => {
              const v = Number(ev.target.value)
              setTeste(t => ({ ...t, [c.id]: v }))
            }}
          />
        </label>
      ))}
      <Resultado m={m} />
      {mudou && (
        <button className="btn line" type="button" onClick={() => setTeste(NADA)}>
          Voltar ao plano
        </button>
      )}
      <GraficoPatrimonio base={r.base} m={m} mudou={mudou} />
      <div className="rumo-perguntas" role="group" aria-label="Perguntas prontas">
        {PERGUNTAS.map((p, i) => (
          <button
            key={p}
            className="btn line"
            type="button"
            aria-pressed={pergunta === i}
            onClick={() => setPergunta(pergunta === i ? null : i)}
          >
            {p}
          </button>
        ))}
      </div>
      <div aria-live="polite">{pergunta !== null && <Resposta qual={pergunta} m={m} r={r} mudou={mudou} />}</div>
      <DeOndeVem desde={r.base.desde} />
    </div>
  )
}

function DeOndeVem({ desde }: { desde: string }) {
  const P = PROBLEMA_PEQUENO
  return (
    <details>
      <summary>De onde vêm esses números?</summary>
      <p className="sub">
        Fato: os saldos, os aluguéis com contrato e o gasto que a família cadastrou. Estimativa: juros e inflação dos
        próximos anos. A conta é a mesma do Rumo a 2029, em dinheiro de {mesNome(desde)}.
      </p>
      <p className="sub">
        Problema pequeno é: juros {numero(P.juros)} ponto menores, inflação {numero(P.inflacao)} ponto maior, um imóvel
        alugado vazio {P.vazio} meses por ano ou gasto {P.gasto}% maior. Derruba quando a margem de segurança acaba e
        ainda falta.
      </p>
      <p className="sub">
        A taxa já contratada de uma aplicação não muda no teste. Imóvel vazio continua pagando os custos. O gráfico
        supõe que os contratos de aluguel são renovados.
      </p>
    </details>
  )
}
