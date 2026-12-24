import { useEffect, useState, type FormEvent } from 'react'
import { Botao } from '../../componentes/base'
import { CampoPrivado } from '../../componentes/privacidade'
import {
  entrar,
  ErroCaixaDesligado,
  ErroCaixaSemPermissao,
  ErroCaixaSemSessao,
  lerProjecao,
  sair,
} from '../../api/caixa'
import { esquecerPrevisao } from '../../app/usePrevisaoDaCaixa'
import { mesesVisiveis, quandoFoi, type Projecao as DadosProjecao } from '../../lib/projecao'
import { ateAgora, cartoesDaFamilia, fimDoPlano, foraDoPrevisto, justificativas, ritmo } from '../../lib/projecaoRitmo'
import { CartaoMes } from './CartaoMes'
import { GraficoRitmo } from './GraficoRitmo'
import { AteAgoraCard, Hero, ParaAFamilia, PorQue } from './Secoes'
import { DecisoesEmAberto } from './Decisoes'
import { plural } from '../../lib/formato'
import './projecao.css'

type Estado =
  | { fase: 'carregando' }
  | { fase: 'entrar'; aviso?: string }
  | { fase: 'erro'; mensagem: string; podeTentar: boolean; podeSair: boolean }
  | { fase: 'pronto'; projecao: DadosProjecao }

/** Cada erro vira um estado que a pessoa entende e sabe o que fazer. */
function estadoDoErro(e: unknown): Estado {
  if (e instanceof ErroCaixaSemSessao) return { fase: 'entrar', aviso: e.message }
  const mensagem = e instanceof Error && e.message ? e.message : 'Não deu para ler a projeção agora.'
  if (e instanceof ErroCaixaDesligado) return { fase: 'erro', mensagem, podeTentar: false, podeSair: false }
  if (e instanceof ErroCaixaSemPermissao) return { fase: 'erro', mensagem, podeTentar: false, podeSair: true }
  return { fase: 'erro', mensagem, podeTentar: true, podeSair: false }
}

const TEXTO_DE_ENTRADA = 'Os números vêm do Caixa da Família. Entre com o seu acesso do Caixa.'

/** Projeção: os números do Caixa da Família, só para ler. Estamos dentro do plano? O que saiu do plano? */
export function Projecao() {
  const [estado, setEstado] = useState<Estado>({ fase: 'carregando' })
  const [vez, setVez] = useState(0)
  useEffect(() => {
    // leitura com prazo, cancelada quando a tela fecha; resposta velha nunca cobre a nova
    const controle = new AbortController()
    let vivo = true
    lerProjecao(controle.signal)
      .then(projecao => vivo && setEstado({ fase: 'pronto', projecao }))
      .catch(e => vivo && setEstado(estadoDoErro(e)))
    return () => {
      vivo = false
      controle.abort()
    }
  }, [vez])
  const recarregar = () => {
    setEstado({ fase: 'carregando' })
    setVez(v => v + 1)
  }
  // a conta de 2029 das outras telas guarda a leitura na memória: entrar ou sair daqui faz ler de novo
  const entrou = () => {
    esquecerPrevisao()
    recarregar()
  }
  const sairDoCaixa = () => {
    sair()
      .then(() => {
        esquecerPrevisao()
        setEstado({ fase: 'entrar' })
      })
      .catch(e => setEstado(estadoDoErro(e)))
  }

  if (estado.fase === 'carregando') return <p className="sub projecao-aviso">Buscando a projeção no Caixa…</p>
  if (estado.fase === 'entrar') return <EntrarNoCaixa aviso={estado.aviso} entrou={entrou} />
  if (estado.fase === 'erro')
    return (
      <section className="card projecao-erro" role="alert">
        <h2>Não deu para mostrar a projeção</h2>
        <p className="sub">{estado.mensagem}</p>
        <div className="projecao-acoes">
          {estado.podeTentar && (
            <Botao variante="primario" onClick={recarregar}>
              Tentar de novo
            </Botao>
          )}
          {estado.podeSair && <Botao onClick={sairDoCaixa}>Sair do Caixa</Botao>}
        </div>
      </section>
    )
  return <PainelProjecao projecao={estado.projecao} sair={sairDoCaixa} />
}

/**
 * A tela com os números, de cima para baixo: quanto teremos em dez/2028 nesse ritmo, o gráfico, o que chegou para
 * a família mês a mês, o acumulado até agora, por que está abaixo e, recolhido, o detalhe de cada mês.
 * Separada da leitura: dá para desenhar com qualquer projeção (teste, exemplo).
 */
export function PainelProjecao({ projecao, sair }: { projecao: DadosProjecao; sair: () => void }) {
  const pontos = ritmo(projecao)
  const fim = fimDoPlano(projecao, pontos)
  const porque = justificativas(projecao, fim)
  return (
    <div className="projecao">
      {fim ? (
        <Hero fim={fim} />
      ) : (
        <section className="card">
          <p className="sub">O Caixa ainda não mandou o plano do início. A projeção aparece quando ele chegar.</p>
        </section>
      )}
      {fim && <GraficoRitmo pontos={pontos} ate={fim.ordem} />}
      <ParaAFamilia cartoes={cartoesDaFamilia(projecao, pontos)} />
      <AteAgoraCard ate={ateAgora(projecao, pontos)} fora={foraDoPrevisto(projecao.meses)} />
      {fim && <PorQue fim={fim} linhas={porque.linhas} total={porque.total} />}
      <DecisoesEmAberto projecao={projecao} pontos={pontos} />
      <DetalheMesAMes meses={projecao.meses} />
      <p className="projecao-fonte">
        Atualizado em {quandoFoi(projecao.geradoEm)} · Fonte: Caixa da Família ·{' '}
        <button type="button" className="lnk" onClick={sair}>
          Sair do Caixa
        </button>
      </p>
    </div>
  )
}

/** O detalhe de cada mês (previsto × realizado), recolhido: abre quem quiser conferir. */
function DetalheMesAMes({ meses }: { meses: DadosProjecao['meses'] }) {
  const [todos, setTodos] = useState(false)
  const { agora, depois } = mesesVisiveis(meses)
  if (!agora.length) return null
  return (
    <details className="card projecao-detalhe-meses">
      <summary>Detalhe mês a mês</summary>
      <ul className="projecao-meses" aria-label="Meses da projeção">
        {agora.map(m => (
          <CartaoMes key={m.ordem} mes={m} />
        ))}
        {todos && depois.map(m => <CartaoMes key={m.ordem} mes={m} />)}
      </ul>
      {depois.length > 0 && (
        <Botao onClick={() => setTodos(t => !t)} aria-expanded={todos}>
          {todos
            ? 'Esconder os meses que ainda vêm'
            : `Mostrar todos (mais ${plural(depois.length, 'mês', 'meses')} do plano)`}
        </Botao>
      )}
    </details>
  )
}

export function EntrarNoCaixa({ aviso, entrou }: { aviso?: string; entrou: () => void }) {
  const [apelido, setApelido] = useState('')
  const [senha, setSenha] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState(aviso && aviso !== new ErroCaixaSemSessao().message ? aviso : '')
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setEnviando(true)
    setErro('')
    entrar(apelido, senha)
      .then(() => {
        setSenha('')
        entrou()
      })
      .catch((x: unknown) => setErro(x instanceof Error ? x.message : 'Não deu para entrar no Caixa agora.'))
      .finally(() => setEnviando(false))
  }
  return (
    <section className="card projecao-entrar" aria-labelledby="projecaoEntrar">
      <h2 id="projecaoEntrar">Entrar no Caixa</h2>
      <p className="sub">{TEXTO_DE_ENTRADA}</p>
      <form className="projecao-form" onSubmit={enviar}>
        <label className="campo">
          <span>Apelido no Caixa</span>
          <CampoPrivado
            className="inp"
            autoComplete="username"
            autoCapitalize="none"
            value={apelido}
            onChange={e => setApelido(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Senha do Caixa</span>
          <input
            className="inp"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={e => setSenha(e.target.value)}
          />
        </label>
        {erro && (
          <p className="todo warn" role="alert">
            {erro}
          </p>
        )}
        <Botao variante="primario" type="submit" carregando={enviando}>
          Entrar
        </Botao>
      </form>
      <p className="sub">A Central só lê os números do Caixa. Nada é mudado lá.</p>
    </section>
  )
}
