import { copiarProtegido, textoPrivado } from '../../lib/olho'
import { falhaDeLeitura } from '../../app/falhasDeLeitura'
import { disponivelHojeCasa, livreDaSemana } from '../../lib/resumo/orcamento'
import { CasaDisponivelHoje } from '../../componentes/CasaDisponivelHoje'
import { useDestino } from '../../app/destinos'
import { CustoDaCasa } from '../../componentes/CustoDaCasa'
import { ConferenciaCasa } from '../../componentes/ConferenciasResumo'
import { EstadoVazio } from '../../componentes/EstadoVazio'
import './casa.css'
import { Icone } from '../../componentes/Icone'
import { desfazer, type AcaoDesfazivel } from '../../api/desfazer'
import { useRascunho } from '../../app/useRascunho'
import { Conferencia } from '../../componentes/Conferencia'
import { nomeInformado } from '../../lib/nomePessoa'
import { NomeDaPessoa } from '../../componentes/NomeDaPessoa'
import { CadastroAssessor } from './CadastroAssessor'
import { CampoPrivado, CampoValor } from '../../componentes/privacidade'
import { useEffect, useRef, useState } from 'react'
import { novoUuid } from '../../lib/seguro'
import { useConfig } from '../../app/useConfig'
import { useLeituraRemota } from '../../app/useLeituraRemota'
import {
  Users,
  ShoppingBasket,
  Flame,
  Wrench,
  FileText,
  Plus,
  MessageCircle,
  Check,
  KeyRound,
  CalendarDays,
  Trash2,
  Camera,
  LogOut,
  Copy,
  Calculator,
} from 'lucide-react'
import { LerCupom } from '../../componentes/LerCupom'
import { useAcoes, useDadosDoDia, useOlhoApp, useSessaoAtual } from '../../app/contexto'
import { useMembros } from '../../app/useMembros'
import { PrecisaDeVoce } from '../escritorio/Escritorio'
import { Din, Sheet } from '../../componentes/base'
import { FuncIco } from '../../componentes/Pergunta'
import { Qm } from '../../componentes/Qm'
import type { CasaDaEquipe, MarcaCasa } from '../../api/tipos'
import type { Folha, PessoaFolha } from '../escritorio/ajudantes'
import { AcaoConvite } from '../../componentes/AcaoConvite'
import {
  avisoDAE,
  centavos,
  dataCurta,
  diaSemana,
  hojeRecife,
  linkEquipe,
  linkWhatsApp,
  mensagemConvite,
  previsaoGas,
  reais,
  reservaFolha,
  segundaDaSemana,
  somaDias,
  textoParaValor,
  todoDia,
} from '../../lib/formato'

type Aba = 'feira' | 'prestadores' | 'gas' | 'folha' | 'custo'
interface Item {
  id: string
  nome: string
  ok: boolean
}
interface Prestador {
  id: string
  nome: string
  servico: string
  dia: number
  valor: number
  ultimaVez?: string
}
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const novoId = () => novoUuid().slice(0, 8)

/** Casa: feira da semana, prestadores, gás e Folha da Casa. A equipe tem a tela dela (CasaEquipe), sem nenhum valor em dinheiro. */
export function Casa() {
  const { familia } = useSessaoAtual()
  const equipe = familia?.papel === 'equipe'
  // A2: a pessoa da família (filha) vê só a lista e o gás: sem valor, sem Serviços, sem Folha, sem "Gerar código"
  const soCasal = familia?.papel === 'casal'
  const destino = useDestino()
  const permitida = (s: string): Aba =>
    s === 'gas' || (soCasal && ['prestadores', 'folha', 'custo'].includes(s)) ? (s as Aba) : 'feira'
  const [aba, setAba] = useState<Aba>(() => permitida(destino.secao))
  useEffect(() => {
    if (destino.rota === 'casa') setAba(permitida(destino.secao))
  }, [destino.secao, soCasal])
  if (equipe) return <CasaEquipe key={familia.id} />
  const abas: [Aba, string, JSX.Element][] = [
    ['feira', soCasal ? 'Feira' : 'Lista', <Icone desenho={ShoppingBasket} />],
    ...(soCasal ? [['prestadores', 'Serviços', <Icone desenho={Wrench} />] as [Aba, string, JSX.Element]] : []),
    ['gas', 'Gás', <Icone desenho={Flame} />],
    ...(soCasal ? [['folha', 'Folha', <Icone desenho={FileText} />] as [Aba, string, JSX.Element]] : []),
    ...(soCasal ? [['custo', 'Custo', <Icone desenho={Calculator} />] as [Aba, string, JSX.Element]] : []),
  ]
  return (
    <div className="view casa-visual" data-secao={aba}>
      <ConferenciaCasa />
      {equipe && (
        <p className="todo">
          <Icone desenho={Users} aria-hidden="true" />
          <span>
            Olá,{' '}
            <NomeDaPessoa editar pessoa={{ tipo: 'membro', id: familia?.membroId || '', nome: familia?.membroNome }} />!
            Aqui você anota o que comprou para casa e marca a lista. Toque no botão verde para lançar uma compra.
          </span>
        </p>
      )}
      <div className="segbar">
        <div className="seg compacta" role="group" aria-label="Parte da casa">
          {abas.map(([k, nome, ico]) => (
            <button key={k} type="button" aria-pressed={aba === k} onClick={() => setAba(k)}>
              {ico}
              {nome}
            </button>
          ))}
        </div>
      </div>
      {aba === 'feira' && <Feira />}
      {aba === 'prestadores' && soCasal && <Prestadores />}
      {aba === 'gas' && <Gas />}
      {aba === 'folha' && soCasal && <FolhaCasa />}
      {aba === 'custo' && soCasal && <CustoDaCasa abrir={setAba} />}
    </div>
  )
}

const FalhaConfig = ({ m }: { m: string }) =>
  m ? (
    <div role="alert">
      <EstadoVazio
        ilustracao="Erro"
        titulo="Não foi possível abrir o que está salvo"
        frase={`${textoPrivado(m)} Nada foi apagado. Quando a internet voltar, a tela se atualiza sozinha.`}
      />
    </div>
  ) : null

function Feira() {
  const { api, familia } = useSessaoAtual()
  const { tentar, toast, recarregar } = useAcoes()
  const { resumo, versao } = useDadosDoDia()
  const { oculto } = useOlhoApp()
  const hoje = hojeRecife()
  const [lista, setLista, falhaLista] = useConfig<Item[]>('casa_lista', [])
  const [pres, setPres] = useConfig<Record<string, string[]>>('casa_presenca', {})
  const [ponto] = useConfig<Record<string, Record<string, { chegou?: string; saiu?: string }>>>('casa_ponto', {})
  const [cupom, setCupom] = useState(false)
  const [folha] = useConfig<Folha>('casa_folha', { pessoas: [], daePaga: {} })
  const leitura = useLeituraRemota(
    familia?.id || '',
    familia ? () => api.lancamentos(familia.id, hoje.slice(0, 7)) : null,
    [api, versao],
  )
  const lanc = leitura.dado || []
  const [novo, setNovo] = useState('')
  const [cadastro, setCadastro] = useState(false)
  const [cod, setCod] = useState<{ nome: string; codigo: string; link: string } | null>(null)
  const [gerando, setGerando] = useState(false)
  const casaIds = new Set((resumo?.envelopes || []).filter(e => e.casa).map(e => e.id))
  const saiuHoje = centavos(
    lanc.filter(l => !l.apagado_em && l.data === hoje && casaIds.has(l.envelope_id)).reduce((s, l) => s + l.valor, 0),
  )
  const feira =
    (resumo?.envelopes || []).find(e => e.regra === 'semanal' && e.casa) || (resumo?.envelopes || []).find(e => e.casa)
  const [avisos, setAvisos] = useState<{ tipo: string; data: string; nome: string }[]>([])
  useEffect(() => {
    if (familia && familia.papel === 'casal')
      api.avisosCasa(familia.id).then(setAvisos).catch(falhaDeLeitura('os avisos da casa'))
  }, [api, familia, versao])
  const veioEquipe = avisos.filter(a => a.tipo === 'casa_presenca' && a.data === hoje).map(a => a.nome)
  const veio = [...new Set([...(pres[hoje] || []), ...veioEquipe])]
  const equipe = familia?.papel === 'equipe'
  const nomes = equipe ? [familia!.membroNome] : folha.pessoas.map(p => p.nome)
  const togglePres = (n: string) =>
    setPres({ ...pres, [hoje]: veio.includes(n) ? veio.filter(x => x !== n) : [...veio, n] })
  const livreSem = feira ? livreDaSemana(feira) : null
  const casal = familia?.papel === 'casal'
  // Pagamento informado e autoria sem pagamento são grupos distintos.
  const nomeDe = useMembros()
  const porQuem: Record<string, number> = {}
  for (const l of lanc)
    if (!l.apagado_em && casaIds.has(l.envelope_id) && (l.pago_por || l.autor) && !l.parcela)
      porQuem[l.pago_por ? 'pagou:' + l.pago_por : 'anotou:' + l.autor] = centavos(
        (porQuem[l.pago_por ? 'pagou:' + l.pago_por : 'anotou:' + l.autor] || 0) + l.valor,
      )

  return (
    <div className="tela-larga">
      <div className="col">
        <FalhaConfig m={falhaLista} />
        {feira && !equipe && (
          <section className="card aba-destaque cel-1" aria-labelledby="fSem">
            <div className="card-h">
              <h2 id="fSem">
                <Icone nome="casa" />
                Semana de {dataCurta(segundaDaSemana(hoje))}
              </h2>
            </div>
            {casal && <CasaDisponivelHoje valor={disponivelHojeCasa(resumo?.envelopes || [])} />}
            {/* B8: nunca "livre" e "passou" na mesma tela */}
            <p className="lbl">
              {textoPrivado(feira.nome)}:{' '}
              {!oculto && livreSem != null && livreSem < 0 ? 'passou nesta semana' : 'livre nesta semana'}
            </p>
            <div className="numrow">
              {!oculto && livreSem != null && livreSem < 0 ? (
                <span className="din-warn">
                  <Din v={-livreSem} tam="big" />
                </span>
              ) : (
                <Din v={Math.max(0, livreSem ?? feira.livre)} tam="big" />
              )}
              <Qm
                titulo={textoPrivado(`${feira.nome}: livre nesta semana`)}
                linhas={
                  feira.teto_semana != null
                    ? [
                        { linha: 'Teto da semana', valor: feira.teto_semana },
                        { linha: 'Já gasto desde segunda', valor: -(feira.gasto_semana || 0) },
                        { linha: 'Livre nesta semana', valor: livreSem! },
                      ]
                    : [
                        { linha: 'Combinado do mês', valor: feira.limite_mes },
                        { linha: 'Já gasto', valor: -feira.gasto_mes },
                        { linha: 'Livre', valor: feira.livre },
                      ]
                }
              />
            </div>
            <p className="sub">
              Gasto da semana <b>{reais(feira.gasto_semana || 0)}</b>
              {feira.teto_semana != null ? ` de ${reais(feira.teto_semana)}` : ''}
            </p>
            <div
              className={'meter ' + (oculto ? 'neutro' : livreSem != null && livreSem < 0 ? 'warn' : 'ok')}
              style={{ marginTop: 10 }}
              aria-hidden="true"
            >
              <i
                style={{
                  width: oculto
                    ? '50%'
                    : Math.min(100, ((feira.gasto_semana || 0) / (feira.teto_semana || 1)) * 100) + '%',
                }}
              />
            </div>
            {!oculto && livreSem != null && livreSem < 0 && (
              <p className="sub" style={{ marginTop: 8 }}>
                Na segunda começa uma semana nova.
              </p>
            )}
            {Object.keys(porQuem).length > 0 && (
              <p className="sub" style={{ marginTop: 10 }}>
                Este mês na Casa:{' '}
                {Object.entries(porQuem).map(([id, v], i, todos) => (
                  <span key={id}>
                    <NomeDaPessoa
                      autoria={id.startsWith('anotou:')}
                      pessoa={{
                        tipo: 'membro',
                        id: id.slice(id.indexOf(':') + 1),
                        nome: nomeDe(id.slice(id.indexOf(':') + 1)),
                      }}
                    />{' '}
                    {id.startsWith('pagou:') ? 'pagou' : 'anotou'} {reais(v)}
                    {i < todos.length - 1 ? '; ' : '.'}
                  </span>
                ))}
              </p>
            )}
            <button className="btn line" type="button" style={{ marginTop: 14 }} onClick={() => setCupom(true)}>
              <Icone desenho={Camera} />
              Ler cupom com foto
            </button>
          </section>
        )}
        {casal && (
          <section className="card cel-3" aria-labelledby="fEq">
            <div className="card-h">
              <h2 id="fEq">
                <Icone nome="assessor" />
                Assessores da Casa
              </h2>
            </div>
            <p className="sub" style={{ marginBottom: 10 }}>
              Cada Assessor da Casa entra com um convite e um código de 4 números. O acesso permite cuidar da Casa, sem
              ver valores de dinheiro.
            </p>
            {folha.pessoas.length ? (
              folha.pessoas.map(p => (
                <div key={p.id} className="li" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                  <span className="m">
                    <b>
                      <Icone nome="assessor" />{' '}
                      <NomeDaPessoa editar pessoa={{ tipo: 'assessor', id: p.id, nome: p.nome, funcao: p.funcao }} />
                    </b>
                    <small>
                      {textoPrivado(p.funcao || 'Função não informada')}
                      {p.celular && <> · {textoPrivado(p.celular)}</>}
                    </small>
                  </span>
                  <button
                    className="btn sm line"
                    type="button"
                    disabled={gerando}
                    onClick={async () => {
                      setGerando(true)
                      await tentar(async () => {
                        const r = await api.convidar(familia!.id, 'equipe', p.nome)
                        // o link leva o id do convite; o código de 4 números vai separado. Sem os 2, ninguém entra.
                        if (!r.codigo_4_digitos || !r.convite)
                          throw new Error('Não foi possível gerar o convite. Tente novamente.')
                        setCod({
                          nome: p.nome,
                          codigo: r.codigo_4_digitos,
                          link: linkEquipe(location.origin + location.pathname + location.search, r.convite),
                        })
                      })
                      setGerando(false)
                    }}
                  >
                    <Icone desenho={KeyRound} />
                    Gerar código
                  </button>
                </div>
              ))
            ) : (
              <EstadoVazio
                ilustracao="AssessorDaCasa"
                titulo="Quem cuida da Casa?"
                frase="Cadastre um Assessor da Casa para gerar o convite."
              />
            )}
            <button className="btn line" type="button" onClick={() => setCadastro(true)}>
              <Icone desenho={Plus} />
              Cadastrar Assessor da Casa
            </button>
            <p className="sub" style={{ marginTop: 10 }}>
              Renovação de convite e desligamento de acesso ainda não estão disponíveis.
            </p>
          </section>
        )}
      </div>

      <div className="col">
        {casal && (
          <section className="card" aria-labelledby="fHoje">
            <div className="card-h">
              <h2 id="fHoje">
                <Icone desenho={Users} aria-hidden="true" />
                Hoje, {diaSemana(hoje)} {dataCurta(hoje)}
              </h2>
            </div>
            <p className="sub" style={{ marginTop: -8, marginBottom: 12 }}>
              quem veio e o que saiu para casa
            </p>
            <div className="duas">
              <div>
                <p className="lbl">Quem veio</p>
                {nomes.length ? (
                  <div className="pills" style={{ marginTop: 8 }}>
                    {nomes.map((n, i) =>
                      nomeInformado(n) ? (
                        <button
                          key={n}
                          type="button"
                          className="pill"
                          aria-pressed={veio.includes(n)}
                          onClick={() => togglePres(n)}
                        >
                          {veio.includes(n) && <Icone desenho={Check} />}
                          {textoPrivado(n)}
                        </button>
                      ) : (
                        <NomeDaPessoa key={i} pessoa={{ tipo: 'assessor', id: folha.pessoas[i]?.id || '', nome: n }} />
                      ),
                    )}
                  </div>
                ) : (
                  <p className="sub" style={{ marginTop: 6 }}>
                    <Icone nome="assessor" /> Nenhum Assessor da Casa cadastrado.
                  </p>
                )}
                {Object.entries(ponto[hoje] || {}).map(([n, h]) => (
                  <p key={textoPrivado(n)} className="sub" style={{ marginTop: 6 }}>
                    <NomeDaPessoa pessoa={{ tipo: 'membro', id: `ponto:${hoje}:${n}`, nome: n }} />: chegou{' '}
                    {h.chegou || 'sem hora'}
                    {h.saiu ? `, saiu ${h.saiu}` : ''}
                  </p>
                ))}
              </div>
              <div>
                <p className="lbl">O que saiu</p>
                {leitura.carregando || leitura.erro || !leitura.dado ? (
                  <Conferencia erro={!!leitura.erro} repetir={leitura.repetir} />
                ) : (
                  <>
                    <Din v={saiuHoje} tam="mid" />
                    <p className="sub">{saiuHoje ? 'em compras da casa hoje' : 'nenhuma compra hoje'}</p>
                  </>
                )}
              </div>
            </div>
          </section>
        )}
        <section className="card cel-2" aria-labelledby="fLista">
          <div className="card-h">
            <h2 id="fLista">
              <Icone nome="casa" />
              Lista de compras
            </h2>
            <span className="chip">{lista.filter(i => !i.ok).length} faltam</span>
          </div>
          <ul className="list">
            {lista.map(i => (
              <li key={i.id} className="li" style={{ gridTemplateColumns: 'auto minmax(0,1fr) auto' }}>
                <label className="check casa-item" style={{ gridColumn: '1 / 3' }}>
                  <input
                    type="checkbox"
                    aria-label={textoPrivado(i.nome)}
                    checked={i.ok}
                    onChange={() => setLista(lista.map(x => (x.id === i.id ? { ...x, ok: !x.ok } : x)))}
                  />
                  <span
                    style={{ textDecoration: i.ok ? 'line-through' : 'none', color: i.ok ? 'var(--muted)' : 'inherit' }}
                  >
                    <span className="icone-chip">
                      <Icone nome="casa" />
                    </span>
                    <span className="m">
                      <b>{textoPrivado(i.nome)}</b>
                      <small>{i.ok ? 'Na cesta' : 'Falta comprar'}</small>
                    </span>
                  </span>
                </label>
                <button
                  className="iconbtn quieto"
                  type="button"
                  aria-label={`Tirar ${textoPrivado(i.nome)} da lista`}
                  onClick={() => setLista(lista.filter(x => x.id !== i.id))}
                >
                  <Icone desenho={Trash2} />
                </button>
              </li>
            ))}
          </ul>
          {!lista.length && !falhaLista && (
            <EstadoVazio
              ilustracao="CasaVazia"
              titulo="A lista está vazia"
              frase="Escreva abaixo o que falta em casa."
            />
          )}
          <form
            style={{ display: 'flex', gap: 8, marginTop: 10 }}
            onSubmit={async e => {
              e.preventDefault()
              if (novo.trim() && (await setLista([...lista, { id: novoId(), nome: novo.trim(), ok: false }])))
                setNovo('')
            }}
          >
            <CampoPrivado
              className="inp"
              placeholder="Acrescentar item"
              value={novo}
              onChange={e => setNovo(e.target.value)}
              aria-label="Novo item da lista"
            />
            <button className="btn line" type="submit" aria-label="Acrescentar">
              <Icone desenho={Plus} />
            </button>
          </form>
        </section>
      </div>
      {cadastro && (
        <CadastroAssessor
          fechar={() => {
            setCadastro(false)
            void recarregar()
          }}
        />
      )}
      {cupom && <LerCupom fechar={() => setCupom(false)} envelopePadrao={feira?.id} />}
      {cod && (
        <Sheet titulo={textoPrivado(`Convite de ${cod.nome}`)} fechar={() => setCod(null)}>
          <p className="lbl" style={{ justifyContent: 'center' }}>
            Código de 4 números
          </p>
          <p
            className="din big"
            style={{ letterSpacing: '.2em', textAlign: 'center' }}
            aria-label={oculto ? 'Código escondido' : 'Código ' + cod.codigo.split('').join(' ')}
          >
            {textoPrivado(cod.codigo, oculto)}
          </p>
          <p className="sub" style={{ textAlign: 'center' }}>
            {textoPrivado(cod.nome)} precisa das 2 coisas: abrir o link abaixo e digitar o código. Vale por 24 horas.
            Depois de 5 erros, gere outro.
          </p>
          <p className="linkbox" aria-label="Link do convite">
            {textoPrivado(cod.link, oculto)}
          </p>
          <a
            className="btn primary full"
            target="_blank"
            rel="noreferrer"
            href={
              oculto
                ? undefined
                : linkWhatsApp(
                    mensagemConvite('equipe', {
                      familia: familia!.nome,
                      quem: cod.nome,
                      link: cod.link,
                      codigo: cod.codigo,
                    }),
                  )
            }
            onClick={ev => {
              if (oculto) {
                ev.preventDefault()
                toast('Abra o olho para compartilhar este convite.')
              }
            }}
          >
            <Icone desenho={MessageCircle} />
            Abrir o WhatsApp com a mensagem
          </a>
          <button
            className="btn line full"
            type="button"
            onClick={() =>
              tentar(async () => {
                if (await copiarProtegido(cod.link, undefined, toast))
                  toast('Link copiado. O código vai separado: ' + cod.codigo)
              })
            }
          >
            <Icone desenho={Copy} />
            Copiar só o link
          </button>
          <p className="sub">O app só abre o WhatsApp com o texto pronto. Quem escolhe a conversa e envia é você.</p>
        </Sheet>
      )}
    </div>
  )
}

function proxDia(hoje: string, dow: number): string {
  for (let i = 0; i < 7; i++) {
    const d = somaDias(hoje, i)
    if (DIAS.indexOf(diaSemana(d)) === dow) return d
  }
  return hoje
}

function Prestadores() {
  const { abrirLancar } = useAcoes()
  const { resumo } = useDadosDoDia()
  const { oculto } = useOlhoApp()
  const hoje = hojeRecife()
  const [ps, setPs, falhaPs] = useConfig<Prestador[]>('casa_prestadores', [])
  const [novo, setNovo] = useState(false)
  const casaMensal = (resumo?.envelopes || []).find(e => e.casa && e.regra === 'mensal')
  return (
    <div className="view casa-visual">
      <FalhaConfig m={falhaPs} />
      <p className="todo">
        <Icone desenho={CalendarDays} aria-hidden="true" />
        <span>
          Jardineiro, piscineiro, diarista: o app lembra na véspera com a mensagem pronta. Quando a pessoa vier, toque
          em "Veio hoje" e o pagamento já abre para lançar.
        </span>
      </p>
      {!ps.length && !falhaPs && (
        <div className="card">
          <EstadoVazio
            ilustracao="AssessorDaCasa"
            titulo="Nenhum serviço cadastrado"
            frase="Ex.: jardineiro toda sexta, piscineiro toda quarta."
          />
        </div>
      )}
      <div className="envs">
        {ps.map(p => {
          const prox = proxDia(hoje, p.dia)
          const amanha = prox === somaDias(hoje, 1)
          const ehHoje = prox === hoje
          const veioHoje = p.ultimaVez === hoje
          const msg = `Oi, ${p.nome}! Confirmando ${ehHoje ? 'hoje' : amanhã(prox, hoje)} aqui em casa. Tudo certo?`
          return (
            <section className="card env" key={p.id} aria-label={textoPrivado(p.servico + ' ' + p.nome)}>
              <div className="env-h">
                <b>
                  {textoPrivado(p.servico)}:{' '}
                  <NomeDaPessoa editar pessoa={{ tipo: 'prestador', id: p.id, nome: p.nome }} />
                </b>
                <span className="regra">{todoDia(p.dia)}</span>
              </div>
              <div className="numrow">
                <Din v={p.valor} tam="mid" />
                <span className="sub">por visita</span>
              </div>
              <p className="sub">
                Próxima visita <b>{ehHoje ? 'hoje' : dataCurta(prox)}</b>
                {p.ultimaVez ? ` · veio por último ${dataCurta(p.ultimaVez)}` : ''}
              </p>
              {(amanha || (ehHoje && !veioHoje)) && (
                <p className="todo warn">{ehHoje ? 'É hoje.' : 'É amanhã.'} Mande a confirmação.</p>
              )}
              {veioHoje && (
                <p className="todo ok">
                  Visita de hoje marcada. Antes de pagar, veja em Gastos e entradas se o pagamento já foi anotado.
                </p>
              )}
              <div className="row-btns">
                <AcaoConvite classe="btn sm line" oculto={oculto} url={() => linkWhatsApp(msg)}>
                  <Icone desenho={MessageCircle} />
                  Confirmar
                </AcaoConvite>
                <button
                  className="btn sm primary"
                  type="button"
                  onClick={() => {
                    if (!veioHoje) setPs(ps.map(x => (x.id === p.id ? { ...x, ultimaVez: hoje } : x)))
                    abrirLancar({ envelope: casaMensal?.id, valor: p.valor, descricao: `${p.servico} ${p.nome}` })
                  }}
                >
                  <Icone desenho={Check} />
                  {veioHoje ? 'Anotar pagamento' : 'Veio hoje'}
                </button>
              </div>
            </section>
          )
        })}
      </div>
      <button className="btn line" type="button" style={{ justifySelf: 'start' }} onClick={() => setNovo(true)}>
        <Icone desenho={Plus} />
        Novo serviço
      </button>
      {novo && (
        <NovoPrestador
          fechar={() => setNovo(false)}
          salvar={async p => {
            const ok = await setPs([...ps, p])
            if (ok) setNovo(false)
            return ok
          }}
        />
      )}
    </div>
  )
}
function amanhã(d: string, hoje: string) {
  return d === somaDias(hoje, 1) ? 'amanhã' : `${diaSemana(d)}, ${dataCurta(d)}`
}

function NovoPrestador({ fechar, salvar }: { fechar: () => void; salvar: (p: Prestador) => Promise<boolean> }) {
  const [nome, setNome] = useRascunho('cadastro:prestador:nome', ''),
    [serv, setServ] = useRascunho('cadastro:prestador:serv', ''),
    [dia, setDia] = useRascunho('cadastro:prestador:dia', 6),
    [valor, setValor] = useRascunho('cadastro:prestador:valor', '')
  const [vazio, setVazio] = useState<'serv' | 'nome' | null>(null)
  const servRef = useRef<HTMLInputElement>(null),
    nomeRef = useRef<HTMLInputElement>(null)
  return (
    <Sheet titulo="Novo serviço da casa" fechar={fechar}>
      <form
        style={{ display: 'grid', gap: 12 }}
        onSubmit={async e => {
          e.preventDefault()
          const falta = !serv.trim() ? 'serv' : !nome.trim() ? 'nome' : null
          setVazio(falta)
          if (falta) return (falta === 'serv' ? servRef : nomeRef).current?.focus()
          if (await salvar({ id: novoId(), nome, servico: serv, dia, valor: textoParaValor(valor) }))
            [setNome, setServ, setDia, setValor].forEach(s => s.limpar())
        }}
      >
        <label className="campo">
          <span>Serviço</span>
          <CampoPrivado
            ref={servRef}
            className="inp"
            placeholder="Ex.: Jardineiro"
            aria-required="true"
            aria-invalid={vazio === 'serv'}
            aria-describedby={vazio === 'serv' ? 'aviso-novo-servico' : undefined}
            value={serv}
            onChange={e => {
              setServ(e.target.value)
              if (vazio === 'serv' && e.target.value.trim()) setVazio(null)
            }}
          />
        </label>
        <label className="campo">
          <span>Nome da pessoa</span>
          <CampoPrivado
            ref={nomeRef}
            className="inp"
            aria-required="true"
            aria-invalid={vazio === 'nome'}
            aria-describedby={vazio === 'nome' ? 'aviso-novo-servico' : undefined}
            value={nome}
            onChange={e => {
              setNome(e.target.value)
              if (vazio === 'nome' && e.target.value.trim()) setVazio(null)
            }}
          />
        </label>
        <div className="campo">
          <span>Dia que vem</span>
          <div className="pills">
            {DIAS.map((d, i) => (
              <button key={d} type="button" className="pill" aria-pressed={dia === i} onClick={() => setDia(i)}>
                {d.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>
        <label className="campo">
          <span>Valor por visita</span>
          <CampoValor valor={valor} mudar={v => setValor(v.replace(/[^\d,]/g, ''))} />
        </label>
        {vazio && (
          <p id="aviso-novo-servico" role="alert" className="erro">
            {vazio === 'serv' ? 'Informe o serviço, por exemplo Jardineiro.' : 'Informe o nome da pessoa.'}
          </p>
        )}
        <button className="btn primary full" type="submit">
          Salvar
        </button>
      </form>
    </Sheet>
  )
}

function Gas() {
  const { api, familia } = useSessaoAtual()
  const { versao } = useDadosDoDia()
  const hoje = hojeRecife()
  const [gasCfg, setGas, falhaGas] = useConfig<{ trocas: string[] }>('casa_gas', { trocas: [] })
  const [daEquipe, setDaEquipe] = useState<string[]>([])
  useEffect(() => {
    if (familia)
      api
        .avisosCasa(familia.id)
        .then(a => setDaEquipe(a.filter(x => x.tipo === 'casa_gas').map(x => x.data)))
        .catch(falhaDeLeitura('os avisos de gás'))
  }, [api, familia, versao])
  // trocas anotadas pelo casal (config) + trocas avisadas pela equipe (eventos)
  const gas = { trocas: [...new Set([...gasCfg.trocas, ...daEquipe])].sort() }
  const p = previsaoGas(gas.trocas)
  const hora = p.avisar && hoje >= p.avisar
  return (
    <div className="tela-larga">
      <section className="card" aria-labelledby="gT">
        <FalhaConfig m={falhaGas} />
        <div className="card-h">
          <h2 id="gT">
            <Icone desenho={Flame} aria-hidden="true" />
            Gás de cozinha
          </h2>
        </div>
        {p.media ? (
          <>
            <p className="lbl">Um botijão dura em média</p>
            <p className="din big">
              {p.media}
              <span className="cur" style={{ marginLeft: 6 }}>
                dias
              </span>
            </p>
            <p className="sub">
              Deve acabar perto de <b>{dataCurta(p.acaba!)}</b>. O app avisa em {dataCurta(p.avisar!)}, 5 dias antes.
            </p>
            {hora && (
              <p className="todo warn" style={{ marginTop: 12 }}>
                Hora de pedir o gás: faltam uns{' '}
                {Math.max(0, Math.round((Date.parse(p.acaba!) - Date.parse(hoje)) / 864e5))} dias.
              </p>
            )}
          </>
        ) : (
          <p className="sub">
            Toque em "Troquei hoje" cada vez que trocar o botijão. Com 2 trocas o app já calcula a média e avisa antes
            de acabar.
          </p>
        )}
        <button
          className="btn primary"
          type="button"
          style={{ marginTop: 14 }}
          disabled={gas.trocas.includes(hoje)}
          onClick={() => setGas({ trocas: [...gasCfg.trocas, hoje] })}
        >
          <Icone desenho={Check} />
          Troquei hoje
        </button>
      </section>
      <section className="card" aria-labelledby="gH">
        <div className="card-h">
          <h2 id="gH">
            <Icone nome="pendente" />
            Trocas anotadas
          </h2>
        </div>
        <ul className="list">
          {[...gas.trocas]
            .sort()
            .reverse()
            .map(d => (
              <li key={d} className="li" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
                <span className="m">
                  <b>
                    {diaSemana(d)}, {dataCurta(d)}
                  </b>
                </span>
              </li>
            ))}
        </ul>
        {!gas.trocas.length && (
          <EstadoVazio
            ilustracao="CasaVazia"
            titulo="Nenhuma troca anotada ainda."
            frase="As novidades da Casa aparecem aqui."
          />
        )}
      </section>
    </div>
  )
}

function FolhaCasa() {
  const hoje = hojeRecife()
  const mes = hoje.slice(0, 7)
  const [folha, setFolha, falhaFolha] = useConfig<Folha>('casa_folha', { pessoas: [], daePaga: {} })
  const [nova, setNova] = useState(false)
  const dae = avisoDAE(hoje, !!folha.daePaga?.[mes])
  const total = folha.pessoas.reduce((s, p) => s + reservaFolha(p.salario).total, 0)
  return (
    <div className="view casa-visual">
      <FalhaConfig m={falhaFolha} />
      {folha.pessoas.length > 0 &&
        (dae.mostrar ? (
          <section className="card" style={{ background: 'var(--warn-soft)' }} aria-label="Guia mensal do governo">
            <p className="lbl" style={{ color: 'var(--warn-ink)' }}>
              <FuncIco id="folha" size={24} />
              Folha da Casa
            </p>
            <h2 style={{ marginTop: 6, color: 'var(--warn-ink)' }}>
              A guia mensal do governo vence {dataCurta(dae.vence)}
            </h2>
            <p className="corpo" style={{ color: 'var(--warn-ink)', marginTop: 4 }}>
              {dae.dias > 0 ? `Faltam ${dae.dias} dias.` : 'Vence hoje.'} É a guia mensal dos Assessores da Casa com
              vínculo de emprego. Emita no eSocial Doméstico, pague no banco e registre o pagamento aqui.
            </p>
            <button
              className="btn dark"
              type="button"
              style={{ marginTop: 12 }}
              onClick={() => setFolha({ ...folha, daePaga: { ...folha.daePaga, [mes]: true } })}
            >
              <Icone desenho={Check} />
              Já paguei a guia deste mês
            </button>
          </section>
        ) : (
          <p className="todo ok">
            <Icone desenho={Check} aria-hidden="true" />
            <span>
              {folha.daePaga?.[mes]
                ? 'Guia mensal do governo marcada como paga.'
                : `A guia mensal do governo vence todo dia 7. O aviso aparece do dia 1 ao dia 7.`}
            </span>
          </p>
        ))}
      <section className="card" aria-labelledby="flT">
        <div className="card-h">
          <h2 id="flT">
            <Icone nome="assessor" />
            Assessores da Casa
          </h2>
        </div>
        <ul className="list">
          {folha.pessoas.map(p => {
            const r = reservaFolha(p.salario)
            return (
              <li key={p.id} className="li" style={{ gridTemplateColumns: 'auto minmax(0,1fr) auto' }}>
                <span className="tile">{textoPrivado((p.nome || '').charAt(0))}</span>
                <span className="m">
                  <b>
                    <NomeDaPessoa editar pessoa={{ tipo: 'assessor', id: p.id, nome: p.nome, funcao: p.funcao }} />
                  </b>
                  <small>
                    {textoPrivado(p.funcao)} · salário {reais(p.salario)}
                  </small>
                </span>
                <span className="v" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>
                    <Din v={r.total} />
                    <small className="sub" style={{ display: 'block' }}>
                      guardar/mês
                    </small>
                  </span>
                  <Qm
                    titulo={textoPrivado(`Férias e 13º de ${p.nome}`)}
                    linhas={[
                      { linha: '13º: 1 salário dividido por 12', valor: r.decimo },
                      { linha: 'Férias: 1 salário mais 1/3, dividido por 12', valor: r.ferias },
                      { linha: 'Guardar por mês', valor: r.total },
                    ]}
                    nota="Estimativa simples. Os encargos do governo (aposentadoria e fundo de garantia) já vêm na guia mensal."
                  />
                </span>
              </li>
            )
          })}
        </ul>
        {!folha.pessoas.length && !falhaFolha && (
          <EstadoVazio
            ilustracao="AssessorDaCasa"
            titulo="Ninguém cadastrado. Quem trabalha na sua casa?"
            frase="As novidades da Casa aparecem aqui."
          />
        )}
        {folha.pessoas.length > 0 && (
          <p className="sub" style={{ marginTop: 8 }}>
            No total, guardar <b>{reais(total)}</b> por mês para férias e 13º.
          </p>
        )}
        <button className="btn line" type="button" style={{ marginTop: 12 }} onClick={() => setNova(true)}>
          <Icone desenho={Plus} />
          Cadastrar pessoa
        </button>
      </section>
      {nova && (
        <NovaPessoa
          fechar={() => setNova(false)}
          salvar={async p => {
            const ok = await setFolha({ ...folha, pessoas: [...folha.pessoas, p] })
            if (ok) setNova(false)
            return ok
          }}
        />
      )}
    </div>
  )
}

function NovaPessoa({ fechar, salvar }: { fechar: () => void; salvar: (p: PessoaFolha) => Promise<boolean> }) {
  const [nome, setNome] = useRascunho('cadastro:assessor:nome', ''),
    [funcao, setFuncao] = useRascunho('cadastro:assessor:funcao', ''),
    [sal, setSal] = useRascunho('cadastro:assessor:sal', '')
  const [vazio, setVazio] = useState<'nome' | 'sal' | null>(null)
  const nomeRef = useRef<HTMLInputElement>(null)
  return (
    <Sheet titulo="Assessores da Casa" fechar={fechar}>
      <form
        style={{ display: 'grid', gap: 12 }}
        onSubmit={async e => {
          e.preventDefault()
          const falta = !nome.trim() ? 'nome' : !sal ? 'sal' : null
          setVazio(falta)
          if (falta === 'nome') return nomeRef.current?.focus()
          if (falta === 'sal') return document.getElementById('sal-nova-pessoa')?.focus()
          if (await salvar({ id: novoId(), nome, funcao: funcao || 'Assessor da Casa', salario: textoParaValor(sal) }))
            [setNome, setFuncao, setSal].forEach(s => s.limpar())
        }}
      >
        <label className="campo">
          <span>Nome</span>
          <CampoPrivado
            ref={nomeRef}
            className="inp"
            aria-required="true"
            aria-invalid={vazio === 'nome'}
            aria-describedby={vazio === 'nome' ? 'aviso-nova-pessoa' : undefined}
            value={nome}
            onChange={e => {
              setNome(e.target.value)
              if (vazio === 'nome' && e.target.value.trim()) setVazio(null)
            }}
          />
        </label>
        <label className="campo">
          <span>Função</span>
          <CampoPrivado
            className="inp"
            placeholder="Ex.: Cozinha, transporte, limpeza"
            value={funcao}
            onChange={e => setFuncao(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Salário na carteira</span>
          <CampoValor
            id="sal-nova-pessoa"
            valor={sal}
            mudar={v => {
              const limpo = v.replace(/[^\d,]/g, '')
              setSal(limpo)
              if (vazio === 'sal' && limpo) setVazio(null)
            }}
          />
          <small>Fica só com o casal. Os Assessores da Casa nunca veem valor de dinheiro.</small>
        </label>
        {vazio && (
          <p id="aviso-nova-pessoa" role="alert" className="erro">
            {vazio === 'nome' ? 'Informe o nome da pessoa.' : 'Informe o salário na carteira.'}
          </p>
        )}
        <button className="btn primary full" type="submit">
          Salvar
        </button>
      </form>
    </Sheet>
  )
}

/** Tela da equipe da casa: lista, compras, prestadores, gás e presença. Nenhum valor em dinheiro aparece aqui.
 *  Lê e marca pelo banco (casa_da_equipe e casa_marcar), na mesma lista que o casal usa. */
function CasaEquipe() {
  const { api, familia } = useSessaoAtual()
  const { toast, recarregar } = useAcoes()
  const { versao } = useDadosDoDia()
  const [marca, setMarca] = useState<{ familia: string; casa: CasaDaEquipe } | null>(null)
  const {
    dado: leitura,
    erro,
    repetir,
  } = useLeituraRemota(familia?.id || '', familia ? () => api.casaDaEquipe(familia.id) : null, [api, versao])
  const casa = marca?.familia === familia?.id ? marca!.casa : leitura
  const [novo, setNovo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [confirmarGas, setConfirmarGas] = useState(false)
  const [pendente, setPendente] = useState<{
    tipo: MarcaCasa
    dados: { id?: string; nome?: string }
    aviso?: string
  } | null>(null)
  const acaoAgendada = useRef<AcaoDesfazivel | null>(null)
  const aguardando = useRef(false)
  const agendar = (tipo: MarcaCasa, dados: { id?: string; nome?: string } = {}, aviso?: string) => {
    if (aguardando.current || trava.current) return
    aguardando.current = true
    setPendente({ tipo, dados, aviso })
    const acao: AcaoDesfazivel = {
      rotulo: 'Envio agendado',
      desfazer: async () => {
        cancelar()
        return true
      },
    }
    acaoAgendada.current = acao
    desfazer.registrar(acao)
  }
  const cancelar = () => {
    aguardando.current = false
    setPendente(null)
  }
  useEffect(() => {
    if (!pendente) return
    const timer = setTimeout(() => {
      if (desfazer.atual === acaoAgendada.current) desfazer.dispensar()
      acaoAgendada.current = null
      aguardando.current = false
      setPendente(null)
      void marcar(pendente.tipo, pendente.dados, pendente.aviso)
    }, 6000)
    return () => clearTimeout(timer)
  }, [pendente, familia?.id])
  const pedido = useRef(0)
  const trava = useRef(false)
  useEffect(() => {
    setMarca(null)
    cancelar()
    setConfirmarGas(false)
    const contador = pedido
    return () => {
      contador.current++
    }
  }, [api, familia?.id, versao])
  const hoje = casa?.hoje || hojeRecife()
  const marcar = async (tipo: MarcaCasa, dados?: { id?: string; nome?: string }, aviso?: string) => {
    if (!familia || trava.current || aguardando.current) return false
    trava.current = true
    setOcupado(true)
    const meu = ++pedido.current
    // E3 (conserto 9): depois de marcar, o "precisa de você" se refaz na hora (o piscineiro que veio sai da conta)
    try {
      const c = await api.casaMarcar(familia.id, tipo, dados)
      if (meu === pedido.current) setMarca({ familia: familia.id, casa: c })
      if (aviso) toast(aviso)
      try {
        await recarregar()
      } catch {
        /* A marcação já foi confirmada. */
      }
      return true
    } catch (e) {
      toast((e as Error).message)
      return false
    } finally {
      trava.current = false
      setOcupado(false)
    }
  }
  if (!casa || erro)
    return (
      <div className="view casa-visual">
        {erro ? (
          <div role="alert">
            <EstadoVazio
              ilustracao="Erro"
              titulo="Não foi possível abrir a Casa"
              frase={textoPrivado(erro)}
              acao={{ texto: 'Tentar novamente', aoClicar: repetir }}
            />
          </div>
        ) : (
          <p className="sub" role="status">
            Abrindo a Casa...
          </p>
        )}
      </div>
    )
  const ponto = casa.presenca.meu_ponto
  const compradoHoje = casa.comprado.filter(c => c.data === hoje)
  const g = casa.gas
  return (
    <div className="view casa-visual">
      <p className="todo">
        <Icone desenho={Users} aria-hidden="true" />
        <span>
          Olá,{' '}
          <NomeDaPessoa editar pessoa={{ tipo: 'membro', id: familia?.membroId || '', nome: familia?.membroNome }} />!
          Aqui você marca a lista, avisa quando chega e quando o gás é trocado. O casal vê tudo na hora.
        </span>
      </p>
      <button
        className="btn primary full"
        type="button"
        style={{ minHeight: 56 }}
        disabled={ocupado || !!pendente}
        onClick={() => setConfirmarGas(true)}
      >
        <Icone desenho={Flame} />O gás acabou
      </button>
      {confirmarGas && (
        <div className="card">
          <p>Avisar que falta gás na lista de compras?</p>
          <button
            className="btn primary"
            type="button"
            onClick={() => {
              setConfirmarGas(false)
              agendar('acabou', { nome: 'Gás de cozinha' }, 'Gás posto na lista de compras.')
            }}
          >
            Confirmar que acabou
          </button>
          <button className="btn line" type="button" onClick={() => setConfirmarGas(false)}>
            Cancelar
          </button>
        </div>
      )}
      {pendente && (
        <div role="status" className="todo">
          <span>Vai enviar em 6 segundos.</span>
        </div>
      )}
      <PrecisaDeVoce equipe />
      <EstadoEstoqueEquipe />
      <div className="tela-larga">
        <div className="col">
          <section className="card" aria-labelledby="eHoje">
            <div className="card-h">
              <h2 id="eHoje">
                <Icone desenho={Users} aria-hidden="true" />
                Hoje, {diaSemana(hoje)} {dataCurta(hoje)}
              </h2>
            </div>
            <div className="row-btns">
              <button
                className="btn primary"
                type="button"
                disabled={!!ponto.chegou || ocupado || !!pendente}
                onClick={() => agendar('cheguei', undefined, 'Chegada avisada para o casal.')}
              >
                <Icone desenho={Check} />
                {ponto.chegou ? `Chegou ${ponto.chegou}` : 'Cheguei'}
              </button>
              <button
                className="btn line"
                type="button"
                disabled={!ponto.chegou || !!ponto.saiu || ocupado || !!pendente}
                onClick={() => agendar('sai', undefined, 'Saída avisada para o casal.')}
              >
                <Icone desenho={LogOut} />
                {ponto.saiu ? `Saiu ${ponto.saiu}` : 'Saí'}
              </button>
            </div>
            <p className="lbl" style={{ marginTop: 14 }}>
              Comprado hoje
            </p>
            {compradoHoje.length ? (
              <ul className="list">
                {compradoHoje.map((c, i) => (
                  <li key={i} className="li" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
                    <span className="m">
                      <b>{textoPrivado(c.nome)}</b>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EstadoVazio
                ilustracao="CasaVazia"
                titulo="Nenhuma compra anotada hoje."
                frase="As novidades da Casa aparecem aqui."
              />
            )}
            {/* C4 (14/11): o "Anotar compra" da equipe é 1 só, o botão grande de baixo (App.tsx); a folha dele não tem valor */}
          </section>
          <section className="card" aria-labelledby="eGas">
            <div className="card-h">
              <h2 id="eGas">
                <Icone desenho={Flame} aria-hidden="true" />
                Gás de cozinha
              </h2>
            </div>
            {g.media_dias ? (
              <p className="sub">
                Um botijão dura uns <b>{g.media_dias} dias</b>. Próxima troca perto de{' '}
                <b>{dataCurta(g.proxima_troca!)}</b>.
              </p>
            ) : (
              <p className="sub">
                Toque em "Troquei o gás" cada vez que trocar o botijão. Com 2 trocas o app calcula a próxima.
              </p>
            )}
            {g.trocas.length > 0 && (
              <p className="sub" style={{ marginTop: 6 }}>
                Última troca: <b>{dataCurta(g.trocas[g.trocas.length - 1])}</b>
              </p>
            )}
            <button
              className="btn line"
              type="button"
              style={{ marginTop: 12 }}
              disabled={g.trocas.includes(hoje) || ocupado || !!pendente}
              onClick={() => agendar('troquei_gas', undefined, 'Troca de gás avisada para o casal.')}
            >
              <Icone desenho={Flame} />
              {g.trocas.includes(hoje) ? 'Gás trocado hoje' : 'Troquei o gás hoje'}
            </button>
          </section>
          <section className="card" aria-labelledby="ePrest">
            <div className="card-h">
              <h2 id="ePrest">
                <Icone desenho={Wrench} aria-hidden="true" />
                Quem vem para casa
              </h2>
            </div>
            {casa.prestadores.length ? (
              <ul className="list">
                {casa.prestadores.map(p => (
                  <li key={p.id} className="li" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                    <span className="m">
                      <b>
                        {textoPrivado(p.servico)}:{' '}
                        <NomeDaPessoa editar pessoa={{ tipo: 'prestador', id: p.id, nome: p.nome }} />
                      </b>
                      <small>
                        {todoDia(p.dia)} · próxima {p.proxima_visita === hoje ? 'hoje' : dataCurta(p.proxima_visita)}
                        {p.ultima_vez ? ` · veio ${p.ultima_vez === hoje ? 'hoje' : dataCurta(p.ultima_vez)}` : ''}
                      </small>
                    </span>
                    <button
                      className="btn sm line"
                      type="button"
                      disabled={p.ultima_vez === hoje || ocupado || !!pendente}
                      onClick={() => agendar('prestador_veio', { id: p.id }, `Avisado: ${p.nome} veio hoje.`)}
                    >
                      <Icone desenho={Check} />
                      {p.ultima_vez === hoje ? 'Veio' : 'Veio hoje'}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <EstadoVazio
                ilustracao="AssessorDaCasa"
                titulo="O casal ainda não cadastrou serviços."
                frase="As novidades da Casa aparecem aqui."
              />
            )}
          </section>
        </div>
        <div className="col">
          <section className="card" aria-labelledby="eLista">
            <div className="card-h">
              <h2 id="eLista">
                <Icone nome="casa" />
                Lista de compras
              </h2>
              <span className="chip">{casa.lista.filter(i => !i.ok).length} faltam</span>
            </div>
            <p className="sub" style={{ marginBottom: 8 }}>
              A mesma lista do casal. Sem marca = falta comprar. Marque quando comprar.
            </p>
            <ul className="list">
              {casa.lista.map(i => (
                <li key={i.id} className="li" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
                  <label className="check casa-item">
                    <input
                      type="checkbox"
                      aria-label={textoPrivado(i.nome)}
                      checked={i.ok}
                      disabled={ocupado || !!pendente}
                      onChange={() => agendar(i.ok ? 'acabou' : 'comprei', { id: i.id })}
                    />
                    <span
                      style={{
                        textDecoration: i.ok ? 'line-through' : 'none',
                        color: i.ok ? 'var(--muted)' : 'inherit',
                      }}
                    >
                      <span className="icone-chip">
                        <Icone nome="casa" />
                      </span>
                      <span className="m">
                        <b>{textoPrivado(i.nome)}</b>
                        <small>{i.ok ? 'Na cesta' : 'Falta comprar'}</small>
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {!casa.lista.length && (
              <EstadoVazio
                ilustracao="CasaVazia"
                titulo="A lista está vazia. Acabou alguma coisa? Escreva abaixo."
                frase="As novidades da Casa aparecem aqui."
              />
            )}
            <form
              style={{ display: 'flex', gap: 8, marginTop: 10 }}
              onSubmit={async e => {
                e.preventDefault()
                if (novo.trim() && (await marcar('acabou', { nome: novo.trim() }, 'Item posto na lista.'))) setNovo('')
              }}
            >
              <CampoPrivado
                className="inp"
                placeholder="Acabou alguma coisa?"
                value={novo}
                disabled={ocupado}
                onChange={e => setNovo(e.target.value)}
                aria-label="Item que acabou"
              />
              <button className="btn line" type="submit" disabled={ocupado} aria-label="Pôr na lista">
                <Icone desenho={Plus} />
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  )
}

export function EstadoEstoqueEquipe() {
  const { api, familia } = useSessaoAtual()
  const { versao } = useDadosDoDia()
  const equipe = familia?.papel === 'equipe'
  const { dado, erro, carregando, repetir } = useLeituraRemota(
    `${familia?.id}:estoque`,
    equipe ? () => api.estoque(familia!.id) : null,
    [api, versao],
  )
  if (!equipe) return null
  if (erro)
    return (
      <p role="alert">
        Não foi possível consultar a conferência do estoque.{' '}
        <button type="button" onClick={repetir}>
          Tentar novamente
        </button>
      </p>
    )
  if (carregando || !dado) return <p role="status">Consultando conferência do estoque…</p>
  const sem = dado.itens.filter(i => i.ativo && !dado.contagens.some(c => c.itens.some(x => x.item_id === i.id))).length
  return (
    <p className="sub">
      {sem
        ? `Sem conferência registrada: ${sem} ${sem === 1 ? 'item' : 'itens'}.`
        : 'Todos os itens ativos têm alguma conferência registrada.'}{' '}
      Isso não confirma o estoque de hoje.
    </p>
  )
}
