// Pulso de 2029, no Início (dono, 23/12/2026). A conta mora em lib/pulso2029 e as frases em lib/frasesDoPulso.
// Com o olho fechado o cartão inteiro fica coberto: "piorou" e o tamanho das barras também contam segredo.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useOlhoApp } from '../app/contexto'
import { enderecoDestino, type DestinoResumo } from '../app/destinos'
import { useConfig } from '../app/useConfig'
import { useFuturo } from '../app/useDados2'
import { hojeRecife, mesLongo, reais } from '../lib/formato'
import {
  contaDasPartes,
  explicar,
  NOMES,
  nomeDoCaminho,
  PERGUNTAS,
  posicao,
  recadoDoPulso,
  responder,
  type Pergunta,
} from '../lib/frasesDoPulso'
import type { FuturoEntrada } from '../lib/futuro'
import type { DadoQueFalta, LugarDoDado } from '../lib/mesInteiro'
import { textoPrivado } from '../lib/olho'
import {
  caminhos,
  comFotoDoMes,
  faltaParaFoto,
  lerFotos,
  lerPulso,
  mudouMesmo,
  tirarFoto,
  type Caminho,
  type Parte,
  type Pulso,
} from '../lib/pulso2029'
import { Botao } from './base'
import { useMesInteiro } from './useMesInteiro'

const SEM_FOTOS = {}

/**
 * Lê as fotos e guarda a deste mês, uma vez só. Só grava depois de ler o que já existe, nunca troca uma foto que já
 * está lá, e tenta uma vez por abertura: se falhar, tenta de novo na próxima vez que alguém abrir o Início.
 */
function useFotos(fechada: FuturoEntrada | null) {
  const [cru, salvar, , lido] = useConfig<unknown>('pulso_2029', SEM_FOTOS)
  const fotos = useMemo(() => lerFotos(cru), [cru])
  const tentou = useRef('')
  const mes = hojeRecife().slice(0, 7)
  useEffect(() => {
    // a entrada pode ter ficado aberta desde o mês passado: aí ela não serve de foto deste mês
    if (!lido || !fechada || fotos[mes] || tentou.current === mes || fechada.hoje.slice(0, 7) !== mes) return
    const foto = tirarFoto(fechada)
    if (!foto) return
    tentou.current = mes
    void salvar(comFotoDoMes(fotos, foto))
  })
  return { fotos, lido, foto: fotos[mes] ?? null }
}

function Forcas({ partes, antes }: { partes: Parte[]; antes: NonNullable<Pulso['antes']> }) {
  const maior = Math.max(...partes.map(p => Math.abs(p.efeito)))
  const cor = (p: Parte) => (p.efeito < 0 ? 'desce' : p.causa === 'guardado' ? 'vez' : 'sobe')
  return (
    <section aria-labelledby="pulsoForcas">
      <h3 id="pulsoForcas">O que empurrou 2029 desde {mesLongo(antes.dia)}?</h3>
      <div className="pulso-lados" aria-hidden="true">
        <span>para baixo</span>
        <span>para cima</span>
      </div>
      <ul className="pulso-forcas">
        {partes.map(p => (
          <li key={p.causa}>
            <b>{NOMES[p.causa]}</b>
            <b className={`pulso-${cor(p)}`}>
              {p.efeito < 0 ? '−' : '+'} {reais(Math.abs(p.efeito))}
            </b>
            <span className="sub">{explicar(p, antes)}</span>
            <div className="pulso-trilho" aria-hidden="true">
              <i
                className={`pulso-${cor(p)}`}
                style={{ width: `${Math.max(1.5, (Math.abs(p.efeito) / maior) * 50)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="pulso-conta">{contaDasPartes(partes, antes.mudou)}</p>
      <p className="sub">Barra para a direita ajuda 2029, para a esquerda tira. Tudo por mês, em 2029.</p>
    </section>
  )
}

const ABRIR: Record<string, { texto: string; destino: DestinoResumo }> = {
  gastar_menos: { texto: 'Ver o Orçamento', destino: { rota: 'orcamento', secao: 'orcamento' } },
  desistir: { texto: 'Ver os Desejos', destino: { rota: 'desejos', secao: 'desejo' } },
  alugar: { texto: 'Ver os Imóveis', destino: { rota: 'guardado', secao: 'imoveis' } },
  vender: { texto: 'Ver os Imóveis', destino: { rota: 'guardado', secao: 'imoveis' } },
}

function Decisao({ lista, falta }: { lista: Caminho[]; falta: number }) {
  const melhor = lista[0]
  const abrir = ABRIR[melhor.tipo]
  return (
    <section className="pulso-caixa" aria-labelledby="pulsoDecisao">
      <h3 id="pulsoDecisao">A decisão que mais ajuda agora</h3>
      <p className="pulso-forte">{textoPrivado(nomeDoCaminho(melhor))}.</p>
      <p>
        Devolve <b className="pulso-sobe">{reais(melhor.ajuda)} por mês</b> a 2029. Com ela,{' '}
        {posicao(falta - melhor.ajuda)}.
      </p>
      <a className="btn primary" href={enderecoDestino(abrir.destino)}>
        {abrir.texto}
      </a>
      {lista.length > 1 && (
        <details>
          <summary>Ver o que eu comparei</summary>
          {lista.map(c => (
            <p key={c.id} className="pulso-linha">
              <span>{textoPrivado(nomeDoCaminho(c))}</span>
              <b>+ {reais(c.ajuda)}</b>
            </p>
          ))}
        </details>
      )}
    </section>
  )
}

function PergunteAoPulso({ entrada, pulso }: { entrada: FuturoEntrada; pulso: Pulso }) {
  const [aberta, setAberta] = useState<Pergunta | null>(null)
  const resposta = useMemo(() => (aberta ? responder(aberta, entrada, pulso) : []), [aberta, entrada, pulso])
  return (
    <section aria-labelledby="pulsoPerguntas">
      <h3 id="pulsoPerguntas">Pergunte ao Pulso</h3>
      <div className="pulso-botoes">
        {(Object.keys(PERGUNTAS) as Pergunta[]).map(k => (
          <Botao key={k} aria-pressed={aberta === k} onClick={() => setAberta(aberta === k ? null : k)}>
            {PERGUNTAS[k]}
          </Botao>
        ))}
      </div>
      <div role="status">
        {resposta.map((f, i) => (
          <p key={f} className={i ? undefined : 'pulso-forte'}>
            {f}
          </p>
        ))}
        {aberta && <p className="sub">Estimativa, pela mesma conta do Plano 2029. Nada é mudado no plano.</p>}
      </div>
    </section>
  )
}

const ONDE: Record<LugarDoDado, { texto: string; destino: DestinoResumo }> = {
  saldo: { texto: 'Informar no Planejamento', destino: { rota: 'planejamento', secao: 'saldo' } },
  plano2029: { texto: 'Informar no Planejamento', destino: { rota: 'planejamento', secao: 'plano2029' } },
  rendas: { texto: 'Informar no Escritório, com o Contador', destino: { rota: 'escritorio', secao: 'tarefa' } },
  gastos: { texto: 'Informar em Gastos', destino: { rota: 'lancamentos', secao: 'mes' } },
  cartoes: { texto: 'Informar em Cartões', destino: { rota: 'cartoes', secao: 'fatura' } },
  imoveis: { texto: 'Informar no Guardado, em Imóveis', destino: { rota: 'guardado', secao: 'imoveis' } },
}
function Informar({ lugar }: { lugar: LugarDoDado }) {
  return (
    <a className="pulso-informar" href={enderecoDestino(ONDE[lugar].destino)}>
      {ONDE[lugar].texto}
    </a>
  )
}

function Aberto(p: { entrada: FuturoEntrada; pulso: Pulso; falta: DadoQueFalta | null; rodape: string }) {
  const { entrada, pulso, falta, rodape } = p
  const recado = recadoDoPulso(pulso, falta?.texto)
  const lista = useMemo(() => caminhos(entrada), [entrada])
  // diferença de R$ 1 é arredondamento: sozinha, não vira uma lista de culpados
  const partes = pulso.antes?.partes.some(x => mudouMesmo(x.efeito)) ? pulso.antes.partes : []
  return (
    <>
      <div className={`pulso-recado ${recado.tom}`} role="status">
        <b>{recado.titulo}</b>
        <span>{recado.texto}</span>
        {falta && <Informar lugar={falta.lugar} />}
      </div>
      <div className="pulso-partes">
        {pulso.antes && partes.length > 0 && <Forcas partes={partes} antes={pulso.antes} />}
        {(lista.length > 0 || pulso.antes) && (
          <div>
            {lista.length > 0 && <Decisao lista={lista} falta={pulso.falta} />}
            {pulso.antes && <PergunteAoPulso entrada={entrada} pulso={pulso} />}
          </div>
        )}
      </div>
      {rodape && <p className="sub">{rodape}</p>}
    </>
  )
}

export function Pulso2029() {
  const { oculto } = useOlhoApp()
  const { ent, estado, atualizar } = useFuturo()
  const entrada = ent?.entrada ?? null
  const provisorio = ent ? faltaParaFoto(ent.confirmar) : null
  const { fechado, erro, repetir } = useMesInteiro(entrada)
  const falta: DadoQueFalta | null = provisorio
    ? { texto: provisorio, lugar: provisorio === 'o saldo da conta' ? 'saldo' : 'plano2029' }
    : (fechado?.falta ?? null)
  const fechada = provisorio ? null : (fechado?.entrada ?? null)
  const { fotos, lido, foto } = useFotos(fechada)
  const pronto = lido && (!!fechado || erro || !!provisorio)
  const pulso = useMemo(
    () => (entrada && pronto ? lerPulso(entrada, fotos, fechada) : null),
    [entrada, pronto, fotos, fechada],
  )
  return (
    <section className="card pulso" aria-labelledby="pulsoTitulo">
      <div className="card-h">
        <h2 id="pulsoTitulo">Pulso de 2029</h2>
      </div>
      {oculto ? (
        <div className="pulso-recado neutro">
          <b>Valores escondidos.</b>
          <span>Abra o olho para ver o Pulso.</span>
        </div>
      ) : pulso && entrada ? (
        erro && !fechado && !provisorio ? (
          <p role="alert">
            Agora {posicao(pulso.falta)}. Não consegui ler o mês para comparar.{' '}
            <Botao onClick={repetir}>Ler o mês de novo</Botao>
          </p>
        ) : (
          <Aberto
            entrada={entrada}
            pulso={pulso}
            falta={falta}
            rodape={
              foto
                ? `Foto de ${mesLongo(foto.dia)} guardada no dia ${Number(foto.dia.slice(8))}. Ela não muda mais.`
                : ''
            }
          />
        )
      ) : estado === 'erro' ? (
        <p role="alert">
          Não consegui ler o Plano 2029 agora. <Botao onClick={atualizar}>Ler o plano de novo</Botao>
        </p>
      ) : ent && (!entrada || pronto) ? (
        <div className="pulso-recado neutro">
          <b>Falta informar os números do Plano 2029.</b>
          <Informar lugar="plano2029" />
        </div>
      ) : (
        <p className="sub">Buscando o Pulso.</p>
      )}
    </section>
  )
}
