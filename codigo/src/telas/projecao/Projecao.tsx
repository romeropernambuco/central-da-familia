import { useEffect, useState, type FormEvent } from 'react'
import { Botao, Din } from '../../componentes/base'
import { CampoPrivado } from '../../componentes/privacidade'
import {
  entrar,
  ErroCaixaDesligado,
  ErroCaixaSemPermissao,
  ErroCaixaSemSessao,
  lerProjecao,
  sair,
} from '../../api/caixa'
import {
  comparar,
  mesDoSinal,
  mesesVisiveis,
  quandoFoi,
  textoPercentual,
  totaisDesdeOInicio,
  type Projecao as DadosProjecao,
} from '../../lib/projecao'
import { CartaoMes, Desvio, SeloSinal } from './CartaoMes'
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
  const sairDoCaixa = () => {
    sair()
      .then(() => setEstado({ fase: 'entrar' }))
      .catch(e => setEstado(estadoDoErro(e)))
  }

  if (estado.fase === 'carregando') return <p className="sub projecao-aviso">Buscando a projeção no Caixa…</p>
  if (estado.fase === 'entrar') return <EntrarNoCaixa aviso={estado.aviso} entrou={recarregar} />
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

/** A tela com os números. Separada da leitura: dá para desenhar com qualquer projeção (teste, exemplo). */
export function PainelProjecao({ projecao, sair }: { projecao: DadosProjecao; sair: () => void }) {
  const [todos, setTodos] = useState(false)
  const { agora, depois } = mesesVisiveis(projecao.meses)
  const ultimo = mesDoSinal(projecao.meses)
  const doUltimo = ultimo ? comparar(ultimo) : null
  const totais = totaisDesdeOInicio(projecao.meses)
  return (
    <div className="projecao">
      <section className="card projecao-topo" aria-labelledby="projecaoTopo">
        <h2 id="projecaoTopo">Estamos dentro da projeção?</h2>
        {ultimo && doUltimo ? (
          <>
            <p className="projecao-sinal">
              <SeloSinal sinal={doUltimo.sinal} />
              <span className="sub">em {ultimo.rotulo}, o último mês com lançamentos</span>
            </p>
            <Desvio c={doUltimo} />
          </>
        ) : (
          <p className="sub">O Caixa ainda não tem lançamentos. O sinal aparece quando chegar o primeiro.</p>
        )}
        {totais && (
          <div className="projecao-total">
            <h3>
              Desde {totais.desde} <SeloSinal sinal={totais.comparacao.sinal} />
            </h3>
            <Desvio c={totais.comparacao} />
            <p className="sub">
              Entradas: previsto <Din v={totais.previstoEntra} />, com o que entrou e o que ainda vai entrar{' '}
              <Din v={totais.comparacao.esperadoEntra} /> ({textoPercentual(totais.comparacao.entradas)}).
            </p>
            <p className="sub">
              Saídas: previsto <Din v={totais.previstoSai} />, com o que saiu e o que ainda vai sair{' '}
              <Din v={totais.comparacao.esperadoSai} /> ({textoPercentual(totais.comparacao.saidas)}).
            </p>
            <p className="sub">
              Ainda em aberto: entra <Din v={totais.abertoEntra} />, sai <Din v={totais.abertoSai} />.
            </p>
          </div>
        )}
        <p className="projecao-fonte">
          Atualizado em {quandoFoi(projecao.geradoEm)} · Fonte: Caixa da Família ·{' '}
          <button type="button" className="lnk" onClick={sair}>
            Sair do Caixa
          </button>
        </p>
      </section>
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
    </div>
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
