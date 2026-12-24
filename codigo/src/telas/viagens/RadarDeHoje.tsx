// Oportunidades de hoje, na aba Viagens (dono, 24/12/2026): o que o radar de passagens achou e se cabe no teto.
// Quem pesquisa preço é a rotina fora da Central; aqui entra só o resumo do dia. As regras moram em
// lib/radarPassagens.ts e o teto em lib/viagemDaFamilia.ts. Nada é enviado, comprado nem pago: só copia a mensagem.
import { useMemo, useRef, useState, useTransition } from 'react'
import { Copy, Radar, Upload } from 'lucide-react'
import { useAcoes, useOlhoApp, useSessaoAtual } from '../../app/contexto'
import { useConfig } from '../../app/useConfig'
import { useFuturo } from '../../app/useDados2'
import { useRascunho } from '../../app/useRascunho'
import { Botao, CampoValor, Din } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { dataCurta, plural } from '../../lib/formato'
import { lerDinheiro, mesDeAno, quantoTira } from '../../lib/frasesDaViagemDaFamilia'
import type { Centavos, FuturoEntrada } from '../../lib/futuro'
import { copiarProtegido, PONTOS, textoPrivado } from '../../lib/olho'
import {
  contraOTeto,
  lerResumoDoRadar,
  linhasDoRadar,
  mensagemParaOAgente,
  radarParado,
  resumoDoArquivo,
  TAMANHO_MAXIMO_DO_RESUMO,
  type LinhaDoRadar,
  type Resposta,
  type ResumoDoRadar,
} from '../../lib/radarPassagens'
import { caberiaEm, estudarViagem, tetosDaViagem } from '../../lib/viagemDaFamilia'

const CAMPOS = { valor: '', parcelas: '', depois: '', limite: '' }
const SEM_CUSTOS: Record<string, string> = {}

export const quemViaja = (pessoas: number | null) =>
  pessoas === null ? 'falta dizer quem viaja' : pessoas === 1 ? '1 pessoa' : `${pessoas} pessoas`

interface Julgado {
  resposta: Resposta
  /** Quanto a viagem inteira, paga agora, tira por mês de 2029. */
  tira: Centavos | null
}
/** A viagem inteira contra o teto que 2029 aguenta. null = o plano não deixa calcular. */
function julgar(e: FuturoEntrada, passagens: Centavos, custoDeLa: Centavos, limite: Centavos): Julgado | null {
  try {
    const custoCheio = passagens + custoDeLa
    const teto = tetosDaViagem(e, limite, 1)?.find(t => t.saida === 'agora')
    const agora = estudarViagem(e, { valor: custoCheio, parcelas: 1 })?.comparacao.saidas.find(s => s.saida === 'agora')
    if (!teto || !agora) return null
    // só a reserva segurando é questão de tempo; o limite de 2029 não muda com a espera
    const cabeEm = custoCheio > teto.valor && teto.segura === 'reserva' ? caberiaEm(e, custoCheio) : null
    return { resposta: contraOTeto({ passagens, custoDeLa }, teto.valor, cabeEm), tira: agora.tira }
  } catch {
    // falta alguma taxa no plano: a tela avisa que não deu para calcular
    return null
  }
}

export interface RadarLido {
  resumo: ResumoDoRadar | null
  linhas: LinhaDoRadar[]
  falha: string
  leu: boolean
  parado: boolean
  /** Grava o resumo novo (só os campos conhecidos). */
  salvar: (r: ResumoDoRadar) => Promise<boolean>
}
/** O resumo do dia do radar, lido uma vez para a aba inteira. */
export function useRadarDoDia(hoje: string): RadarLido {
  const [cru, salvar, falha, leu] = useConfig<unknown>('radar_passagens', null)
  const resumo = useMemo(() => lerResumoDoRadar(cru), [cru])
  const linhas = useMemo(() => (resumo ? linhasDoRadar(resumo, hoje) : []), [resumo, hoje])
  return { resumo, linhas, falha, leu, parado: resumo ? radarParado(resumo.vistoEm, hoje) : false, salvar }
}

export function RadarDeHoje({ radar }: { radar: RadarLido }) {
  const { familia } = useSessaoAtual()
  const { resumo, linhas, falha, leu, parado } = radar
  const { ent } = useFuturo()
  if (familia?.papel !== 'casal') return null
  const achados = linhas.filter(l => l.oportunidade)
  return (
    <section className="card vj-radar" aria-labelledby="vjRadar">
      <div className="card-h">
        <h2 id="vjRadar">
          <Icone desenho={Radar} /> Oportunidades de hoje
        </h2>
        {resumo && <span className="sub">Atualizado em {dataCurta(resumo.vistoEm)}</span>}
      </div>
      <AtualizarRadar radar={radar} />
      {falha && (
        <p className="todo warn" role="alert">
          Não deu para ler o radar agora. {falha}
        </p>
      )}
      {!resumo && leu && !falha && (
        <p className="sub">O radar de passagens ainda não chegou aqui. Quando chegar, as oportunidades aparecem.</p>
      )}
      {parado && resumo && (
        <p className="todo warn" role="status">
          Radar parado desde {dataCurta(resumo.vistoEm)}. Preço velho não aparece como oportunidade.
        </p>
      )}
      {resumo && !parado && achados.length === 0 && (
        <p className="sub">Nenhuma oportunidade hoje. Preço acima da média não aparece aqui.</p>
      )}
      {achados.length > 0 && <Achados achados={achados} e={ent?.entrada ?? null} />}
    </section>
  )
}

/** O casal escolhe o arquivo que a rotina do radar gerou. A tela lê, mostra o que achou e só grava os campos conhecidos. */
function AtualizarRadar({ radar }: { radar: RadarLido }) {
  const { toast } = useAcoes()
  const campo = useRef<HTMLInputElement>(null)
  const [lendo, setLendo] = useState(false)
  async function escolheu(arquivo: File | undefined) {
    if (!arquivo) return
    setLendo(true)
    try {
      const novo = arquivo.size > TAMANHO_MAXIMO_DO_RESUMO ? null : resumoDoArquivo(await arquivo.text())
      if (!novo) toast('Este arquivo não é um resumo do radar. Nada foi mudado.')
      else if (await radar.salvar(novo))
        toast(`Radar atualizado: ${plural(novo.radares.length, 'destino', 'destinos')} de ${dataCurta(novo.vistoEm)}.`)
    } catch {
      toast('Não deu para ler o arquivo. Nada foi mudado.')
    } finally {
      setLendo(false)
      if (campo.current) campo.current.value = ''
    }
  }
  return (
    <div className="vj-atualizar">
      <Botao type="button" carregando={lendo} disabled={!radar.leu} onClick={() => campo.current?.click()}>
        <Icone desenho={Upload} /> Atualizar radar
      </Botao>
      <span className="sub">Escolham o arquivo do dia que a rotina do radar gerou neste computador.</span>
      <input
        ref={campo}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label="Arquivo do resumo do radar"
        onChange={ev => void escolheu(ev.target.files?.[0])}
      />
    </div>
  )
}

function Achados({ achados, e }: { achados: LinhaDoRadar[]; e: FuturoEntrada | null }) {
  const [campos, setCampos] = useRascunho('cadastro:viagem-da-familia', CAMPOS)
  const [custos, setCustos] = useRascunho('cadastro:radar-custo-de-la', SEM_CUSTOS)
  return (
    <>
      <label className="campo vj-limite">
        <span>Tirar de 2029 no máximo, por mês</span>
        <CampoValor
          valor={campos.limite}
          mudar={v => setCampos(c => ({ ...c, limite: v }))}
          rotulo="Tirar de 2029 no máximo, por mês"
        />
      </label>
      <ul className="vj-achados">
        {achados.map(l => (
          <Achado
            key={l.id}
            l={l}
            e={e}
            limite={campos.limite}
            custo={custos[l.id] ?? ''}
            mudarCusto={v => setCustos(c => ({ ...c, [l.id]: v }))}
          />
        ))}
      </ul>
    </>
  )
}

export function Achado(p: {
  l: LinhaDoRadar
  e: FuturoEntrada | null
  limite: string
  custo: string
  mudarCusto: (v: string) => void
}) {
  const { l } = p
  const { oculto } = useOlhoApp()
  const { toast } = useAcoes()
  const copiar = async () => {
    if (await copiarProtegido(mensagemParaOAgente(l), undefined, toast)) toast('Mensagem copiada. Quem envia é você.')
  }
  return (
    <li className="vj-achado">
      <p className="vj-nome">
        <b>{textoPrivado(l.destino, oculto)}</b>
        {l.abaixoDoTipico !== null && (
          <span className="chip">{oculto ? PONTOS : `${l.abaixoDoTipico}% abaixo do preço típico`}</span>
        )}
      </p>
      <p className="sub">
        {oculto ? PONTOS : l.ida && l.volta ? `${dataCurta(l.ida)} a ${dataCurta(l.volta)}` : 'datas a escolher'} ·{' '}
        {oculto ? PONTOS : quemViaja(l.pessoas)} ·{' '}
        {oculto ? PONTOS : l.cotacoes ? `menor de ${l.cotacoes} cotações` : 'falta dizer de quantas cotações'}
      </p>
      <p className="vj-precos">
        <span>
          Por pessoa <Din v={l.porPessoa / 100} tam="mid" />
        </span>
        {l.total !== null && (
          <span>
            No total <Din v={l.total / 100} tam="mid" />
          </span>
        )}
      </p>
      {l.total === null ? (
        <p className="todo quieto">Falta dizer quem viaja para fazer a conta do teto.</p>
      ) : (
        <CabeNoTeto e={p.e} passagens={l.total} limite={p.limite} custo={p.custo} mudarCusto={p.mudarCusto} id={l.id} />
      )}
      <Botao type="button" variante="secundario" onClick={copiar} disabled={oculto}>
        <Icone desenho={Copy} /> Copiar mensagem para o agente de viagem
      </Botao>
    </li>
  )
}

function CabeNoTeto(p: {
  e: FuturoEntrada | null
  passagens: Centavos
  limite: string
  custo: string
  mudarCusto: (v: string) => void
  id: string
}) {
  const { oculto } = useOlhoApp()
  const [calculando, comecar] = useTransition()
  const [pedido, setPedido] = useState<{ chave: string; limite: Centavos; custoDeLa: Centavos } | null>(null)
  const [erro, setErro] = useState('')
  const chave = JSON.stringify([p.limite, p.custo, p.passagens])
  const e = p.e
  const julgado = useMemo(
    () => (pedido && e ? julgar(e, p.passagens, pedido.custoDeLa, pedido.limite) : null),
    [e, pedido, p.passagens],
  )
  function ver() {
    const custo = lerDinheiro(p.custo, 'o custo de lá', true)
    const limite = lerDinheiro(p.limite, 'o limite por mês', true)
    setErro(custo.erro ?? limite.erro ?? '')
    if (custo.valor === undefined || limite.valor === undefined) return
    const dados = { chave, limite: limite.valor, custoDeLa: custo.valor }
    comecar(() => setPedido(dados))
  }
  const rotulo = 'Custo de lá: hospedagem, mala, passeios e seguro'
  return (
    <form
      className="vj-teto"
      onSubmit={ev => {
        ev.preventDefault()
        ver()
      }}
    >
      <label className="campo">
        <span>{rotulo}</span>
        <CampoValor valor={p.custo} mudar={p.mudarCusto} rotulo={rotulo} id={`vjCusto-${p.id}`} />
      </label>
      <Botao type="submit" carregando={calculando} disabled={!e}>
        Ver se cabe no teto
      </Botao>
      <div role="status" className="vj-veredito">
        {oculto ? (
          pedido && <p className="todo quieto">{PONTOS}</p>
        ) : !e ? (
          <p className="todo quieto">Falta informar os números de 2029 no Planejamento para fazer esta conta.</p>
        ) : erro ? (
          <p className="todo warn">{erro}</p>
        ) : !p.custo.trim() ? (
          <p className="todo quieto">Falta o custo de lá. Só a passagem não diz se a viagem cabe.</p>
        ) : calculando ? (
          <p className="todo quieto">Calculando…</p>
        ) : !pedido ? null : pedido.chave !== chave ? (
          <p className="todo quieto">Vocês mudaram os números. Toquem em Ver se cabe no teto.</p>
        ) : !julgado ? (
          <p className="todo quieto">Não dá para calcular agora.</p>
        ) : (
          <Veredito j={julgado} />
        )}
      </div>
    </form>
  )
}

function Veredito({ j }: { j: Julgado }) {
  const r = j.resposta
  const tira = j.tira === null ? '' : ` Pagando agora, tira ${quantoTira(j.tira)} por mês de 2029.`
  if (r.tipo === 'falta o custo de la') return <p className="todo quieto">Falta o custo de lá.</p>
  if (r.tipo === 'cabe agora')
    return (
      <p className="todo ok">
        <span>
          <b>Cabe agora.</b> A viagem inteira sai por <Din v={r.custoCheio / 100} />.{tira}
        </span>
      </p>
    )
  if (r.tipo === 'cabe em')
    return (
      <p className="todo warn">
        <span>
          <b>Cabe em {mesDeAno(r.mes)}.</b> Hoje a viagem inteira, de <Din v={r.custoCheio / 100} />, aperta a reserva.
          {tira}
        </span>
      </p>
    )
  return (
    <p className="todo warn">
      <span>
        <b>Barata, mas fora do teto.</b> A viagem inteira sai por <Din v={r.custoCheio / 100} /> e passa{' '}
        <Din v={r.passa / 100} /> do teto.{tira}
      </span>
    </p>
  )
}
