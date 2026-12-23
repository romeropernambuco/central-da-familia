// Viagem da família, no Meu orçamento (dono, 23/12/2026): agora, parcelado ou daqui a 6 meses; o teto; e o cofrinho.
// As contas moram em lib/antesDeComprar.ts e lib/viagemDaFamilia.ts. Aqui nada é pago: só o cofrinho fica guardado.
// Só o casal vê. As contas pesadas rodam ao tocar em Calcular, para a digitação não travar.
import { useMemo, useState, useTransition, type ReactNode } from 'react'
import { useOlhoApp, useSessaoAtual } from '../app/contexto'
import { useFuturo } from '../app/useDados2'
import { useRascunho } from '../app/useRascunho'
import type { CompraEmEstudo, Saida } from '../lib/antesDeComprar'
import {
  arredondado,
  comoNoTeto,
  comoPaga,
  dinheiro,
  frase2029,
  lerCompra,
  lerDinheiro,
  lerParcelas,
  maiorTeto,
  nomeDaReserva,
  PERGUNTAS_DA_VIAGEM,
  porQueDoTeto,
  quantoTira,
  quemSegura,
  recadoDaViagem,
  responderViagem,
  seCabe,
  TITULO,
  type PerguntaDaViagem,
} from '../lib/frasesDaViagemDaFamilia'
import type { Centavos, FuturoEntrada } from '../lib/futuro'
import { reais } from '../lib/formato'
import { estudarViagem, falta2029SemViagem, tetosDaViagem, type Estudo } from '../lib/viagemDaFamilia'
import { Botao, CampoValor } from './base'
import { CofrinhoDoCruzeiro, useCofrinho, type Cofre } from './CofrinhoDoCruzeiro'
import { CampoPrivado } from './privacidade'
import './viagem-da-familia.css'

const CAMPOS = { valor: '', parcelas: '', depois: '', limite: '' }
type Campos = typeof CAMPOS

/** O que foi calculado e com que números: se a pessoa muda um campo, a resposta antiga sai da tela. */
interface Pedido<T> {
  chave: string
  dados: T
}
const chaveDaCompra = (c: Campos) => JSON.stringify([c.valor, c.parcelas, c.depois])
const chaveDoTeto = (c: Campos) => JSON.stringify([c.limite, c.parcelas])

/** Conta que o plano não consegue fazer não derruba a tela. */
function semTravar<T>(conta: () => T): T | null {
  try {
    return conta()
  } catch {
    // falta alguma taxa no plano: a tela avisa que não deu para calcular
    return null
  }
}

export function ViagemDaFamilia() {
  const { familia } = useSessaoAtual()
  return familia?.papel === 'casal' ? <BlocoDaViagem /> : null
}

function BlocoDaViagem() {
  const { ent, estado, atualizar } = useFuturo()
  const e = ent?.entrada
  return (
    <section className="viagem-familia" id="oViagem" aria-labelledby="oViagemT">
      {e ? (
        <ComPlano e={e} />
      ) : (
        <div className="card">
          <h2 id="oViagemT">Viagem da família</h2>
          {estado === 'erro' || estado === 'desligado' ? (
            <p role="alert">
              Não foi possível buscar os números de 2029. <Botao onClick={atualizar}>Tentar de novo</Botao>
            </p>
          ) : ent ? (
            <p>{ent.motivo || 'Falta informar os números de 2029 no Planejamento.'}</p>
          ) : (
            <p role="status">Buscando os números de 2029…</p>
          )}
        </div>
      )}
    </section>
  )
}

function ComPlano({ e }: { e: FuturoEntrada }) {
  const [campos, setCampos] = useRascunho<Campos>('cadastro:viagem-da-familia', CAMPOS)
  const mudar = (campo: keyof Campos) => (v: string) => setCampos(c => ({ ...c, [campo]: v }))
  const [compra, setCompra] = useState<Pedido<CompraEmEstudo> | null>(null)
  const estudo = useMemo(() => compra && semTravar(() => estudarViagem(e, compra.dados)), [e, compra])
  const cofre = useCofrinho(e)
  const lido = lerDinheiro(campos.limite, 'o limite por mês', true)
  const limite = lido.valor ?? null
  const valendo = compra?.chave === chaveDaCompra(campos)
  const doMomento = valendo ? estudo : null
  return (
    <>
      <AntesDeComprar
        e={e}
        campos={campos}
        mudar={mudar}
        calcular={setCompra}
        situacao={!compra ? 'novo' : !valendo ? 'mudou' : estudo ? 'pronto' : 'sem conta'}
        estudo={doMomento}
        limite={limite}
      />
      <div className="vf-grade">
        <div className="vf-coluna">
          <TetoDaViagem e={e} campos={campos} mudar={mudar} estudo={doMomento} />
          {doMomento && <PergunteAViagem e={e} estudo={doMomento} cofre={cofre} limite={limite} />}
        </div>
        <CofrinhoDoCruzeiro e={e} cofre={cofre} limite={limite} />
      </div>
    </>
  )
}

function Campo({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <label className="campo">
      <span>{nome}</span>
      {children}
    </label>
  )
}

function AntesDeComprar(p: {
  e: FuturoEntrada
  campos: Campos
  mudar: (campo: keyof Campos) => (v: string) => void
  calcular: (pedido: Pedido<CompraEmEstudo>) => void
  situacao: 'novo' | 'mudou' | 'pronto' | 'sem conta'
  estudo: Estudo | null
  limite: Centavos | null
}) {
  const { oculto } = useOlhoApp()
  const [calculando, comecar] = useTransition()
  const [erro, setErro] = useState('')
  const falta = useMemo(() => semTravar(() => falta2029SemViagem(p.e)), [p.e])
  const lida = lerCompra(p.campos)
  function calcular() {
    setErro(lida.erro ?? '')
    if (lida.valor) comecar(() => p.calcular({ chave: chaveDaCompra(p.campos), dados: lida.valor }))
  }
  return (
    <>
      <div className="card">
        <h2 id="oViagemT">Viagem da família</h2>
        <p className="sub">Antes de comprar, e o cofrinho do cruzeiro. É só simulação: nada é pago aqui.</p>
        <div role="status">
          {oculto ? (
            <div className="vf-recado">
              <p>Valores escondidos.</p>
            </div>
          ) : (
            <RecadoDoAlto {...p} erro={lida.erro ? erro : ''} calculando={calculando} />
          )}
        </div>
        <form
          className="vf-campos"
          onSubmit={ev => {
            ev.preventDefault()
            calcular()
          }}
        >
          <Campo nome="Quanto custa">
            <CampoValor valor={p.campos.valor} mudar={p.mudar('valor')} rotulo="Quanto custa a viagem" />
          </Campo>
          <Campo nome="Em quantas vezes, sem juros">
            <CampoPrivado
              className="inp"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Em quantas vezes, sem juros"
              value={p.campos.parcelas}
              onChange={ev => p.mudar('parcelas')(ev.target.value.replace(/\D/g, ''))}
            />
          </Campo>
          <Campo nome="Preço daqui a 6 meses (opcional)">
            <CampoValor valor={p.campos.depois} mudar={p.mudar('depois')} rotulo="Preço daqui a 6 meses, opcional" />
          </Campo>
          <Botao type="submit" variante="primario" carregando={calculando}>
            Calcular a viagem
          </Botao>
        </form>
        {!oculto && falta !== null && <p className={`vf-recado ${falta > 0 ? 'alerta' : 'bom'}`}>{frase2029(falta)}</p>}
      </div>
      {p.estudo && <AsSaidas e={p.e} estudo={p.estudo} />}
    </>
  )
}

function RecadoDoAlto(p: {
  e: FuturoEntrada
  situacao: 'novo' | 'mudou' | 'pronto' | 'sem conta'
  estudo: Estudo | null
  limite: Centavos | null
  erro: string
  calculando: boolean
}) {
  if (p.calculando) return <p className="vf-recado">Calculando…</p>
  if (p.erro) return <p className="vf-recado alerta">{p.erro}</p>
  if (p.estudo) {
    const r = recadoDaViagem(p.e, p.estudo, p.limite)
    return (
      <div className={`vf-recado ${r.tom}`}>
        <p className="vf-forte">{r.forte}</p>
        {r.resto.map(f => (
          <p key={f}>{f}</p>
        ))}
      </div>
    )
  }
  return (
    <p className="vf-recado">
      {p.situacao === 'novo'
        ? 'Digitem quanto custa e em quantas vezes. Depois, toquem em Calcular a viagem.'
        : p.situacao === 'mudou'
          ? 'Vocês mudaram os números. Toquem em Calcular a viagem.'
          : 'Não dá para fazer esta conta agora. Ela só vale para antes de 2029.'}
    </p>
  )
}

function AsSaidas({ e, estudo }: { e: FuturoEntrada; estudo: Estudo }) {
  const { oculto } = useOlhoApp()
  return (
    <section className="card" aria-labelledby="vfSaidas">
      <h3 id="vfSaidas">Agora, parcelado ou daqui a 6 meses?</h3>
      <div className="vf-saidas">
        {oculto
          ? (Object.keys(TITULO) as Saida[]).map(s => (
              <div className="vf-saida" key={s}>
                <p className="vf-cab">{TITULO[s]}</p>
                <p className="vf-tira">{reais(0)}</p>
              </div>
            ))
          : estudo.comparacao.saidas.map(s => {
              const melhor = s === estudo.melhor
              return (
                <div className={`vf-saida ${melhor ? 'melhor' : ''}`} key={s.saida}>
                  <p className="vf-cab">
                    {TITULO[s.saida]}
                    {melhor && <span className="chip ok">Menos tira</span>}
                  </p>
                  {s.tira === null ? (
                    <p>Não dá para dizer quanto tira de 2029.</p>
                  ) : (
                    <>
                      <p className="vf-tira">− {quantoTira(s.tira)}</p>
                      <p className="sub">por mês, em 2029</p>
                    </>
                  )}
                  <p>{comoPaga(s)}</p>
                  <p className={s.caixa === 'cabe' ? 'vf-bom' : 'vf-ruim'}>{seCabe(s)}</p>
                </div>
              )
            })}
      </div>
      {!oculto && (
        <>
          <p>
            <b>Se não viajarem:</b> 2029 não perde nada. Rendendo, {dinheiro(estudo.compra.valor)} de hoje viram cerca
            de {arredondado(estudo.rendendo)} em janeiro de 2029.
          </p>
          <p className="sub">Cabe quer dizer: {nomeDaReserva(e)} continua inteira.</p>
        </>
      )}
    </section>
  )
}

function TetoDaViagem(p: {
  e: FuturoEntrada
  campos: Campos
  mudar: (campo: keyof Campos) => (v: string) => void
  estudo: Estudo | null
}) {
  const { oculto } = useOlhoApp()
  const [calculando, comecar] = useTransition()
  const [erro, setErro] = useState('')
  const [pedido, setPedido] = useState<Pedido<{ limite: Centavos; parcelas: number }> | null>(null)
  const tetos = useMemo(
    () => pedido && semTravar(() => tetosDaViagem(p.e, pedido.dados.limite, pedido.dados.parcelas)),
    [p.e, pedido],
  )
  const lido = lerDinheiro(p.campos.limite, 'o limite por mês', true)
  // sem as parcelas da viagem, o teto compara só pagar agora e esperar
  const parcelas = lerParcelas(p.campos.parcelas).valor ?? 1
  function calcular() {
    setErro(lido.erro ?? '')
    if (lido.valor === undefined) return
    const dados = { limite: lido.valor, parcelas }
    comecar(() => setPedido({ chave: chaveDoTeto(p.campos), dados }))
  }
  const valendo = pedido?.chave === chaveDoTeto(p.campos)
  return (
    <section className="card" aria-labelledby="vfTeto">
      <h3 id="vfTeto">Até quanto dá para gastar?</h3>
      <form
        className="vf-campos"
        onSubmit={ev => {
          ev.preventDefault()
          calcular()
        }}
      >
        <Campo nome="Tirar de 2029 no máximo, por mês">
          <CampoValor valor={p.campos.limite} mudar={p.mudar('limite')} rotulo="Tirar de 2029 no máximo, por mês" />
        </Campo>
        <Botao type="submit" carregando={calculando}>
          Calcular o teto
        </Botao>
      </form>
      <div role="status">
        {oculto ? (
          valendo && <p className="vf-numero">{reais(0)}</p>
        ) : calculando ? (
          <p>Calculando…</p>
        ) : lido.erro && erro ? (
          <p className="vf-recado alerta">{erro}</p>
        ) : !pedido ? null : !valendo ? (
          <p className="vf-recado">Vocês mudaram os números. Toquem em Calcular o teto.</p>
        ) : !tetos ? (
          <p className="vf-recado">Não dá para calcular o teto agora.</p>
        ) : (
          <RespostaDoTeto {...p} tetos={tetos} {...pedido.dados} />
        )}
      </div>
    </section>
  )
}

function RespostaDoTeto(p: {
  e: FuturoEntrada
  estudo: Estudo | null
  tetos: NonNullable<ReturnType<typeof tetosDaViagem>>
  limite: Centavos
  parcelas: number
}) {
  const maior = maiorTeto(p.tetos)
  const porque = porQueDoTeto(p.e, maior, p.limite)
  if (!maior.valor) return <p className="vf-recado alerta">{porque}</p>
  // dentro = a saída recomendada cabe na reserva e respeita o limite
  const melhor = p.estudo?.melhor
  const dentro = p.estudo && !!melhor && melhor.tira! <= p.limite
  return (
    <>
      <p className="vf-numero">{dinheiro(maior.valor)}</p>
      <p className="vf-forte">é o teto, {comoNoTeto(maior, p.parcelas)}.</p>
      <p>{porque}</p>
      {p.estudo && (
        <p className={dentro ? 'vf-bom' : 'vf-ruim'}>
          {dentro ? 'A viagem de vocês fica dentro.' : 'A viagem de vocês passa do teto.'}
        </p>
      )}
      <ul>
        {p.tetos
          .filter(t => t !== maior)
          .map(t => (
            <li key={t.saida}>
              <span>
                <span className="vf-como">{comoNoTeto(t, p.parcelas)}</span>
                <span className="sub">quem segura é {quemSegura(p.e, t)}</span>
              </span>
              <b>{dinheiro(t.valor)}</b>
            </li>
          ))}
      </ul>
    </>
  )
}

function PergunteAViagem(p: { e: FuturoEntrada; estudo: Estudo; cofre: Cofre; limite: Centavos | null }) {
  const { oculto } = useOlhoApp()
  const [aberta, setAberta] = useState<PerguntaDaViagem | null>(null)
  const { calculo, planejado } = p.cofre
  const resposta = useMemo(() => {
    const cofre = calculo && planejado && { ...calculo, meta: planejado.meta }
    return aberta && semTravar(() => responderViagem(aberta, p.e, p.estudo, cofre, p.limite))
  }, [aberta, p.e, p.estudo, calculo, planejado, p.limite])
  return (
    <section className="card" aria-labelledby="vfPergunte">
      <h3 id="vfPergunte">Pergunte à viagem</h3>
      <div className="vf-perguntas">
        {(Object.keys(PERGUNTAS_DA_VIAGEM) as PerguntaDaViagem[]).map(k => (
          <Botao key={k} aria-pressed={aberta === k} onClick={() => setAberta(aberta === k ? null : k)}>
            {PERGUNTAS_DA_VIAGEM[k]}
          </Botao>
        ))}
      </div>
      <div role="status">
        {aberta && oculto && <p>Resposta escondida.</p>}
        {aberta && !oculto && (
          <>
            {(resposta ?? ['Não dá para fazer esta conta agora.']).map((f, i) => (
              <p key={f} className={i ? undefined : 'vf-forte'}>
                {f}
              </p>
            ))}
            <p className="sub">Fato: os valores que vocês digitaram. O efeito em 2029 é estimativa.</p>
          </>
        )}
      </div>
    </section>
  )
}
