// O teste de frequência dos serviços, no Custo da casa. Nada é gravado: o combinado de verdade não muda.
import { useOlhoApp } from '../app/contexto'
import {
  cortePorMes,
  mesDaCasa,
  servicosComPreco,
  type FontesDaCasa,
  type Frequencia,
  type MesDaCasa,
  type Teste,
} from '../lib/custoDaCasa'
import { reais, todoDia } from '../lib/formato'
import { LUGAR, nomeDoMes } from '../lib/frasesDoCustoDaCasa'
import { textoPrivado } from '../lib/olho'
import { Botao } from './base'

export type AbrirAba = (aba: 'prestadores' | 'folha') => void
const FREQUENCIAS: [Frequencia, string][] = [
  ['semana', 'Toda semana'],
  ['quinzena', 'A cada 15 dias'],
  ['quatro', 'A cada 4 semanas'],
]

function RespostaDoTeste(p: { f: FontesDaCasa; m: MesDaCasa; teste: Teste; em2029: (t: Teste) => number | null }) {
  const { oculto } = useOlhoApp()
  if (!Object.keys(p.teste).length) return <p className="custo-resposta">Toque em uma opção e veja a resposta aqui.</p>
  if (oculto) return <p className="custo-resposta">Valores escondidos.</p>
  const base = mesDaCasa(p.f, p.m.mes)
  const efeito = p.em2029(p.teste)
  return (
    <>
      <div className="custo-resposta bom">
        <p>
          <b>
            {efeito === null
              ? 'Não deu para calcular o efeito em 2029.'
              : `2029 ganha ${reais(Math.round(efeito))} por mês (estimativa).`}
          </b>
        </p>
        <p>
          Em média, saem {reais(cortePorMes(p.f, p.teste))} a menos por mês.
          {efeito !== null && ' Vale se a mudança durar até lá.'}
        </p>
      </div>
      <div className="custo-par">
        <p>
          <span className="sub">{nomeDoMes(p.m.mes)}</span>
          <b>{reais(p.m.total ?? 0)}</b>
          <span className="sub">era {reais(base.total ?? 0)}</span>
        </p>
        <p>
          <span className="sub">semana que aperta</span>
          <b>{reais(p.m.apertam[0]?.total ?? 0)}</b>
          <span className="sub">era {reais(base.apertam[0]?.total ?? 0)}</span>
        </p>
      </div>
    </>
  )
}

export function TesteDeFrequencia(p: {
  f: FontesDaCasa
  m: MesDaCasa
  teste: Teste
  mudar: (t: Teste) => void
  em2029: (t: Teste) => number | null
  abrir: AbrirAba
}) {
  const servicos = servicosComPreco(p.f)
  function escolher(id: string, v: Frequencia) {
    const novo = { ...p.teste, [id]: v }
    if (v === 'semana') delete novo[id]
    p.mudar(novo)
  }
  return (
    <section className="card custo" aria-labelledby="custoTeste">
      <h2 id="custoTeste">E se a casa mudar um pouco?</h2>
      <p className="sub">É só um teste. Os dias combinados não mudam e nada fica guardado.</p>
      {servicos.length ? (
        <>
          {servicos.map(s => (
            <div className="custo-grupo" key={s.id}>
              <p>
                <b>{textoPrivado(s.nome)}</b>{' '}
                <span className="sub">
                  hoje, {todoDia(s.dia)}, {reais(s.valor)} por visita
                </span>
              </p>
              <div className="custo-escolha" role="group" aria-label={textoPrivado(`Frequência de ${s.nome}`)}>
                {FREQUENCIAS.map(([v, texto]) => (
                  <Botao key={v} aria-pressed={(p.teste[s.id] ?? 'semana') === v} onClick={() => escolher(s.id, v)}>
                    {texto}
                  </Botao>
                ))}
              </div>
            </div>
          ))}
          <div className="custo-pilha" role="status">
            <RespostaDoTeste f={p.f} m={p.m} teste={p.teste} em2029={p.em2029} />
          </div>
          {Object.keys(p.teste).length > 0 && <Botao onClick={() => p.mudar({})}>Voltar ao que é hoje</Botao>}
        </>
      ) : (
        <>
          <p>Falta informar um serviço com o valor por visita.</p>
          <Botao onClick={() => p.abrir('prestadores')}>{LUGAR.servicos}</Botao>
        </>
      )}
    </section>
  )
}
