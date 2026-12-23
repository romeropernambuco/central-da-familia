// O mapa do dinheiro, no começo da Carteira (docs/PLANO-CARTEIRA.md). A resposta fica à vista; o "como", fechado.
// Só o casal: pessoa e equipe nem buscam os dados. Olho fechado: some valor, barra e quantidade de meses.
import { useState, type ReactNode } from 'react'
import { useOlhoApp, useSessaoAtual } from '../../app/contexto'
import { useConfig } from '../../app/useConfig'
import { useGuardado } from '../../app/useDados2'
import { CabecalhoCartao, CampoValor, Din, Sheet } from '../../componentes/base'
import type { NomeIcone } from '../../componentes/Icone'
import { dataBr, hojeRecife, textoParaValor, valorDigitadoValido, valorParaTexto } from '../../lib/formato'
import { liberacao, type Liberacao } from '../../lib/liberacao'
import {
  lerReserva,
  MAXIMO_DE_MESES,
  situacaoReserva,
  type ReservaEmergencia,
  type SituacaoReserva,
} from '../../lib/mapaCarteira'
import './mapa-carteira.css'

export function MapaCarteira() {
  const { familia } = useSessaoAtual()
  const { oculto } = useOlhoApp()
  if (familia?.papel !== 'casal') return null
  return (
    <div className="mapa-carteira">
      <Cartao titulo="A reserva" icone="colchao" bloco="reserva">
        {oculto ? <Escondido /> : <Reserva key={familia.id} />}
      </Cartao>
    </div>
  )
}

function Cartao({
  titulo,
  icone,
  bloco,
  children,
}: {
  titulo: string
  icone: NomeIcone
  bloco: string
  children: ReactNode
}) {
  return (
    <section className="card" data-bloco={`mapa-${bloco}`}>
      <CabecalhoCartao titulo={titulo} icone={icone} />
      <div className="mapa-corpo">{children}</div>
    </section>
  )
}

const Escondido = () => <p className="sub">Valores escondidos.</p>
const Buscando = () => <p role="status">Buscando os números…</p>
function Falhou({ repetir }: { repetir: () => void }) {
  return (
    <div role="alert" className="mapa-corpo">
      <p>Não foi possível buscar os números agora.</p>
      <button className="btn line" type="button" onClick={repetir}>
        Tentar de novo
      </button>
    </div>
  )
}

// ---------------------------------------------------------------- a reserva

const numero = (n: number) => n.toLocaleString('pt-BR')
const meses = (n: number) => `${numero(n)} ${n === 1 ? 'mês' : 'meses'}`

function Reserva() {
  const { g, estado, atualizar } = useGuardado()
  const [cru, salvar, falha, lido] = useConfig<unknown>('reserva_emergencia', {})
  const [ajustando, setAjustando] = useState(false)
  if (falha || estado === 'erro' || estado === 'desligado') return <Falhou repetir={atualizar} />
  if (!lido || !g) return <Buscando />
  const r = lerReserva(cru)
  const l = liberacao(g.aplicacoes, hojeRecife())
  const s = situacaoReserva(r, l)
  return (
    <>
      {s ? (
        <>
          <p className="mapa-resposta">
            {s.completa ? (
              <>
                A reserva está completa. Aguenta <b>{meses(s.aguenta)}</b>.
              </>
            ) : (
              <>
                A reserva aguenta{' '}
                <b>
                  {numero(s.aguenta)} de {meses(r.meses)}
                </b>
                . Faltam <Din v={s.falta} />.
              </>
            )}
          </p>
          <BarraDeMeses s={s} total={r.meses} />
        </>
      ) : (
        <p className="mapa-resposta">
          Falta informar quanto custa um mês protegido. Com isso, o mapa diz quantos dos {meses(r.meses)} a reserva
          aguenta.
        </p>
      )}
      <button className={`btn ${s ? 'line' : 'primary'}`} type="button" onClick={() => setAjustando(true)}>
        {s ? 'Ajustar a reserva' : 'Informar o custo do mês'}
      </button>
      <ComoReserva r={r} s={s} l={l} />
      {ajustando && <AjustarReserva r={r} salvar={salvar} fechar={() => setAjustando(false)} />}
    </>
  )
}

/** Uma parte por mês; a última pode estar pela metade. */
function BarraDeMeses({ s, total }: { s: SituacaoReserva; total: number }) {
  return (
    <div
      className="mapa-meses"
      role="img"
      aria-label={`${numero(Math.min(s.aguenta, total))} de ${meses(total)} cobertos`}
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i}>
          <i style={{ width: `${Math.min(1, Math.max(0, s.aguenta - i)) * 100}%` }} />
        </span>
      ))}
    </div>
  )
}

function ComoReserva({ r, s, l }: { r: ReservaEmergencia; s: SituacaoReserva | null; l: Liberacao }) {
  return (
    <details>
      <summary>Como foi calculado</summary>
      <ul className="mapa-lista">
        {s && r.custoMes !== null && (
          <li>
            Meta: {meses(r.meses)} de <Din v={r.custoMes} /> dão <Din v={s.meta} />.
          </li>
        )}
        <li>
          Pode sacar hoje: <Din v={l.livre} />. É o que segura a reserva.
        </li>
        {l.travado > 0 && (
          <li>
            Travado até vencer: <Din v={l.travado} />. Não conta na reserva.
            {l.proxima && (
              <>
                {' '}
                O próximo a soltar é <Din v={l.proxima.valor} />, em {dataBr(l.proxima.data)}.
              </>
            )}
          </li>
        )}
        <li>O dinheiro da conta não entra aqui, para o mesmo real não contar duas vezes.</li>
        <li>Esta reserva é só para emergência. Ela não muda o quanto a família pode gastar hoje.</li>
      </ul>
    </details>
  )
}

function AjustarReserva({
  r,
  salvar,
  fechar,
}: {
  r: ReservaEmergencia
  salvar: (v: unknown) => Promise<boolean>
  fechar: () => void
}) {
  const [qtd, setQtd] = useState(String(r.meses))
  const [custo, setCusto] = useState(valorParaTexto(r.custoMes))
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  return (
    <Sheet titulo="Ajustar a reserva" fechar={fechar}>
      <form
        className="mapa-corpo"
        onSubmit={async ev => {
          ev.preventDefault()
          if (ocupado) return
          const n = Number(qtd)
          if (!Number.isInteger(n) || n < 1 || n > MAXIMO_DE_MESES)
            return setErro(`Escolha de 1 a ${MAXIMO_DE_MESES} meses.`)
          if (!valorDigitadoValido(custo) || !(textoParaValor(custo) > 0))
            return setErro('Digite quanto custa um mês protegido.')
          setErro('')
          setOcupado(true)
          const ok = await salvar({ meses: n, custoMes: textoParaValor(custo) })
          setOcupado(false)
          if (ok) fechar()
          else setErro('Não foi possível salvar. Tente de novo.')
        }}
      >
        <label className="campo">
          <span>Quantos meses a reserva deve segurar</span>
          <input
            className="inp"
            inputMode="numeric"
            value={qtd}
            onChange={ev => setQtd(ev.target.value.replace(/\D/g, '').slice(0, 2))}
          />
        </label>
        <div className="campo">
          <span>Quanto custa um mês protegido</span>
          <CampoValor rotulo="Quanto custa um mês protegido" valor={custo} mudar={setCusto} />
          <small>
            Some o que não pode atrasar: financiamentos, condomínio, IPTU, carros e impostos. Conta do ano entra
            dividida por 12.
          </small>
        </div>
        {erro && <p role="alert">{erro}</p>}
        <button className="btn primary" type="submit" disabled={ocupado}>
          {ocupado ? 'Salvando...' : 'Salvar'}
        </button>
      </form>
    </Sheet>
  )
}
