import { textoPrivado, PONTOS } from '../../lib/olho'
import { aoLimparLeituras } from '../../lib/invalidacao'
import { totaisGuardado } from '../../lib/resumo/guardado'
import './guardado.css'
import '../../componentes/planilha.css'
import { EstadoVazio } from '../../componentes/EstadoVazio'
import { Botao } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { useRascunho } from '../../app/useRascunho'
import { NomeDaPessoa } from '../../componentes/NomeDaPessoa'
import { ouvirAtalhoGuardado } from './atalhos'
import { CampoPrivado, CampoDecimal } from '../../componentes/privacidade'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Droplets,
  HelpCircle,
  Plus,
  Landmark,
  PartyPopper,
  ShieldAlert,
  X,
} from 'lucide-react'
import { useAcoes, useDadosDoDia, useOlhoApp, useSessaoAtual } from '../../app/contexto'
import { useFuturo, useGuardado } from '../../app/useDados2'
import { TODOS_OS_BANCOS, type FuturoSaida } from '../../lib/futuro'
import { useAdultos } from '../../app/useMembros'
import { Imoveis } from '../../componentes/Imoveis'
import { SalarioDaGordura } from '../../componentes/SalarioDaGordura'
import { SeparacaoDoMes } from '../../componentes/SeparacaoDoMes'
import { DinheiroNaRua } from './DinheiroNaRua'
import { pctDoTotal, porBanco } from './porBanco'
import { FichaAplicacao } from '../../componentes/FichaAplicacao'
import { aplicacaoMinha } from '../../lib/dono'
import { CampoValor, Din, Sheet } from '../../componentes/base'
import type { Api, GuardadoAplicacao, GuardadoHoje, TipoAplicacao } from '../../api/tipos'
import { criarChaveToque, umaPorVez } from '../../lib/seguro'
import { dataCurta, hojeRecife, reais, textoParaValor, valorDigitadoValido } from '../../lib/formato'
import {
  CDI_DIA_PADRAO,
  ROTULO_TIPO,
  barras30,
  cdiDiaDoAno,
  exemploVazio,
  marcoGuardado,
  pct,
  rendeQuanto,
} from '../../lib/guardado'

const marcosVistos = new WeakMap<Api, Map<string, number>>()
aoLimparLeituras(api => {
  marcosVistos.delete(api)
})

const TORNEIRA =
  "Pense numa torneira pingando numa caixa d'água. O que você guardou é a água da caixa. O rendimento é o pingo de cada dia útil: pinga pouco, mas pinga todo dia, e o pingo de hoje já rende amanhã. No sábado, no domingo e no feriado a torneira fecha, por isso o dia mostra R$ 0."
type Folha =
  | { tipo: 'nova' }
  | { tipo: 'aporte' | 'resgate'; app?: GuardadoAplicacao }
  | { tipo: 'app'; app: GuardadoAplicacao }
  | null

/** Guardado (a caixinha): a resposta de "quanto rendeu hoje?" em 1 número. Só o casal abre. */
export function Guardado() {
  const { api, sessao, familia } = useSessaoAtual()
  const { explicar } = useAcoes()
  const { resumo } = useDadosDoDia()
  const { oculto } = useOlhoApp()
  const { g, estado, atualizar } = useGuardado()
  // E7 (F10): o aviso do FGC vem do motor (futuro().avisos_fgc); a tela só escreve
  const { saida } = useFuturo()
  const [grafico, setGrafico] = useState<'dia' | 'saldo'>('saldo')
  const [, redesenharMarco] = useState(0)
  const [folha, setFolha] = useState<Folha>(null)

  useEffect(() => {
    const abrir = () => {
      const [rota, consulta = ''] = location.hash.split('?')
      const parametros = new URLSearchParams(consulta)
      const tipo =
        parametros.get('nova') === '1'
          ? 'nova'
          : parametros.get('guardar') === '1'
            ? 'aporte'
            : parametros.get('tirar') === '1'
              ? 'resgate'
              : null
      if (!tipo) return
      parametros.delete('nova')
      parametros.delete('guardar')
      parametros.delete('tirar')
      const resto = parametros.toString()
      history.replaceState(history.state, '', location.pathname + location.search + rota + (resto ? '?' + resto : ''))
      setFolha({ tipo })
    }
    const parar = ouvirAtalhoGuardado(tipo => setFolha({ tipo }))
    abrir()
    window.addEventListener('hashchange', abrir)
    return () => {
      parar()
      window.removeEventListener('hashchange', abrir)
    }
  }, [])
  if (familia?.papel !== 'casal')
    return (
      <div className="card">
        <EstadoVazio
          ilustracao="SemAplicacoes"
          titulo="Vamos cuidar do seu guardado"
          frase="O Guardado mostra o dinheiro da família. Só o casal vê esta tela."
        />
      </div>
    )
  if (estado === 'desligado')
    return (
      <div className="card">
        <EstadoVazio
          ilustracao="SemAplicacoes"
          titulo="Vamos cuidar do seu guardado"
          frase="O Guardado ainda está sendo ligado. Logo aparece aqui quanto o dinheiro rendeu hoje."
        />
      </div>
    )
  if (estado === 'erro')
    return (
      <div className="card" role="alert">
        <EstadoVazio
          ilustracao="Erro"
          titulo="Não foi possível conferir."
          frase={g ? 'Dados desatualizados.' : 'Tente novamente em instantes.'}
          acao={{ texto: 'Tentar de novo', aoClicar: atualizar }}
        />
      </div>
    )
  if (!g)
    return (
      <div className="card">
        <p className="sub">Buscando quanto rendeu hoje…</p>
      </div>
    )

  const abrirConta = () =>
    explicar({ titulo: 'Rendeu hoje', linhas: g.explicacao, nota: `${taxaTexto(g, true)} ${TORNEIRA}` })

  if (!g.aplicacoes.length)
    return (
      <>
        <div data-secao="aplicacoes">
          <GuardadoVazio g={g} comecar={() => setFolha({ tipo: 'nova' })} />
        </div>
        <DinheiroNaRua taxaAno={g.cdi_usado.pct_ano} aplicacoes={g.aplicacoes} />
        <Imoveis aplicado={0} />
        {folha?.tipo === 'nova' && <NovaAplicacao fechar={() => setFolha(null)} />}
      </>
    )

  const barras = barras30(g.por_dia_30)
  const temFolga = barras.some(b => !b.util)
  // G9: a reserva contada em meses do combinado de quem olha
  const meuEnv = resumo?.envelopes.find(e => e.id === familia.envelopeId && !e.casa)
  // o casal conta o guardado da família contra o combinado da família inteira (pessoa, casa e feira); antes contava
  // só o limite pessoal e dizia "83 meses" para quem gasta R$ 4.500 por mês (simulação de 22/11)
  const daFamilia = familia.papel === 'casal'
  const meuLim = daFamilia
    ? (resumo?.envelopes || []).reduce((s, e) => s + (e.limite_base ?? e.limite_mes), 0)
    : meuEnv
      ? (meuEnv.limite_base ?? meuEnv.limite_mes)
      : 0
  const seu = daFamilia ? g.total : (g.seu_total ?? g.total)
  const meses = meuLim > 0 ? Math.floor(seu / meuLim) : 0
  // E2 (regra nova, 13/11): o casal vê tudo o que está guardado, com o nome de quem é; mexe só no seu e no do casal
  const doOutro = new Map<string, number>()
  for (const a of g.aplicacoes)
    if (!aplicacaoMinha(a, familia))
      doOutro.set(a.titular || `titular:${a.id}`, (doOutro.get(a.titular || `titular:${a.id}`) || 0) + a.saldo)
  const minhas = g.aplicacoes.filter(a => aplicacaoMinha(a, familia))
  const bancos = porBanco(g.aplicacoes)
  // G10: 1 aviso só por marco, que some quando a pessoa fecha
  const marco = marcoGuardado(g.saldo_30_seu || g.saldo_30 || [])
  const pessoa = JSON.stringify([sessao?.userId, familia.id, familia.membroId])
  const marcoVisto = marcosVistos.get(api)?.get(pessoa)
  return (
    <div className="view f30-guardado">
      {marco && marcoVisto !== marco.valor && (
        <p className="todo ok marco" role="status">
          <Icone desenho={PartyPopper} aria-hidden="true" />
          <span>
            <b>
              {g.saldo_30_seu ? 'Seu guardado' : 'O guardado'} passou de {reais(marco.valor)}
            </b>{' '}
            no dia {dataCurta(marco.dia)}. Está crescendo.
          </span>
          <button
            className="iconbtn"
            type="button"
            aria-label="Fechar o aviso"
            onClick={() => {
              let vistos = marcosVistos.get(api)
              if (!vistos) {
                vistos = new Map()
                marcosVistos.set(api, vistos)
              }
              vistos.set(pessoa, marco.valor)
              redesenharMarco(n => n + 1)
            }}
          >
            <Icone desenho={X} />
          </button>
        </p>
      )}
      <section className="card guard-hoje aba-destaque" aria-labelledby="gHoje">
        <h2 id="gHoje" className="lbl">
          Rendeu hoje
        </h2>
        <div className="numrow">
          <Din v={totaisGuardado(g).hoje} tam="hero" />
        </div>
        {g.motivo_zero ? (
          <p className="guard-motivo">{textoPrivado(g.motivo_zero)}</p>
        ) : (
          <p className="apoio">Já sem o imposto. É o que entrou a mais no seu dinheiro guardado hoje.</p>
        )}
        <dl className="guard-3">
          <div>
            <dt>Neste mês</dt>
            <dd>
              <Din v={totaisGuardado(g).mes} />
            </dd>
          </div>
          <div>
            <dt>Desde o início</dt>
            <dd>
              <Din v={totaisGuardado(g).desdeInicio} />
            </dd>
          </div>
          <div className="tot">
            <dt>{doOutro.size ? 'A família tem guardado' : 'Você tem guardado'}</dt>
            <dd>
              <Din v={totaisGuardado(g).total} />
            </dd>
          </div>
        </dl>
        {g.seu_total != null && (doOutro.size > 0 || (g.casal_total || 0) > 0) && (
          <p className="guard-dono">
            <span>
              No seu nome <b>{reais(g.seu_total)}</b>
            </span>
            {[...doOutro].map(([n, v]) => (
              <span key={n} data-do-outro={textoPrivado(n)}>
                No nome de{' '}
                <NomeDaPessoa
                  pessoa={{ tipo: 'membro', id: n, nome: g.aplicacoes.find(a => a.titular === n)?.titular_nome }}
                />{' '}
                <b>{reais(v)}</b>
              </span>
            ))}
            {(g.casal_total || 0) > 0 && (
              <span>
                Do casal <b>{reais(g.casal_total || 0)}</b>
              </span>
            )}
          </p>
        )}
        <SalarioDaGordura />
        <SeparacaoDoMes />
        {meses > 0 && !oculto && (
          <p className="sub guard-meses">
            {daFamilia ? 'O guardado da família' : 'O que está no seu nome'} cobre{' '}
            <b>{meses === 1 ? '1 mês' : `${meses} meses`}</b>{' '}
            {daFamilia ? 'do combinado da família' : 'do seu combinado'} de {reais(meuLim)}
            {daFamilia ? ' por mês' : ''}.
          </p>
        )}
        <button type="button" className="explica-l" onClick={abrirConta}>
          <Icone desenho={HelpCircle} aria-hidden="true" /> De onde veio esse número?
        </button>
      </section>

      <div className="guard-acoes">
        <Botao variante="primario" type="button" disabled={!minhas.length} onClick={() => setFolha({ tipo: 'aporte' })}>
          <Icone desenho={ArrowDownToLine} />
          Guardar dinheiro
        </Botao>
        <Botao
          variante="secundario"
          type="button"
          disabled={!minhas.length}
          onClick={() => setFolha({ tipo: 'resgate' })}
        >
          <Icone desenho={ArrowUpFromLine} />
          Tirar dinheiro
        </Botao>
        <Botao variante="secundario" type="button" onClick={() => setFolha({ tipo: 'nova' })}>
          <Icone desenho={Plus} />
          Nova aplicação
        </Botao>
      </div>

      <div className="tela-larga">
        <div className="col">
          {/* No computador os imóveis sobem para a coluna do gráfico; no celular continuam depois do dinheiro na rua */}
          <div className="sobe-no-computador">
            <section className="card" aria-labelledby="gApps" data-secao="aplicacoes">
              <div className="card-h">
                <h2 id="gApps">
                  <Icone nome="guardar" />
                  Quanto tem em cada banco
                </h2>
                {/* B15: as palavras do banco em 1 frase simples cada */}
                <button
                  type="button"
                  className="lnk"
                  onClick={() =>
                    explicar({
                      cabeca: 'O que quer dizer cada palavra?',
                      titulo: 'As palavras do banco, em 1 frase cada',
                      linhas: [],
                      nota: PALAVRAS,
                    })
                  }
                >
                  <Icone desenho={HelpCircle} />O que é CDB, CDI, LCA?
                </button>
              </div>
              <table className="guard-bancos">
                <caption className="sr-only">Quanto tem em cada banco</caption>
                <thead>
                  <tr>
                    <th scope="col">Banco</th>
                    <th scope="col">Tem</th>
                    <th scope="col">% do total</th>
                  </tr>
                </thead>
                <tbody>
                  {bancos.grupos.map(b => (
                    <tr key={b.banco}>
                      <th scope="row">{textoPrivado(b.banco)}</th>
                      <td>
                        <Din v={b.total} />
                      </td>
                      <td>{oculto ? PONTOS : pctDoTotal(b.parte)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total</th>
                    <td>
                      <Din v={bancos.total} />
                    </td>
                    <td>{oculto ? PONTOS : '100%'}</td>
                  </tr>
                </tfoot>
              </table>
              {bancos.grupos.map(b => (
                <div key={b.banco} className="guard-banco">
                  <h3 className="guard-banco-h">
                    <span>{textoPrivado(b.banco)}</span>
                    <Din v={b.total} />
                  </h3>
                  <ul className="list">
                    {b.itens.map(a => (
                      <li
                        key={a.id}
                        {...(aplicacaoMinha(a, familia) ? {} : { 'data-do-outro': textoPrivado(a.titular_nome || '') })}
                      >
                        <button
                          className="li"
                          type="button"
                          onClick={() => setFolha({ tipo: 'app', app: a })}
                          aria-label={`${textoPrivado(a.nome)}${aplicacaoMinha(a, familia) ? '' : `, no nome de ${textoPrivado(a.titular_nome)}`}: rendeu hoje ${reais(a.rendeu_hoje_liquido)}, tem ${reais(a.saldo)}. Abrir.`}
                        >
                          <span className="tile">
                            <Icone desenho={Landmark} />
                          </span>
                          <span className="m">
                            <b>{textoPrivado(a.nome)}</b>
                            {a.titular !== undefined && (
                              <small className="dono">{a.titular ? textoPrivado(a.titular_nome) : 'do casal'}</small>
                            )}
                            <small>
                              {rendeQuanto(a, true)} ·{' '}
                              {a.liquidez === 'diaria'
                                ? 'tira quando quiser'
                                : a.vence_em
                                  ? `vence ${dataCurta(a.vence_em)}`
                                  : 'só no vencimento'}
                            </small>
                            <small>Rendeu hoje {reais(a.rendeu_hoje_liquido)}</small>
                          </span>
                          <span className="v guard-v">
                            <small>tem</small>
                            <Din v={a.saldo} />
                          </span>
                          <Icone nome="abrir" className="f30-seta" />
                        </button>
                        {a.titular && <NomeDaPessoa pessoa={{ tipo: 'membro', id: a.titular, nome: a.titular_nome }} />}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          </div>
        </div>
        <div className="col">
          <section className="card" aria-labelledby="g30">
            <div className="card-h">
              <h2 id="g30">
                <Icone nome="guardado" />
                Últimos 30 dias
              </h2>
            </div>
            <div className="seg compacta" role="group" aria-label="O que mostrar" style={{ marginBottom: 12 }}>
              <button type="button" aria-pressed={grafico === 'saldo'} onClick={() => setGrafico('saldo')}>
                <Icone nome="abrir" />
                Quanto tenho
              </button>
              <button type="button" aria-pressed={grafico === 'dia'} onClick={() => setGrafico('dia')}>
                <Icone nome="abrir" />
                Rendeu por dia
              </button>
            </div>
            {grafico === 'saldo' && g.saldo_30 ? (
              <LinhaSaldo s={g.saldo_30} />
            ) : (
              <>
                {oculto ? (
                  <p className="sub">Gráfico oculto.</p>
                ) : (
                  <div
                    className="barras30"
                    role="img"
                    aria-label={`Rendimento de cada um dos últimos 30 dias. O maior dia rendeu ${reais(Math.max(...g.por_dia_30.map(d => d.liquido)))}.`}
                  >
                    {barras.map(b => (
                      <i
                        key={b.data}
                        className={
                          (b.util ? '' : 'folga') +
                          (b.data === g.por_dia_30[g.por_dia_30.length - 1]?.data ? ' hoje' : '')
                        }
                        style={{ height: b.util ? `${Math.max(b.altura, 3)}%` : undefined }}
                        title={`${dataCurta(b.data)}: ${b.util ? reais(b.liquido) : 'não rende'}`}
                      />
                    ))}
                  </div>
                )}
                <ul
                  style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}
                  aria-label="Rendimento por dia"
                >
                  {g.por_dia_30.map(d => (
                    <li key={d.data}>
                      {dataCurta(d.data)}: {oculto ? PONTOS : reais(d.liquido)}
                    </li>
                  ))}
                </ul>
                <div className="barras30-pe">
                  <span>{dataCurta(g.por_dia_30[0]?.data || hojeRecife())}</span>
                  <span>hoje</span>
                </div>
                <div className="leg" style={{ marginTop: 10 }}>
                  <span>
                    <i className="q" />
                    dia útil: rendeu
                  </span>
                  <span>
                    <i className="q hoje" />
                    hoje
                  </span>
                  {temFolga && (
                    <span>
                      <i className="q folga" />
                      sábado, domingo e feriado: não rende
                    </span>
                  )}
                </div>
              </>
            )}
          </section>
          {/* RODADA_PATRIMONIO: imóveis dentro do Guardado (só o casal; o bloco some pra filha e equipe) */}
          <DinheiroNaRua taxaAno={g.cdi_usado.pct_ano} aplicacoes={g.aplicacoes} />
          <div className="fica-por-ultimo">
            {saida && saida.avisos_fgc.length > 0 && <AvisoFGC avisos={saida.avisos_fgc} />}
            <p className="sub guard-taxa">
              <Icone desenho={Droplets} aria-hidden="true" />
              <span>{taxaTexto(g)}</span>
            </p>
            <Imoveis aplicado={g.total} />
          </div>
        </div>
      </div>

      {folha?.tipo === 'nova' && <NovaAplicacao fechar={() => setFolha(null)} />}
      {(folha?.tipo === 'aporte' || folha?.tipo === 'resgate') && (
        <Movimentar
          g={{ ...g, aplicacoes: minhas }}
          tipo={folha.tipo}
          inicial={folha.app}
          fechar={() => setFolha(null)}
        />
      )}
      {folha?.tipo === 'app' && (
        <Aplicacao a={folha.app} fechar={() => setFolha(null)} mover={tipo => setFolha({ tipo, app: folha.app })} />
      )}
    </div>
  )
}

/** B15: as palavras do Guardado em 1 frase simples cada (fica no "O que é CDB, CDI, LCA?"). */
const PALAVRAS =
  'CDI: a taxa que os bancos usam entre si; o que rende é medido por ela (100% do CDI = rende igual a essa taxa). CDB: você empresta dinheiro pro banco e ele te devolve com rendimento. LCA e LCI: parecido com o CDB, mas sem imposto de renda; o dinheiro vai pra agricultura ou pra imóveis. Tesouro Selic: você empresta pro governo; dá pra tirar quase quando quiser. Caixinha: o cofrinho do app do banco; rende todo dia e dá pra tirar na hora. Reserva: o dinheiro que a família combinou nunca gastar (fica de fora do número de hoje). Guardado: o que entra a mais vem pra cá, rende e conta pra 2029.'
/** Rodapé: "Taxa dos bancos de 10/11: 13,65% ao ano." Na conta (completo): + o CDI explicado, o dia útil e a fonte. */
function taxaTexto(g: GuardadoHoje, completo = false): string {
  const c = g.cdi_usado
  if (!c.pct_ano) return 'Ainda sem a taxa dos bancos de hoje.'
  const curto = `Taxa dos bancos${c.data ? ` de ${dataCurta(c.data)}` : ''}: ${pct(c.pct_ano)} ao ano.`
  if (!completo) return curto
  const fonte = /manual/i.test(c.fonte) ? 'digitada à mão, com o valor do Banco Central' : c.fonte || 'Banco Central'
  return `${curto} É o CDI, ${pct(cdiDiaDoAno(c.pct_ano) * 100, 6)} por dia útil. Fonte: ${fonte}.`
}

function GuardadoVazio({ g, comecar }: { g: GuardadoHoje; comecar: () => void }) {
  const ex = exemploVazio(g.cdi_usado.pct_ano ? cdiDiaDoAno(g.cdi_usado.pct_ano) : CDI_DIA_PADRAO)
  return (
    <div className="view f30-guardado">
      <section className="card guard-hoje aba-destaque">
        <h2 className="lbl">Rendeu hoje</h2>
        <div className="numrow">
          <Din v={0} tam="hero" />
        </div>
        <EstadoVazio
          ilustracao="SemAplicacoes"
          titulo="Seu guardado começa aqui"
          frase="Diga onde o dinheiro está e acompanhe o rendimento de cada dia."
        />
        <div className="guard-ex">
          <p>
            <b>Exemplo:</b> {reais(ex.valor)} numa caixinha rendem perto de <b>{reais(ex.porDia)} por dia útil</b> e{' '}
            <b>{reais(ex.porMes)} por mês</b>, já sem o imposto.
          </p>
          <details className="salario-porque">
            <summary>Por quê?</summary>
            <p className="sub">A caixinha do exemplo paga 100% da taxa dos bancos (o CDI). {TORNEIRA}</p>
          </details>
        </div>
        <Botao variante="primario" type="button" onClick={comecar}>
          <Icone desenho={Plus} />
          Começar a guardar
        </Botao>
      </section>
    </div>
  )
}

const TIPOS: TipoAplicacao[] = ['caixinha', 'cdb', 'lci_lca', 'tesouro_selic', 'poupanca']

/** Nova aplicação em 4 campos: onde está, que tipo é, quanto rende e quanto tem lá. */
function NovaAplicacao({ fechar }: { fechar: () => void }) {
  const { api, familia } = useSessaoAtual()
  const { tentar, recarregar, toast } = useAcoes()
  const [titular, setTitular] = useRascunho<'eu' | 'casal'>('cadastro:aplicacao:titular', 'eu')
  // E3 (conserto 8): família de 1 adulto não tem "Do casal"
  const adultos = useAdultos()
  const sozinho = adultos === 1
  const [banco, setBanco] = useRascunho('cadastro:aplicacao:banco', '')
  const [tipo, setTipo] = useRascunho<TipoAplicacao>('cadastro:aplicacao:tipo', 'caixinha')
  const [rende, setRende] = useRascunho('cadastro:aplicacao:rende', '100')
  const [valor, setValor] = useRascunho('cadastro:aplicacao:valor', '')
  const [vence, setVence] = useRascunho('cadastro:aplicacao:vence', '')
  const [erro, setErro] = useState('')
  const [gravando, setGravando] = useState(false)
  const trava = useMemo(() => umaPorVez(async (f: () => Promise<void>) => f()), [])
  const comPrazo = tipo === 'cdb' || tipo === 'lci_lca'
  const salvar = () =>
    trava(async () => {
      if (!familia) return
      const p = Number(rende.replace(',', '.'))
      if (!banco.trim()) {
        setErro('Diga em que banco ou app o dinheiro está.')
        return
      }
      if (tipo !== 'poupanca' && !(p > 0 && p <= 300)) {
        setErro('Quanto rende: um número como 100 ou 110 (é o que aparece no app do banco como "% do CDI").')
        return
      }
      if (!valorDigitadoValido(valor) || textoParaValor(valor) <= 0) {
        setErro('Digite quanto tem lá hoje, por exemplo 5.000.')
        return
      }
      setErro('')
      setGravando(true)
      // não repete o tipo quando a pessoa já escreveu ("Caixinha da Ana" não vira "Caixinha Caixinha da Ana")
      const nome = banco.trim().toLowerCase().startsWith(ROTULO_TIPO[tipo].toLowerCase())
        ? banco.trim()
        : `${ROTULO_TIPO[tipo]} ${banco.trim()}`
      // C2 (revisão E0): "Do casal" vai explícito (do_casal); "no meu nome" vai sem titular e o banco usa quem está criando
      const ok = await tentar(() =>
        api.guardadoCriar(familia.id, {
          nome,
          banco: banco.trim(),
          tipo,
          pct_cdi: tipo === 'poupanca' ? 0 : p,
          valor_inicial: textoParaValor(valor),
          data: hojeRecife(),
          vence_em: comPrazo && vence ? vence : null,
          ...(titular === 'casal' && !sozinho ? { do_casal: true } : {}),
        }),
      )
      setGravando(false)
      if (ok) {
        ;[setTitular, setBanco, setTipo, setRende, setValor, setVence].forEach(s => s.limpar())
        fechar()
        toast(`${nome} guardado. O rendimento aparece aqui todo dia útil.`)
        await recarregar()
      }
    })
  return (
    <Sheet titulo="Nova aplicação" fechar={fechar}>
      {sozinho ? (
        <p className="sub">
          Fica no seu nome ({textoPrivado(familia?.membroNome)}). A garantia do fundo dos bancos (até R$ 250 mil) conta
          por pessoa.
        </p>
      ) : (
        <div className="campo">
          <span id="gDono">No nome de quem</span>
          <div className="pills" role="group" aria-labelledby="gDono">
            <button type="button" className="pill" aria-pressed={titular === 'eu'} onClick={() => setTitular('eu')}>
              No meu nome ({textoPrivado(familia?.membroNome)})
            </button>
            <button
              type="button"
              className="pill"
              aria-pressed={titular === 'casal'}
              onClick={() => setTitular('casal')}
            >
              Do casal
            </button>
          </div>
          <small>
            É de quem é o CPF da aplicação. A garantia do fundo dos bancos (até R$ 250 mil) conta por pessoa. No nome do
            outro, só ele cadastra.
          </small>
        </div>
      )}
      <label className="campo">
        <span>Onde o dinheiro está</span>
        <CampoPrivado
          className="inp"
          value={banco}
          maxLength={40}
          placeholder="Ex.: Inter, Itaú, Banco do Brasil"
          onChange={e => setBanco(e.target.value)}
        />
      </label>
      <div className="campo">
        <span id="gTipo">Que tipo é</span>
        <div className="pills" role="group" aria-labelledby="gTipo">
          {TIPOS.map(t => (
            <button key={t} type="button" className="pill" aria-pressed={tipo === t} onClick={() => setTipo(t)}>
              {ROTULO_TIPO[t]}
            </button>
          ))}
        </div>
        <small>
          {tipo === 'caixinha'
            ? 'Caixinha, cofrinho ou conta que rende: tira quando quiser.'
            : tipo === 'cdb'
              ? 'CDB: você empresta pro banco e ele paga um percentual da taxa dos bancos. Tem imposto de renda, que diminui com o tempo.'
              : tipo === 'lci_lca'
                ? 'LCI ou LCA: não paga imposto de renda.'
                : tipo === 'tesouro_selic'
                  ? 'Tesouro Selic: você empresta pro governo. Rende perto de 100% da taxa dos bancos.'
                  : 'Poupança: rende 0,5% ao mês (regra atual), sem imposto. O app mostra como estimativa.'}
        </small>
      </div>
      {tipo !== 'poupanca' && (
        <label className="campo">
          <span>Quanto rende, em % do CDI (a taxa que os bancos usam)</span>
          <CampoDecimal
            className="inp"
            inputMode="decimal"
            value={rende}
            onChange={e => setRende(e.target.value.replace(/[^\d,.]/g, ''))}
          />
          <small>Está no app do banco, do lado do nome: "100% do CDI", "110% do CDI". Não sabe? Deixe 100.</small>
        </label>
      )}
      <div className="campo">
        <span>Quanto tem lá hoje</span>
        <CampoValor valor={valor} mudar={setValor} rotulo="Quanto tem lá hoje" />
      </div>
      {comPrazo && (
        <label className="campo">
          <span>Vence em (se tiver data)</span>
          <input
            className="inp"
            type="date"
            value={vence}
            min={hojeRecife()}
            onChange={e => setVence(e.target.value)}
          />
          <small>15 dias antes, o Escritório pergunta se você quer renovar ou resgatar.</small>
        </label>
      )}
      {erro && (
        <p className="erro" role="alert">
          {textoPrivado(erro)}
        </p>
      )}
      <Botao variante="primario" className="full" type="button" disabled={gravando} onClick={salvar}>
        <Icone nome="salvo" />
        Guardar
      </Botao>
    </Sheet>
  )
}

/** Guardar mais ou tirar dinheiro de uma aplicação que já existe. O app só anota: o dinheiro se move no app do banco. */
function Movimentar({
  g,
  tipo,
  inicial,
  fechar,
}: {
  g: GuardadoHoje
  tipo: 'aporte' | 'resgate'
  inicial?: GuardadoAplicacao
  fechar: () => void
}) {
  const { api } = useSessaoAtual()
  const { tentar, recarregar, toast } = useAcoes()
  const [appId, setAppId] = useState(inicial?.id || g.aplicacoes[0]?.id || '')
  const [valor, setValor] = useState('')
  const [erro, setErro] = useState('')
  const [gravando, setGravando] = useState(false)
  const trava = useMemo(() => umaPorVez(async (f: () => Promise<void>) => f()), [])
  const toque = useMemo(() => criarChaveToque(), [])
  const app = g.aplicacoes.find(a => a.id === appId)
  const salvar = () =>
    trava(async () => {
      if (!app) return
      const v = textoParaValor(valor)
      if (!valorDigitadoValido(valor) || v <= 0) {
        setErro('Digite o valor, por exemplo 500.')
        return
      }
      if (tipo === 'resgate' && v > app.saldo + 0.005) {
        setErro(`Só tem ${reais(app.saldo)} em ${app.nome}.`)
        return
      }
      setErro('')
      setGravando(true)
      const data = hojeRecife()
      // 1 chave por toque: se a internet cair no meio e a pessoa tocar de novo, o banco não grava em dobro
      const chave = toque.para([app.id, tipo, v, data].join('|'))
      const ok = await tentar(() => api.guardadoMovimentar(app.id, tipo, v, data, chave))
      setGravando(false)
      if (ok) {
        toque.gravou()
        fechar()
        // R12: errou o valor? 10 s pra desfazer (banco: guardado_desfazer)
        toast(
          tipo === 'aporte' ? `${reais(v)} guardados em ${app.nome}.` : `${reais(v)} tirados de ${app.nome}.`,
          api.guardadoDesfazer
            ? async () => {
                await api.guardadoDesfazer!(app.id, chave)
                await recarregar()
              }
            : undefined,
        )
        await recarregar()
      }
    })
  return (
    <Sheet titulo={tipo === 'aporte' ? 'Guardar dinheiro' : 'Tirar dinheiro'} fechar={fechar}>
      <p className="sub">
        {tipo === 'aporte'
          ? 'Fez a transferência no app do banco? Anote aqui pra o rendimento contar certo.'
          : 'Tirou no app do banco? Anote aqui pra o saldo bater.'}
      </p>
      {g.aplicacoes.length > 1 && (
        <div className="campo">
          <span id="gOnde">{tipo === 'aporte' ? 'Onde guardou' : 'De onde tirou'}</span>
          <div className="pills" role="group" aria-labelledby="gOnde">
            {g.aplicacoes.map(a => (
              <button
                key={a.id}
                type="button"
                className="pill"
                aria-pressed={a.id === appId}
                onClick={() => setAppId(a.id)}
              >
                {textoPrivado(a.nome)}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="campo">
        <span>Quanto</span>
        <CampoValor valor={valor} mudar={setValor} rotulo="Quanto" />
        {app && (
          <small>
            Hoje tem {reais(app.saldo)} em {textoPrivado(app.nome)}.
          </small>
        )}
      </div>
      {erro && (
        <p className="erro" role="alert">
          {textoPrivado(erro)}
        </p>
      )}
      <Botao variante="primario" className="full" type="button" disabled={gravando || !app} onClick={salvar}>
        <Icone nome="salvo" />
        {tipo === 'aporte' ? 'Anotar o que guardei' : 'Anotar o que tirei'}
      </Botao>
    </Sheet>
  )
}

function Aplicacao({
  a,
  fechar,
  mover,
}: {
  a: GuardadoAplicacao
  fechar: () => void
  mover: (t: 'aporte' | 'resgate') => void
}) {
  const { api, familia } = useSessaoAtual()
  const { tentar, recarregar, toast } = useAcoes()
  const { oculto } = useOlhoApp()
  const minha = aplicacaoMinha(a, familia)
  const [certeza, setCerteza] = useState(false)
  const encerrar = async () => {
    if (!certeza) {
      setCerteza(true)
      return
    }
    const ok = await tentar(() => api.guardadoEncerrar(a.id))
    if (ok) {
      fechar()
      toast(`${a.nome} encerrada. O histórico continua guardado.`)
      await recarregar()
    }
  }
  return (
    <Sheet titulo={textoPrivado(a.nome)} fechar={fechar}>
      <ul className="exp">
        <li>
          <span>Tem guardado</span>
          <Din v={a.saldo} />
        </li>
        <li>
          <span>Rendeu hoje, já sem o imposto</span>
          <Din v={a.rendeu_hoje_liquido} />
        </li>
        <li>
          <span>Rendeu neste mês</span>
          <Din v={a.rendeu_mes_liquido} />
        </li>
      </ul>
      <FichaAplicacao a={a} oculto={oculto} />
      {/* E2: no nome do outro é só pra ler (o banco também tranca) */}
      {!minha ? (
        <p className="todo" data-do-outro={textoPrivado(a.titular_nome)}>
          <span>
            Está no nome de{' '}
            <b>
              <NomeDaPessoa pessoa={{ tipo: 'membro', id: a.titular || `titular:${a.id}`, nome: a.titular_nome }} />
            </b>
            . Guardar, tirar e encerrar aqui é só com {textoPrivado(a.titular_nome || 'quem é o titular')}.
          </span>
        </p>
      ) : (
        <>
          <div className="row-btns">
            <Botao variante="primario" type="button" onClick={() => mover('aporte')}>
              <Icone desenho={ArrowDownToLine} />
              Guardar mais
            </Botao>
            <Botao variante="secundario" type="button" onClick={() => mover('resgate')}>
              <Icone desenho={ArrowUpFromLine} />
              Tirar
            </Botao>
          </div>
          <button className={'btn ghost danger' + (certeza ? ' on' : '')} type="button" onClick={encerrar}>
            <Icone nome="fechar" />
            {certeza ? 'Toque de novo pra encerrar' : 'Encerrar esta aplicação'}
          </button>
          {certeza && (
            <p className="sub">
              Encerrar tira a aplicação da conta do Guardado. Use quando o dinheiro saiu todo de lá. Nada é apagado.
            </p>
          )}
        </>
      )}
    </Sheet>
  )
}

/** Cartão do Início: "Guardado R$ X · rendeu hoje R$ Y". Some se a pessoa não é do casal ou se o banco ainda não ligou. */
export { CartaoGuardado } from './CartaoGuardado'

/** G10: a linha do saldo subindo nos últimos 30 dias (SVG simples, sem biblioteca). */
function LinhaSaldo({ s }: { s: { data: string; saldo: number }[] }) {
  const { oculto } = useOlhoApp()
  if (oculto) return <p className="sub">Gráfico oculto.</p>
  const v = s.filter(x => x.saldo > 0)
  if (v.length < 2) return <p className="sub">Ainda sem 30 dias de histórico.</p>
  const min = Math.min(...v.map(x => x.saldo)),
    max = Math.max(...v.map(x => x.saldo))
  const W = 300,
    H = 110,
    folga = Math.max(1, (max - min) * 0.15)
  const y = (x: number) => H - 8 - ((x - (min - folga)) / (max - min + 2 * folga)) * (H - 16)
  const pts = v.map((x, i) => `${(i / (v.length - 1)) * W},${y(x.saldo).toFixed(1)}`).join(' ')
  const cresceu = v[v.length - 1].saldo - v[0].saldo
  return (
    <figure
      className="linha-saldo"
      aria-label={`Saldo foi de ${reais(v[0].saldo)} pra ${reais(v[v.length - 1].saldo)} em 30 dias`}
    >
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-hidden="true">
        <polyline points={`0,${H} ${pts} ${W},${H}`} className="area" />
        <polyline points={pts} className="linha" />
      </svg>
      <figcaption className="barras30-pe">
        <span>
          {dataCurta(v[0].data)}: {reais(v[0].saldo)}
        </span>
        <span>hoje: {reais(v[v.length - 1].saldo)}</span>
      </figcaption>
      <p className="sub" style={{ marginTop: 8 }}>
        {cresceu > 0 ? (
          <>
            Cresceu <b>{reais(cresceu)}</b> em 30 dias, somando o que rendeu e o que entrou.
          </>
        ) : cresceu < 0 ? (
          <>
            Caiu <b>{reais(-cresceu)}</b> em 30 dias, contando entradas e saídas.
          </>
        ) : (
          'Ficou parado nestes 30 dias.'
        )}
      </p>
    </figure>
  )
}

/** E7 (F10): as frases do aviso do FGC, uma por banco e pessoa, a partir do que o motor devolveu (sem conta aqui). */
export function frasesFGC(avisos: FuturoSaida['avisos_fgc']): string[] {
  return avisos.map(a => {
    const quem = a.titular ? `no nome de ${a.titular}` : 'do casal'
    return a.banco === TODOS_OS_BANCOS
      ? `Somando todos os bancos, ${quem} passa ${reais(a.fora / 100)} do teto de R$ 1 milhão que o fundo garante por pessoa a cada 4 anos.`
      : `No banco ${a.banco}, ${quem}: ${reais(a.fora / 100)} ficam fora da garantia (até R$ 250 mil por pessoa e banco).`
  })
}

/** Só avisa: não muda onde o dinheiro está (premissa 5 do TIME.md). */
function AvisoFGC({ avisos }: { avisos: FuturoSaida['avisos_fgc'] }) {
  const f = frasesFGC(avisos)
  return (
    <section className="todo warn aviso-fgc" aria-labelledby="gFgc" style={{ marginBottom: 12 }}>
      <Icone desenho={ShieldAlert} aria-hidden="true" />
      <div>
        <b id="gFgc">Parte do dinheiro está fora da garantia.</b> Repartir entre bancos protege tudo.
        <ul className="fgc-lista">
          {f.map((x, i) => (
            <li key={i}>{textoPrivado(x)}</li>
          ))}
        </ul>
        <details className="salario-porque">
          <summary>Por quê?</summary>
          <p className="sub">
            Se um banco quebrar, o fundo que protege quem guarda (FGC) devolve até R$ 250 mil por pessoa em cada banco.
            É só um aviso: o dinheiro continua onde está.
          </p>
        </details>
      </div>
    </section>
  )
}
