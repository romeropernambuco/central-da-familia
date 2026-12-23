// Dinheiro que escapa (dono, 23/12/2026): o que subiu, o que sai todo mês e o que parece anotado duas vezes.
// A conta mora em lib/dinheiroQueEscapa.ts. Aqui a pessoa decide: nada sai da lista sem o toque dela.
import { useCallback, useMemo, useState } from 'react'
import type { Lancamento } from '../api/tipos'
import { useAcoes, useDadosDoDia, useOlhoApp, useSessaoAtual } from '../app/contexto'
import { useConfig } from '../app/useConfig'
import { useFuturo } from '../app/useDados2'
import { useLeituraRemota } from '../app/useLeituraRemota'
import {
  AUMENTO_MINIMO,
  dinheiroQueEscapa,
  efeitoDeCortar,
  historiaDoGasto,
  type DinheiroQueEscapa as Achados,
  type MesDoGasto,
  type SaiTodoMes,
  type Subiu,
} from '../lib/dinheiroQueEscapa'
import { dataCurta, hojeRecife, mesAnterior, mesCurto, mesLongo, reais } from '../lib/formato'
import {
  chaveDobro,
  chaveSubiu,
  chaveTodoMes,
  PERGUNTAS,
  recadoDoEscapa,
  responderGastos,
  type Escolhas,
  type Pergunta,
} from '../lib/frasesDoEscapa'
import { textoPrivado } from '../lib/olho'
import { Botao } from './base'
import './dinheiro-que-escapa.css'

const NENHUMA: Escolhas = {}
const MESES_LIDOS = 5

/** O que cada parte precisa: as respostas guardadas e a conta de 2029 (em reais; null = não dá para calcular). */
interface Mesa {
  escolhas: Escolhas
  escolher: (pergunta: string, resposta: string) => void
  parado: boolean
  em2029: (porMes: number) => number | null
}

function Escolha(p: { mesa: Mesa; pergunta: string; rotulo: string; opcoes: [string, string][] }) {
  const { escolhas, escolher, parado } = p.mesa
  return (
    <div className="escapa-escolha" role="group" aria-label={textoPrivado(p.rotulo)}>
      {p.opcoes.map(([valor, texto]) => (
        <Botao
          key={valor}
          aria-pressed={escolhas[p.pergunta] === valor}
          disabled={parado}
          onClick={() => escolher(p.pergunta, valor)}
        >
          {texto}
        </Botao>
      ))}
    </div>
  )
}

function OQueSubiu({ lista, mes, mesa }: { lista: Subiu[]; mes: string; mesa: Mesa }) {
  const { oculto } = useOlhoApp()
  return (
    <section aria-labelledby="escapaSubiu">
      <h3 id="escapaSubiu">O que subiu</h3>
      <p className="sub">
        Comparei {mesLongo(mes)} com a média dos 3 meses de antes. Só entra o que passou de R$ {AUMENTO_MINIMO} por mês.
      </p>
      <ul>
        {lista.map(x => {
          const pergunta = chaveSubiu(mes, x)
          const volta = mesa.escolhas[pergunta] === 'volta'
          const efeito = mesa.em2029(x.aumento)
          return (
            <li key={x.nome}>
              <p className="escapa-cab">
                <b>{textoPrivado(x.nome)}</b>
                <b className="escapa-subiu">
                  + {reais(x.aumento)} por mês, {textoPrivado(`${x.pct}%`)} a mais
                </b>
              </p>
              <p className="sub">
                De {reais(x.antes)} para {reais(x.agora)}.{' '}
                {oculto
                  ? 'Motivo escondido.'
                  : x.motivo === 'mais vezes'
                    ? 'Vocês compraram mais vezes.'
                    : 'Cada compra saiu mais cara.'}
              </p>
              {efeito !== null && (
                <p className={volta ? 'escapa-ganha' : undefined}>
                  {volta ? 'Devolve' : 'Tira'} {reais(Math.round(efeito))} por mês {volta ? 'a' : 'de'} 2029.
                </p>
              )}
              <Escolha
                mesa={mesa}
                pergunta={pergunta}
                rotulo={`O que fazer com ${x.nome}`}
                opcoes={[
                  ['volta', 'Voltar ao que era'],
                  ['fica', 'Fica assim'],
                ]}
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function DeRepenteOuAosPoucos({ lista, historia }: { lista: Subiu[]; historia: (nome: string) => MesDoGasto[] }) {
  const { oculto } = useOlhoApp()
  const [escolhido, setEscolhido] = useState('')
  const item = lista.find(x => x.nome === escolhido) ?? lista[0]
  const meses = historia(item.nome)
  const maior = Math.max(...meses.map(m => m.total))
  const antes = meses.slice(0, -1).map(m => m.total)
  const parecido = Math.max(...antes) - Math.min(...antes) <= Math.max(...antes) * 0.1
  return (
    <section aria-labelledby="escapaGrafico">
      <h3 id="escapaGrafico">Subiu de repente ou vem subindo?</h3>
      {oculto ? (
        <p className="sub">Gráfico escondido.</p>
      ) : (
        <>
          {lista.length > 1 && (
            <div className="escapa-escolha">
              {lista.map(x => (
                <Botao key={x.nome} aria-pressed={x === item} onClick={() => setEscolhido(x.nome)}>
                  {textoPrivado(x.nome)}
                </Botao>
              ))}
            </div>
          )}
          <div
            className="escapa-barras"
            role="img"
            aria-label={meses.map(m => `${mesLongo(`${m.mes}-01`)}: ${reais(m.total)}`).join(', ')}
          >
            {meses.map(m => (
              <div key={m.mes}>
                <b>{reais(Math.round(m.total))}</b>
                <i style={{ height: `${(m.total / maior) * 110}px` }} />
                <span>{mesCurto(`${m.mes}-01`)}</span>
              </div>
            ))}
          </div>
          <p>
            <b>
              {parecido
                ? 'De repente: ficou parecido por 3 meses e subiu no último.'
                : 'Já mudava de um mês para o outro antes de subir.'}
            </b>
          </p>
        </>
      )}
    </section>
  )
}

function EmDobro(p: {
  pares: [Lancamento, Lancamento][]
  mesa: Mesa
  podeApagar: (l: Lancamento) => boolean
  apagar: (l: Lancamento) => void
}) {
  return (
    <section aria-labelledby="escapaDobro">
      <h3 id="escapaDobro">Parece anotado duas vezes</h3>
      <p className="sub">Mesmo valor, com até 3 dias de diferença. Quem decide são vocês.</p>
      <ul>
        {p.pares.map(par => {
          const some = [par[1], par[0]].find(p.podeApagar)
          const nome = par[0].descricao || 'Gasto'
          return (
            <li key={chaveDobro(par)}>
              <div className="escapa-par">
                {par.map(l => (
                  <p key={l.id}>
                    <b>{textoPrivado(l.descricao || 'Gasto')}</b>
                    <span>{reais(l.valor)}</span>
                    <span>{textoPrivado(`em ${dataCurta(l.data)}`)}</span>
                  </p>
                ))}
              </div>
              <div className="escapa-escolha" role="group" aria-label={textoPrivado(`${nome}: é a mesma conta?`)}>
                {some && (
                  <Botao disabled={p.mesa.parado} onClick={() => p.apagar(some)}>
                    É a mesma
                  </Botao>
                )}
                <Botao disabled={p.mesa.parado} onClick={() => p.mesa.escolher(chaveDobro(par), 'duas')}>
                  São duas
                </Botao>
              </div>
              <p className="sub">
                {some
                  ? 'Se for a mesma, uma delas vai para a Lixeira. Dá para desfazer.'
                  : 'Se for a mesma, quem anotou precisa apagar uma delas.'}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function SaiTodoMesLista({ lista, mesa }: { lista: SaiTodoMes[]; mesa: Mesa }) {
  const fixas = lista.filter(x => x.jeito === 'assinatura')
  const outros = lista.filter(x => x.jeito === 'costume')
  return (
    <section aria-labelledby="escapaTodoMes">
      <h3 id="escapaTodoMes">Sai todo mês. Vocês ainda usam?</h3>
      <p className="sub">Quase o mesmo valor, uma vez por mês.</p>
      {!fixas.length && <p>Não achei nenhum gasto assim nos últimos 3 meses.</p>}
      <ul>
        {fixas.map(x => {
          const efeito = mesa.em2029(x.porMes)
          return (
            <li key={x.nome}>
              <p>
                <b>{textoPrivado(x.nome)}</b>
              </p>
              <p className="sub">
                {reais(x.porMes)} por mês.
                {efeito !== null && ` Sem esse gasto, 2029 ganha ${reais(Math.round(efeito))} por mês.`}
              </p>
              <Escolha
                mesa={mesa}
                pergunta={chaveTodoMes(x)}
                rotulo={`Vocês usam ${x.nome}?`}
                opcoes={[
                  ['usa', 'Usamos'],
                  ['cancela', 'Não usamos'],
                ]}
              />
              {mesa.escolhas[chaveTodoMes(x)] === 'cancela' && (
                <p className="escapa-ganha">Falta cancelar com a empresa. O app não cancela sozinho.</p>
              )}
            </li>
          )
        })}
      </ul>
      {!!outros.length && (
        <details>
          <summary>Ver os outros gastos de todo mês</summary>
          {outros.map(x => (
            <p key={x.nome} className="escapa-cab">
              <span>{textoPrivado(x.nome)}</span>
              <b>{reais(x.porMes)}</b>
            </p>
          ))}
        </details>
      )}
    </section>
  )
}

function PergunteAosGastos(p: { achados: Achados; historia: (nome: string) => MesDoGasto[]; em2029: Mesa['em2029'] }) {
  const [aberta, setAberta] = useState<Pergunta | null>(null)
  return (
    <section aria-labelledby="escapaPerguntas">
      <h3 id="escapaPerguntas">Pergunte aos gastos</h3>
      <div className="escapa-escolha escapa-perguntas">
        {(Object.keys(PERGUNTAS) as Pergunta[]).map(k => (
          <Botao key={k} aria-pressed={aberta === k} onClick={() => setAberta(aberta === k ? null : k)}>
            {PERGUNTAS[k]}
          </Botao>
        ))}
      </div>
      <div role="status">
        {aberta && responderGastos(aberta, p.achados, p.historia, p.em2029).map(f => <p key={f}>{f}</p>)}
        {aberta && <p className="sub">Fato: só o que vocês anotaram. O efeito em 2029 é estimativa.</p>}
      </div>
    </section>
  )
}

/** Lê o mês de hoje e os 4 anteriores e faz a conta. */
function useAchados() {
  const { api, familia } = useSessaoAtual()
  const { versao, resumo } = useDadosDoDia()
  const { ent } = useFuturo()
  const hoje = hojeRecife()
  const nomeDoLimite = useCallback((id: string) => resumo?.envelopes.find(e => e.id === id)?.nome ?? null, [resumo])
  const leitura = useLeituraRemota(
    `${familia?.id}:escapa:${hoje.slice(0, 7)}`,
    familia?.papel === 'casal'
      ? async () => {
          const meses = [hoje.slice(0, 7)]
          while (meses.length < MESES_LIDOS) meses.push(mesAnterior(meses[meses.length - 1]))
          return (await Promise.all(meses.map(m => api.lancamentos(familia.id, m)))).flat()
        }
      : null,
    [api, versao],
  )
  const lista = leitura.dado
  const achados = useMemo(
    () => (lista ? dinheiroQueEscapa(lista, hoje, nomeDoLimite) : null),
    [lista, hoje, nomeDoLimite],
  )
  const em2029 = useMemo(() => {
    const feitas = new Map<number, number | null>()
    return (porMes: number) => {
      if (!ent?.entrada || porMes <= 0) return null
      if (!feitas.has(porMes)) {
        let efeito: number | null = null
        try {
          efeito = efeitoDeCortar(ent.entrada, porMes)
        } catch {
          // sem conta possível, a tela não mostra efeito nenhum
        }
        feitas.set(porMes, efeito === null ? null : efeito / 100)
      }
      return feitas.get(porMes)!
    }
  }, [ent])
  const historia = (nome: string) => historiaDoGasto(lista ?? [], hoje, nome, nomeDoLimite)
  return { ...leitura, achados, em2029, historia, mes: mesAnterior(hoje.slice(0, 7)) }
}

/** As respostas do casal ficam guardadas: o que já foi decidido não volta a perguntar. */
function useEscolhas(mes: string) {
  const { toast } = useAcoes()
  const [guardadas, salvar, falha, lido] = useConfig<Escolhas>('gastos_escolhas', NENHUMA)
  const [gravando, setGravando] = useState(false)
  async function gravar(novas: Escolhas) {
    setGravando(true)
    const ok = await salvar(novas)
    setGravando(false)
    return ok
  }
  async function escolher(pergunta: string, resposta: string) {
    if (gravando || !lido) return
    // o que subiu vale só para o mês comparado: a resposta do mês passado sai daqui
    const novas = Object.fromEntries(
      Object.entries(guardadas).filter(([k]) => !k.startsWith('subiu:') || k.startsWith(`subiu:${mes}:`)),
    )
    if (novas[pergunta] === resposta) delete novas[pergunta]
    else novas[pergunta] = resposta
    if ((await gravar(novas)) && resposta === 'duas')
      toast('Certo. As duas ficam, e não pergunto de novo.', async () => {
        await gravar(guardadas)
      })
  }
  return { escolhas: guardadas, escolher, falha, parado: gravando || !lido }
}

export function DinheiroQueEscapa(p: {
  podeApagar: (l: Lancamento) => boolean
  apagar: (l: Lancamento) => void
  ocupado: boolean
}) {
  const { familia } = useSessaoAtual()
  const { abrirLancar } = useAcoes()
  const { achados, erro, repetir, em2029, historia, mes } = useAchados()
  const { escolhas, escolher, falha, parado } = useEscolhas(mes)
  if (familia?.papel !== 'casal') return null
  const mesa: Mesa = { escolhas, escolher, parado: parado || p.ocupado, em2029 }
  const pares = achados?.emDobro.filter(par => escolhas[chaveDobro(par)] !== 'duas') ?? []
  const recado = achados && recadoDoEscapa(achados, mes, mesa)
  return (
    <section className="card escapa" aria-labelledby="escapaTitulo">
      <div className="card-h">
        <h2 id="escapaTitulo">Dinheiro que escapa</h2>
      </div>
      {erro ? (
        <p role="alert">
          Não foi possível buscar os gastos dos últimos meses.{' '}
          <button type="button" onClick={repetir}>
            Tentar novamente
          </button>
        </p>
      ) : !achados || !recado ? (
        <p role="status">Buscando os gastos dos últimos meses…</p>
      ) : (
        <>
          <div className={`escapa-recado ${recado.tom}`} role="status">
            <p>
              <b>{recado.forte}</b>
            </p>
            {recado.resto && <p>{recado.resto}</p>}
          </div>
          {recado.tom === 'falta' && (
            <Botao onClick={() => abrirLancar()}>Anotar gastos ou colar o extrato do banco</Botao>
          )}
          {falha && <p role="alert">Não foi possível buscar o que vocês já decidiram. {falha}</p>}
          <div className="escapa-partes">
            <div>
              {!!achados.subiu?.length && <OQueSubiu lista={achados.subiu} mes={mes} mesa={mesa} />}
              {!!achados.subiu?.length && <DeRepenteOuAosPoucos lista={achados.subiu} historia={historia} />}
              {!!pares.length && <EmDobro pares={pares} mesa={mesa} podeApagar={p.podeApagar} apagar={p.apagar} />}
            </div>
            <div>
              {achados.todoMes && <SaiTodoMesLista lista={achados.todoMes} mesa={mesa} />}
              {achados.subiu && <PergunteAosGastos achados={achados} historia={historia} em2029={em2029} />}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
