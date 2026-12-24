// Plano do mês que vem, no Início (dono, 23/12/2026). Virou o mês, o plano combinado continua à vista até o mês acabar.
// As tarefas e o prazo moram em lib/planoDoMes.
// Aprovar só guarda o combinado do casal: nada é pago e nenhum vencimento muda.
import { useState } from 'react'
import { useAcoes, useDadosDoDia, useOlhoApp, useSessaoAtual } from '../app/contexto'
import { enderecoDestino, type DestinoResumo } from '../app/destinos'
import { useCadernoAluguel } from '../app/useCadernos'
import { useConfig } from '../app/useConfig'
import { useLeituraRemota } from '../app/useLeituraRemota'
import { POR_ID } from '../lib/escritorio/equipe'
import { diaSemana, hojeRecife, mesLongo, plural, reais } from '../lib/formato'
import { textoPrivado } from '../lib/olho'
import { mesMais } from '../lib/plano'
import {
  aplicarMudancas,
  aprovar,
  comPlano,
  DIA_DE_APROVAR,
  diasDoMesAno,
  lerPlano,
  montarPlano,
  mudarDia,
  prazo,
  temPlano,
  tirarOuVoltar,
  type Falta,
  type Lugar,
  type PlanoGuardado,
  type Planos,
  type TarefaNoPlano,
} from '../lib/planoDoMes'
import { Botao } from './base'

const NADA: unknown = null
const SEM_PLANOS: Planos = {}
const ONDE: Record<Lugar, { texto: string; destino: DestinoResumo }> = {
  contador: { texto: 'Informar no Escritório, com o Contador', destino: { rota: 'escritorio', secao: 'tarefa' } },
  imoveis: { texto: 'Informar no Guardado, em Imóveis', destino: { rota: 'guardado', secao: 'imoveis' } },
  recebimentos: {
    texto: 'Informar no Planejamento, em Recebimentos',
    destino: { rota: 'planejamento', secao: 'recebimentos' },
  },
  cartoes: { texto: 'Informar em Cartões', destino: { rota: 'cartoes', secao: 'fatura' } },
}

/** Junta o que a família já cadastrou. Uma leitura que falha não vira "nada a fazer": o cartão avisa. */
function usePlanos(atual: string) {
  const { api, familia } = useSessaoAtual()
  const { versao } = useDadosDoDia()
  const fid = familia!.id
  const r = useLeituraRemota(
    `plano-do-mes:${atual}`,
    async () => {
      const [faturas, faturasBanco, recebimentos, imoveis] = await Promise.all([
        api.faturas(fid, 3),
        api.faturasBanco(fid),
        api.recebimentos ? api.recebimentos(fid) : [],
        api.imoveis ? api.imoveis(fid) : [],
      ])
      return { faturas, faturasBanco, recebimentos, imoveis }
    },
    [api, versao],
  )
  const aluguel = useCadernoAluguel()
  const [contasFixas, , falha1, lido1] = useConfig('contas_fixas', NADA)
  const [contasAno, , falha2, lido2] = useConfig('contas_ano', NADA)
  const [rendas, , falha3, lido3] = useConfig('rendas', NADA)
  const [folha, , falha4, lido4] = useConfig('casa_folha', NADA)
  const [guardado, salvar, falha5, lido5] = useConfig<Planos>('plano_mes', SEM_PLANOS)
  const semCaderno = !api.aluguelCaderno
  const pronto = !!r.dado && lido1 && lido2 && lido3 && lido4 && lido5 && (semCaderno || aluguel.lido)
  const dados = pronto && r.dado && { ...r.dado, caderno: aluguel.caderno, contasFixas, contasAno, rendas, folha }
  return {
    erro: !!(r.erro || falha1 || falha2 || falha3 || falha4 || falha5 || (!semCaderno && aluguel.falha)),
    repetir: r.repetir,
    temPlano: (mes: string) => lido5 && temPlano(guardado, mes),
    doMes: (mes: string) => ({
      plano: lerPlano(guardado, mes),
      salvar: (p: PlanoGuardado) => salvar(comPlano(guardado, mes, p)),
      conta: dados ? montarPlano(dados, mes) : null,
    }),
  }
}

function LinhaDaTarefa(p: {
  t: TarefaNoPlano
  mes: string
  mudando: boolean
  parado: boolean
  mudar: (dia: number) => void
  tirar: () => void
}) {
  const { t } = p
  const nome = textoPrivado(t.nome)
  const oQue = `${t.acao}${nome ? ` ${nome}` : ''}`
  return (
    <li className={t.fora ? 'fora' : undefined}>
      <div className="plano-data">
        <b>{t.dia}</b>
        {diaSemana(`${p.mes}-${String(t.dia).padStart(2, '0')}`).slice(0, 3)}
      </div>
      <div className="plano-texto">
        <b>
          {oQue}
          {t.valor !== null && `: ${reais(t.valor)}`}
        </b>
        <p className="sub">
          {t.fora ? 'Fora do plano.' : `Quem cuida: ${POR_ID[t.quem].nome}.`}
          {t.aberta && ' A fatura ainda está aberta: o valor vai mudar.'}
          {t.nova && ' Apareceu depois que vocês aprovaram.'}
        </p>
        {t.passaDoLimite && <p className="pulso-desce">Passa do vencimento, dia {t.limite}.</p>}
      </div>
      {p.mudando && (
        <div className="plano-mexer">
          <label>
            Dia{' '}
            <select
              className="inp"
              value={t.dia}
              disabled={p.parado}
              aria-label={`Dia para: ${oQue}`}
              onChange={e => p.mudar(Number(e.target.value))}
            >
              {Array.from({ length: diasDoMesAno(p.mes) }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <Botao disabled={p.parado} onClick={p.tirar} aria-label={`${t.fora ? 'Pôr de volta' : 'Tirar'}: ${oQue}`}>
            {t.fora ? 'Pôr de volta' : 'Tirar'}
          </Botao>
        </div>
      )}
    </li>
  )
}

function FaltaInformar({ faltas }: { faltas: Falta[] }) {
  if (!faltas.length) return null
  return (
    <div className="plano-falta">
      <h3>Falta informar</h3>
      <ul>
        {faltas.map(f => (
          <li key={f.id}>
            <span>
              {f.texto[0].toUpperCase() + f.texto.slice(1)}
              {f.nome && ` ${textoPrivado(f.nome)}`}.
            </span>
            <a href={enderecoDestino(ONDE[f.lugar].destino)}>{ONDE[f.lugar].texto}</a>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Situacao({ lista, plano, mes }: { lista: TarefaNoPlano[]; plano: PlanoGuardado; mes: string }) {
  const nome = mesLongo(mes)
  const ativas = lista.filter(t => !t.fora)
  const novas = ativas.filter(t => t.nova).length
  const coisas = plural(ativas.length, 'coisa', 'coisas')
  const hoje = hojeRecife()
  const proxima = ativas.find(t => `${mes}-${String(t.dia).padStart(2, '0')}` >= hoje)
  if (plano.aprovado && !novas)
    return (
      <div className="pulso-recado bom" role="status">
        <b>
          Plano aprovado: {coisas} em {nome}.
        </b>
        <span>
          {proxima
            ? `A ${mes > hoje.slice(0, 7) ? 'primeira' : 'próxima'} é no dia ${proxima.dia}, com: ${POR_ID[proxima.quem].nome}.`
            : ativas.length
              ? 'Os dias marcados já passaram.'
              : 'Nenhuma tarefa ficou no mês.'}
        </span>
      </div>
    )
  const limite = prazo(mes)
  return (
    <div className="pulso-recado alerta" role="status">
      <b>
        {plano.aprovado
          ? `${plural(novas, 'coisa nova', 'coisas novas')} depois que vocês aprovaram.`
          : `${coisas} para fazer em ${nome}. Falta aprovar.`}
      </b>
      <span>
        {hojeRecife() > limite
          ? `O combinado era aprovar até ${DIA_DE_APROVAR} de ${mesLongo(limite)}. Ainda dá para aprovar.`
          : `Aprovem até ${DIA_DE_APROVAR} de ${mesLongo(limite)}.`}
      </span>
    </div>
  )
}

export function PlanoDoMes() {
  useOlhoApp() // redesenha quando o olho abre ou fecha
  const atual = hojeRecife().slice(0, 7)
  const planos = usePlanos(atual)
  return (
    <>
      {planos.temPlano(atual) && <CartaoDoPlano key={atual} mes={atual} planos={planos} />}
      <CartaoDoPlano key={mesMais(atual, 1)} mes={mesMais(atual, 1)} planos={planos} />
    </>
  )
}

function CartaoDoPlano({ mes, planos }: { mes: string; planos: ReturnType<typeof usePlanos> }) {
  const { toast } = useAcoes()
  const { erro, repetir } = planos
  const { conta, plano, salvar } = planos.doMes(mes)
  const [mudando, setMudando] = useState(false)
  const [parado, setParado] = useState(false)
  const guardar = async (p: PlanoGuardado, aviso?: string) => {
    setParado(true)
    const ok = await salvar(p)
    setParado(false)
    if (ok && aviso) toast(aviso)
    return ok
  }
  const lista = conta ? aplicarMudancas(conta.tarefas, plano, mes) : []
  const falta = !plano.aprovado || lista.some(t => t.nova)
  return (
    <section className="card pulso" aria-labelledby={`planoTitulo-${mes}`}>
      <div className="card-h">
        <h2 id={`planoTitulo-${mes}`}>Plano de {mesLongo(mes)}</h2>
      </div>
      {erro ? (
        <p role="alert">
          Não consegui montar o plano agora. <Botao onClick={repetir}>Montar de novo</Botao>
        </p>
      ) : !conta ? (
        <p className="sub">Montando o plano.</p>
      ) : (
        <>
          {lista.length > 0 ? (
            <>
              <Situacao lista={lista} plano={plano} mes={mes} />
              <ol className="plano-tarefas">
                {lista.map(t => (
                  <LinhaDaTarefa
                    key={t.id}
                    {...{ t, mes, mudando, parado }}
                    mudar={dia => void guardar(mudarDia(plano, t.id, dia))}
                    tirar={() => void guardar(tirarOuVoltar(plano, t.id))}
                  />
                ))}
              </ol>
              <div className="plano-botoes">
                {falta && (
                  <Botao
                    variante="primario"
                    disabled={parado}
                    onClick={async () => {
                      if (await guardar(aprovar(plano, lista, hojeRecife()), 'Plano aprovado. Nada foi pago.'))
                        setMudando(false)
                    }}
                  >
                    Aprovar o plano
                  </Botao>
                )}
                <Botao aria-pressed={mudando} onClick={() => setMudando(!mudando)}>
                  {mudando ? 'Pronto' : 'Mudar'}
                </Botao>
              </div>
            </>
          ) : (
            <div className="pulso-recado neutro">
              <b>Ainda não há nada com data para {mesLongo(mes)}.</b>
            </div>
          )}
          <FaltaInformar faltas={conta.faltas} />
          <p className="sub">Aprovar não paga nada e não muda vencimento. Quem paga e decide são vocês.</p>
        </>
      )}
    </section>
  )
}
