import { textoPrivado } from '../../lib/olho'
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Hand, Maximize2 } from 'lucide-react'
import { useOlhoApp, useSessaoAtual } from '../../app/contexto'
import { useDestino } from '../../app/destinos'
import { useInvalidacao } from '../../app/useInvalidacao'
import { useEscritorio } from '../../app/useDados2'
import type { EscritorioHoje, EstadoFuncionario } from '../../api/tipos'
import { useModoFuncionario } from './AgenteDaAba'
import { Sheet } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { PerguntaCard } from '../../componentes/Pergunta'
import { totalPendencias } from '../../lib/resumo/pendencias'
import { Carregando } from '../../componentes/Carregando'
import { fraseDoDia } from '../../lib/guardado'
// @ts-expect-error: extensão explícita distingue Cena3D.tsx de cena3d.ts no Windows (Vite resolve .tsx).
import { Cena3D, IcoEstado, ROTULO_ESTADO } from './Cena3D.tsx'
import { dadosIsometricos, type DadosIsometricos } from './dadosIsometricos'
import { SALAS_NOME } from '../../lib/escritorio/cenaBase'
import { SALAS_ISOMETRICAS } from '../../lib/escritorio/plantaIsometrica'
import { useEquipeCompleta } from '../../app/useEquipe'
import { ProximosDias } from './ProximosDias'
import './escritorioIsometrico.css'

const FichaFuncionario = lazy(() => import('./Ficha').then(m => ({ default: m.FichaFuncionario })))

const ESTADO = {
  vai_comecar: 'Parado',
  trabalhando: 'Trabalhando',
  entregue: 'Entregue',
  precisa_de_voce: 'Precisa de você',
} satisfies Record<EstadoFuncionario, string>
const ICONES_SALA = {
  caixa: 'orcamento',
  casa: 'casa',
  cartoes: 'cartoes',
  patrimonio: 'guardado',
  recepcao: 'recepcao',
  gestao: 'painel',
  apoio: 'ajustes',
} as const
type Selecionar = (id: string, pergunta?: string) => void
type Superficie = 'inicio' | 'escritorio' | 'folha'

const retrato = (id: string) => `${import.meta.env.BASE_URL}retratos-escritorio/${id}.webp`

function EquipeIsometrica({ dados, selecionar }: { dados: DadosIsometricos; selecionar: Selecionar }) {
  return (
    <section className="iso-equipe card">
      <h3>A equipe, sala por sala</h3>
      <div className="iso-equipe-grade">
        {SALAS_ISOMETRICAS.map(sala => {
          const postos = dados.postos.filter(p => p.membro.sala === sala)
          return (
            !!postos.length && (
              <div key={sala}>
                <h4>
                  <Icone nome={ICONES_SALA[sala]} />
                  {SALAS_NOME[sala]}
                </h4>
                <ul>
                  {postos.map(({ membro, funcionario }) => (
                    <li key={membro.id}>
                      <button type="button" data-func={membro.id} onClick={() => selecionar(membro.id)}>
                        <img src={retrato(membro.id)} width={36} height={36} alt="" loading="lazy" />
                        <span>
                          <b>{membro.nome}</b>
                          <small>{funcionario.semDado ? 'Ainda sem dado' : ESTADO[funcionario.estado]}</small>
                          {/* a frase do que ele está fazendo, com o número, como no escritório original */}
                          {!funcionario.semDado && funcionario.frase && funcionario.frase !== membro.papel && (
                            <small className="iso-frase">{textoPrivado(funcionario.frase)}</small>
                          )}
                        </span>
                        <Icone desenho={ArrowUpRight} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          )
        })}
      </div>
    </section>
  )
}

function PainelIsometrico({
  dados,
  superficie,
  comCena,
  selecionar,
  selecionado,
  ampliar,
}: {
  dados: DadosIsometricos
  superficie: Superficie
  comCena: boolean
  selecionar: Selecionar
  selecionado?: string
  ampliar?: () => void
}) {
  const { oculto } = useOlhoApp()
  const titulo = useId(),
    descricao = useId()
  const palco = useRef<HTMLDivElement>(null)
  const [visivel, marcarVisivel] = useState(
    () => superficie !== 'inicio' || typeof IntersectionObserver === 'undefined',
  )
  useEffect(() => {
    if (visivel || !comCena || !palco.current) return
    const observador = new IntersectionObserver(entradas => {
      if (entradas.some(entrada => entrada.isIntersecting)) marcarVisivel(true)
    })
    observador.observe(palco.current)
    return () => observador.disconnect()
  }, [comCena, visivel])

  // No Início a equipe aparece só na cena; na aba Escritório e na folha ampliada, a lista sala por sala vem logo abaixo.
  const listar = superficie !== 'inicio'
  const original = superficie === 'escritorio'
  const primeiro = dados.fila[0]
  const valores = useMemo(
    () =>
      Object.fromEntries(
        [...dados.fila]
          .reverse()
          .filter(t => t.valor && t.valor !== 'Ainda sem dado')
          .map(t => [t.membro.id, t.valor as string]),
      ),
    [dados.fila],
  )
  const funcionarios = useMemo(() => dados.postos.map(p => p.funcionario), [dados.postos])
  return (
    <section className={`iso-escritorio iso-${superficie}`} aria-labelledby={titulo}>
      <header className="iso-titulo">
        <h2 id={titulo}>Escritório da família</h2>
        {ampliar && (
          <button type="button" className="iso-ampliar" onClick={ampliar}>
            <Icone desenho={Maximize2} />
            Abrir escritório
          </button>
        )}
      </header>
      <p className="sr" id={descricao}>
        Escritório isométrico com mesas de trabalho em sete salas interligadas. Há {dados.postos.length} fichas
        disponíveis neste perfil.
      </p>
      {original && dados.temLeitura && (
        <p className="iso-manchete" role="status">
          <strong>
            {oculto ? 'Precisa de você hoje' : fraseDoDia(dados.total) + (dados.total > 0 ? ' hoje' : '')}
          </strong>
          {primeiro && (
            <span>
              Primeiro: {primeiro.membro.nome}
              {primeiro.valor && primeiro.valor !== 'Ainda sem dado' ? `, ${primeiro.valor}` : ''}.
            </span>
          )}
        </p>
      )}
      <div className={'iso-grade' + (original ? ' iso-grade-ampla' : '')}>
        {comCena && (
          <div className="iso-vista" ref={palco}>
            {/* A cena é uma só no app inteiro. No Início ela só é montada quando entra na área visível da tela. */}
            {visivel ? (
              <>
                <Cena3D
                  funcionarios={funcionarios}
                  selecionado={selecionado ?? null}
                  aoTocar={id => selecionar(id)}
                  valores={valores}
                  ampliavel={superficie !== 'inicio'}
                />
                <ul className="iso-legenda" aria-label="O que cada sinal quer dizer">
                  {(['vai_comecar', 'trabalhando', 'entregue', 'precisa_de_voce'] as EstadoFuncionario[]).map(e => (
                    <li key={e} data-estado={e}>
                      <IcoEstado e={e} />
                      {ROTULO_ESTADO[e]}
                      {e === 'precisa_de_voce' ? ' (vem pra frente da sala e acena)' : ''}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="iso-aviso">Escritório da família</p>
            )}
          </div>
        )}
        <aside className="iso-fila" aria-label="Precisa de você">
          <h3>
            <Icone desenho={Hand} />
            Precisa de você{!oculto && dados.total > 0 && <span className="iso-total">{dados.total}</span>}
          </h3>
          {dados.fila.length ? (
            <ul>
              {dados.fila.map(t => (
                <li key={t.pergunta.id}>
                  <button type="button" onClick={() => selecionar(t.membro.id, t.pergunta.id)}>
                    <img src={retrato(t.membro.id)} width={36} height={36} alt="" loading="lazy" />
                    <span>
                      <b>{t.membro.nome}</b>
                      <small>{t.texto}</small>
                      {t.valor && <strong className="iso-valor">{t.valor}</strong>}
                    </span>
                    <Icone desenho={ArrowUpRight} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>
              {dados.total > 0
                ? 'Nenhuma tarefa disponível aqui.'
                : dados.temLeitura
                  ? 'Nenhuma tarefa pendente.'
                  : 'Ainda sem dado.'}
            </p>
          )}
          {/* 19/12: o que vem nos próximos 7 dias (faturas, serviços, lembretes, gás), só no Escritório → Hoje e só o casal */}
          {original && <ProximosDias />}
        </aside>
      </div>
      {listar && <EquipeIsometrica dados={dados} selecionar={selecionar} />}
    </section>
  )
}

export function EscritorioIsometrico({ superficie }: { superficie: 'inicio' | 'escritorio' }) {
  const { familia, sessao } = useSessaoAtual()
  const modo = useModoFuncionario()
  if (!familia || (superficie === 'inicio' && modo === 'desligado')) return null
  return (
    <EscritorioAutorizado
      key={[familia.id, familia.membroId, familia.papel, sessao?.userId].join(':')}
      superficie={superficie}
      comCena={modo === 'completo'}
    />
  )
}

function EscritorioAutorizado({ superficie, comCena }: { superficie: 'inicio' | 'escritorio'; comCena: boolean }) {
  const { api, familia, sessao } = useSessaoAtual()
  const { oculto } = useOlhoApp()
  const destino = useDestino()
  const invalidacao = useInvalidacao(api, familia!.id)
  const { e, perguntas, estado, atualizar, responder } = useEscritorio()
  const papel = familia!.papel
  const funcs = useEquipeCompleta(e?.funcionarios, papel === 'casal' && !!e, invalidacao)
  const dado = useMemo(
    () => (e ? { ...e, funcionarios: funcs, precisa_de_voce: perguntas ?? e.precisa_de_voce } : null),
    [e, funcs, perguntas],
  )
  const dados = useMemo(
    () => ({
      ...dadosIsometricos(dado, { papel, dono: sessao?.dono, oculto }),
      ...(papel === 'casal' && e ? { total: totalPendencias(e) } : {}),
    }),
    [dado, e, papel, sessao?.dono, oculto],
  )
  const [amplo, ampliar] = useState(false)
  const [selecionado, selecionar] = useState<{ id: string; pergunta?: string } | null>(() => {
    if (superficie !== 'escritorio' || typeof location === 'undefined') return null
    const id = new URLSearchParams(location.hash.split('?')[1]).get('f')
    return id ? { id } : null
  })
  const donoDoDestino =
    superficie === 'escritorio' && destino.secao === 'tarefa'
      ? dados.fila.find(x => x.pergunta.id === destino.entidade)?.membro.id
      : undefined
  useEffect(() => {
    if (donoDoDestino) selecionar({ id: donoDoDestino, pergunta: destino.entidade })
  }, [donoDoDestino, destino.entidade])
  const aberto = dados.postos.find(p => p.membro.id === selecionado?.id)
  const tarefa =
    dados.fila.find(p => p.pergunta.id === selecionado?.pergunta) ||
    dados.fila.find(p => p.membro.id === aberto?.membro.id)
  const fechar = () => selecionar(null)
  const tocar: Selecionar = (id, pergunta) => selecionar({ id, pergunta })
  const eFicha: EscritorioHoje = {
    trabalhando: [],
    entregue: [],
    ...(papel === 'casal' ? dado : null),
    funcionarios: dados.postos.map(p => p.funcionario),
    precisa_de_voce: dados.perguntas,
  }

  return (
    <>
      {superficie === 'escritorio' && estado === 'erro' && (
        <p role="alert">
          Não foi possível conferir a equipe.{' '}
          <button type="button" className="lnk" onClick={atualizar}>
            Tentar de novo
          </button>
        </p>
      )}
      {superficie === 'escritorio' && estado === 'ok' && funcs.falhou && (
        <p role="alert">
          Não foi possível conferir toda a equipe.{' '}
          <button type="button" className="lnk" onClick={funcs.repetir}>
            Tentar de novo
          </button>
        </p>
      )}
      {!amplo ? (
        <PainelIsometrico
          {...{ dados, superficie, comCena }}
          selecionar={tocar}
          selecionado={selecionado?.id}
          ampliar={superficie === 'inicio' ? () => ampliar(true) : undefined}
        />
      ) : (
        <div className={comCena ? 'iso-reserva' : undefined} aria-hidden="true" />
      )}
      {amplo && !aberto && (
        <Sheet titulo="Escritório da família" fechar={() => ampliar(false)}>
          <div className="iso-expandido">
            <PainelIsometrico dados={dados} superficie="folha" comCena={comCena} selecionar={tocar} />
          </div>
        </Sheet>
      )}
      {aberto &&
        (papel === 'casal' && (aberto.membro.id !== 'analista' || sessao?.dono) ? (
          <Suspense fallback={<Carregando />}>
            <FichaFuncionario
              key={aberto.membro.id}
              f={aberto.funcionario}
              e={eFicha}
              responder={responder}
              fechar={fechar}
              perguntaInicial={selecionado?.pergunta}
              omitirNumeros={aberto.funcionario.semDado}
            />
          </Suspense>
        ) : (
          <Sheet titulo={aberto.membro.nome} fechar={fechar} lado>
            {tarefa ? (
              <PerguntaCard
                key={tarefa.pergunta.id}
                p={tarefa.pergunta}
                quem={aberto.membro.nome}
                responder={responder}
                semQuem
              />
            ) : (
              <p>
                {aberto.funcionario.semDado ? 'Ainda sem dado. ' : ''}
                {aberto.membro.papel}
              </p>
            )}
          </Sheet>
        ))}
    </>
  )
}
