// "Quais decisões fecham 2029?" Liga e desliga decisões e vê 2029 mudar na hora. É simulação: não grava nada.
// Recebe a mesma entrada do Rumo a 2029, por isso serve ao Planejamento e, depois, ao Escritório.
import { useMemo } from 'react'
import { Scale } from 'lucide-react'
import { useOlhoApp, useSessaoAtual } from '../app/contexto'
import { useLeituraRemota } from '../app/useLeituraRemota'
import type { FuturoEntrada, Mes } from '../lib/futuro'
import { mesCurto } from '../lib/formato'
import type { DecisaoNaMesa, Situacao } from '../lib/mesaDecisoes'
import { MAXIMO_NA_TELA } from '../lib/mesaPropostas'
import { textoPrivado } from '../lib/olho'
import { CampoValor, Din } from './base'
import { Icone } from './Icone'
import { MAXIMO_DE_CAMINHOS, useMesaDecisoes, type MesaAberta } from './useMesaDecisoes'
import './MesaDeDecisoes.css'

/** "mar/27" */
const mesNome = (m: Mes) => mesCurto(m)

/** Só o casal vê. A barreira vem antes de qualquer leitura de nome ou valor. */
export function MesaDeDecisoes({ entrada, cenario }: { entrada: FuturoEntrada; cenario?: string }) {
  const { familia } = useSessaoAtual()
  if (familia?.papel !== 'casal' || entrada.parametros.gasto_2029_hoje <= 0) return null
  return <MesaDoCasal key={familia.id} entrada={entrada} cenario={cenario} />
}

function MesaDoCasal({ entrada, cenario }: { entrada: FuturoEntrada; cenario?: string }) {
  const { api, familia } = useSessaoAtual()
  const { oculto } = useOlhoApp()
  const desejos = useLeituraRemota(
    'mesa-nomes-dos-desejos',
    api.desejos && entrada.desejos.length ? () => api.desejos!(familia!.id) : null,
    [],
  ).dado
  const nomes = useMemo(() => Object.fromEntries((desejos ?? []).map(d => [d.id, d.nome])), [desejos])
  const m = useMesaDecisoes(entrada, nomes)
  if (!m.propostas.length) return null
  return (
    <section className="card mesa" aria-labelledby="mesa-titulo" data-bloco="mesa-de-decisoes">
      <div className="card-h">
        <h2 id="mesa-titulo">
          <Icone desenho={Scale} aria-hidden="true" />
          Quais decisões fecham 2029?
        </h2>
      </div>
      {/* as escolhas continuam na memória enquanto o olho está fechado */}
      {oculto ? (
        <p>Decisões e valores escondidos.</p>
      ) : (
        <>
          {cenario && <p className="sub">Conta feita no cenário {cenario}, o mesmo do Rumo a 2029.</p>}
          <Resposta m={m} />
          <Decisoes m={m} />
          <Acoes m={m} />
          <Caminhos m={m} />
          <PorNaMesa m={m} />
          <ComoConta />
        </>
      )}
    </section>
  )
}

/** "faltam R$ X por mês" ou "sobram R$ X por mês", com o mesmo arredondamento do Rumo a 2029. */
function FaltaOuSobra({ s }: { s: Situacao }) {
  if (s.falta === null) return <>o rendimento não repõe a inflação</>
  return (
    <>
      {s.falta > 0 ? 'faltam' : 'sobram'} <Din v={Math.abs(s.falta) / 100} /> por mês
    </>
  )
}

function Resposta({ m }: { m: MesaAberta }) {
  const { oficial, agora, foraDaConta } = m.mesa
  const pior = agora.aperta && (!oficial.aperta || agora.aperta < oficial.aperta)
  const titulo =
    m.ligadas === 0 ? 'No plano de hoje' : m.ligadas === 1 ? 'Com esta decisão' : `Com ${m.ligadas} decisões`
  return (
    <div className="mesa-resposta" role="status">
      <p className="mesa-numero">
        {titulo}, <FaltaOuSobra s={agora} />
        {agora.falta !== null && ' em 2029'}.
      </p>
      {m.ligadas > 0 && (
        <p>
          No plano de hoje, <FaltaOuSobra s={oficial} />.
        </p>
      )}
      <p className="sub">
        {oficial.falta === null
          ? 'Confira os juros e a inflação no Objetivo de 2029 antes de comparar decisões.'
          : `${agora.fecha ? '2029 fecha' : '2029 ainda não fecha'}, já com a margem de segurança. Estimativa.`}
      </p>
      {agora.aperta && (
        <p className="todo warn">
          {pior
            ? `Atenção: com estas decisões, a reserva fica abaixo do mínimo em ${mesNome(agora.aperta)}.`
            : `A reserva fica abaixo do mínimo em ${mesNome(agora.aperta)}, como no plano de hoje.`}
        </p>
      )}
      {foraDaConta.length > 0 && (
        <p className="sub">
          {foraDaConta.length === 1
            ? 'Uma compra marcada para 2029 ou depois já está descontada nesta conta.'
            : `${foraDaConta.length} compras marcadas para 2029 ou depois já estão descontadas nesta conta.`}
        </p>
      )}
    </div>
  )
}

const FALTA: Partial<Record<string, string>> = {
  alugar: 'Falta informar o aluguel.',
  vender: 'Falta informar o valor da venda.',
}

/** `troca` só vem quando ligar esta decisão desliga outra que mexe na mesma coisa. */
function Efeito({
  tipo,
  preenchido,
  conta,
  troca,
}: {
  tipo: string
  preenchido: boolean
  conta?: DecisaoNaMesa
  troca?: number | null
}) {
  if (!conta && preenchido) return <span className="mesa-erro">Confira o valor digitado.</span>
  if (!conta) return <span className="sub">{FALTA[tipo] ?? 'Falta informar o valor.'}</span>
  if (conta.erro) return <span className="mesa-erro">{conta.erro}</span>
  const trocando = troca !== undefined
  const v = trocando ? troca : conta.junto
  if (v === null) return <span className="sub">Sem efeito calculado.</span>
  if (Math.round(v / 100) === 0)
    return <span className="sub">{trocando ? 'No lugar da outra: não muda 2029.' : 'Não muda 2029.'}</span>
  return (
    <span className={v > 0 ? 'mesa-melhora' : 'mesa-piora'}>
      {trocando && 'No lugar da outra: '}
      {v > 0 ? (trocando ? 'melhora' : 'Melhora') : trocando ? 'piora' : 'Piora'} 2029 em{' '}
      <Din v={Math.round(Math.abs(v) / 100)} /> por mês
    </span>
  )
}

function Decisoes({ m }: { m: MesaAberta }) {
  return (
    <div>
      <p className="sub">
        Ligue uma decisão para ver 2029 mudar. O efeito de cada uma já conta com as que estão ligadas.
      </p>
      <ul className="mesa-lista">
        {m.linhas.map(l => (
          <Linha key={l.proposta.id} m={m} linha={l} />
        ))}
      </ul>
    </div>
  )
}

function Linha({ m, linha }: { m: MesaAberta; linha: MesaAberta['linhas'][number] }) {
  const { oculto } = useOlhoApp()
  const { proposta: p, valor, mes, decisao } = linha
  const conta = decisao ? m.mesa.decisoes.find(d => d.id === p.id) : undefined
  const frase = p.nome ? `${p.acao}: ${textoPrivado(p.nome, oculto)}` : p.acao
  return (
    <li className={conta?.ligada ? 'ligada' : undefined}>
      <button
        type="button"
        role="switch"
        className="mesa-chave"
        aria-checked={!!conta?.ligada}
        disabled={!conta || !!conta.erro}
        onClick={() => m.alternar(p)}
      >
        <i aria-hidden="true" />
        <b>{frase}</b>
      </button>
      {(p.pede || p.meses.length > 0) && (
        <div className="mesa-campos">
          {p.pede && (
            <label className="campo">
              <span>{p.pede}</span>
              <CampoValor valor={valor} mudar={v => m.ajustar(p.id, { valor: v })} rotulo={`${p.pede}. ${frase}`} />
            </label>
          )}
          {p.meses.length > 0 && (
            <label className="campo">
              <span>{p.tipo === 'adiar' ? 'Para quando' : 'Quando'}</span>
              <select
                className="inp"
                value={mes ?? ''}
                aria-label={`Mês. ${frase}`}
                onChange={ev => m.ajustar(p.id, { mes: ev.target.value })}
              >
                {p.meses.map(x => (
                  <option key={x} value={x}>
                    {mesNome(x)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      <div className="mesa-pe">
        <Efeito tipo={p.tipo} preenchido={!!p.pede && valor !== ''} conta={conta} troca={m.mesa.trocas[p.id]} />
        <button type="button" className="lnk" aria-label={`Tirar da Mesa. ${frase}`} onClick={() => m.tirar(p.id)}>
          Tirar
        </button>
      </div>
      {p.tipo === 'vender' && <small>Sem descontar imposto nem corretagem.</small>}
    </li>
  )
}

const RESPOSTA_DA_BUSCA = {
  calculando: 'Calculando as combinações…',
  'ja fecha': 'O plano de hoje já fecha 2029, sem nenhuma decisão nova.',
  achou: 'Este é o menor conjunto que fecha 2029 com o que está na Mesa. Já deixei ligado.',
  'nao fecha':
    'Nenhuma combinação do que está na Mesa fecha 2029 sem apertar o caixa. Mude um valor ou ponha outra decisão.',
}

function Acoes({ m }: { m: MesaAberta }) {
  const prontas = m.linhas.some(l => l.decisao)
  return (
    <div className="mesa-acoes">
      <button
        type="button"
        className="btn primary"
        disabled={!prontas || m.busca === 'calculando' || m.mesa.oficial.falta === null}
        onClick={m.procurar}
      >
        Qual o menor conjunto que fecha?
      </button>
      {m.ligadas > 0 && (
        <button type="button" className="btn line" onClick={m.desligarTudo}>
          Desligar tudo
        </button>
      )}
      {m.ligadas > 0 && m.caminhos.length < MAXIMO_DE_CAMINHOS && (
        <button type="button" className="btn line" onClick={m.guardarCaminho}>
          Guardar para comparar
        </button>
      )}
      <p className="mesa-busca" role="status">
        {m.busca && RESPOSTA_DA_BUSCA[m.busca]}
      </p>
    </div>
  )
}

function Caminhos({ m }: { m: MesaAberta }) {
  const { oculto } = useOlhoApp()
  if (!m.caminhos.length) return null
  return (
    <div>
      <h3>Qual caminho é melhor?</h3>
      <p className="sub">Até {MAXIMO_DE_CAMINHOS} lado a lado. Eles somem quando a página fecha.</p>
      <ul className="mesa-caminhos">
        {m.caminhos.map(c => (
          <li key={c.id}>
            <b>Caminho {c.id}</b>
            <p className="mesa-caminho-numero">
              <FaltaOuSobra s={c.situacao} />
            </p>
            <span className={c.situacao.fecha ? 'chip ok' : 'chip'}>
              {c.situacao.fecha ? 'Fecha 2029' : 'Não fecha'}
            </span>
            {c.situacao.aperta && (
              <span className="sub">Reserva abaixo do mínimo em {mesNome(c.situacao.aperta)}.</span>
            )}
            {c.naoValem > 0 && (
              <span className="mesa-erro">
                {c.naoValem === 1
                  ? 'Uma decisão deste caminho não vale mais e ficou fora da conta.'
                  : `${c.naoValem} decisões deste caminho não valem mais e ficaram fora da conta.`}
              </span>
            )}
            <ul>
              {c.frases.map((f, i) => (
                <li key={i}>
                  {f.nome ? `${f.acao}: ${textoPrivado(f.nome, oculto)}` : f.acao}
                  {f.valor !== null && (
                    <>
                      , <Din v={f.valor} />
                    </>
                  )}
                  {f.mes && `, ${mesNome(f.mes)}`}
                </li>
              ))}
            </ul>
            <div className="mesa-acoes">
              <button type="button" className="btn line sm" onClick={() => m.usarCaminho(c)}>
                Abrir na Mesa
              </button>
              <button
                type="button"
                className="lnk"
                aria-label={`Tirar o caminho ${c.id}`}
                onClick={() => m.tirarCaminho(c.id)}
              >
                Tirar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function PorNaMesa({ m }: { m: MesaAberta }) {
  const { oculto } = useOlhoApp()
  if (!m.fora.length) return null
  return (
    <details>
      <summary>Pôr outra decisão na Mesa</summary>
      {m.cheia && <p className="sub">A Mesa mostra até {MAXIMO_NA_TELA} decisões. Tire uma para pôr outra.</p>}
      <div className="pills">
        {m.fora.map(p => (
          <button key={p.id} type="button" className="btn line sm" disabled={m.cheia} onClick={() => m.por(p.id)}>
            {p.nome ? `${p.acao}: ${textoPrivado(p.nome, oculto)}` : p.acao}
          </button>
        ))}
      </div>
    </details>
  )
}

function ComoConta() {
  return (
    <details>
      <summary>Como a Mesa faz essa conta?</summary>
      <p className="sub">
        É uma simulação: nada muda no plano da família. A conta é a mesma do Rumo a 2029, com o que você ligou.
      </p>
      <p className="sub">
        Os valores dos imóveis e das compras vêm do cadastro, e você pode mudar os dos imóveis aqui, só para testar. Os
        meses são sugestões. Juros e inflação dos próximos anos são estimativas.
      </p>
      <p className="sub">
        O dinheiro que entra uma vez conta só no mês em que entra. Compra adiada continua na conta: ela só muda de mês.
        A casa onde a família mora fica de fora, porque falta o custo de morar em outro lugar.
      </p>
    </details>
  )
}
