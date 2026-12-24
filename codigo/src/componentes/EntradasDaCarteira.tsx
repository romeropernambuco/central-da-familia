// "O que entrou": cada dinheiro com a sugestão e os botões Confirmar, Mudar e Agora não. Confirmar só anota.
// Só aparece para o casal, com o olho aberto (quem decide é SugestaoCarteira).
import { useState } from 'react'
import { dataCurta, mesLongo, reais } from '../lib/formato'
import { avisoDaMudanca, mudancaDa } from '../lib/frasesDaCarteira'
import {
  mexer,
  passoDe,
  type Bolsa,
  type Combinado,
  type Destinos,
  type Linha,
  type Modo,
  type SalarioDoMes,
} from '../lib/sugestaoCarteira'
import { Botao } from './base'
import type { DadosDaCarteira } from './useSugestaoCarteira'

interface Rascunho {
  id: string
  destinos: Destinos
  modo: Modo
}
/** Conta menor não é gasto a mais nem a menos, mas é mudança: também dá para voltar. */
const diferente = (d: Destinos, sug: Destinos) =>
  d.contas !== sug.contas || Object.entries(d.salarios).some(([id, v]) => v !== (sug.salarios[id] ?? 0))
type Mexer = (quem: string, sentido: 1 | -1) => Destinos | null

export function EntradasDaCarteira({ d }: { d: DadosDaCarteira }) {
  const [rascunho, setRascunho] = useState<Rascunho | null>(null)
  return (
    <section className="card carteira-parte" aria-labelledby="carteiraEntrou">
      <div>
        <h2 id="carteiraEntrou">O que entrou em {mesLongo(d.hoje)}</h2>
        <p className="sub">
          A ordem é sempre esta: contas, salário de cada um e, por último, guardar. Confirmar só anota. Quem move o
          dinheiro são vocês, no banco. Salário aqui é o que ainda resta do limite de cada um neste mês.
        </p>
      </div>
      {!d.linhas.length && <p>Nenhum dinheiro novo anotado neste mês.</p>}
      {d.naoSalvou && <p role="alert">Não foi possível salvar. Tente de novo.</p>}
      <ul className="carteira-lista">
        {d.linhas.map(l => (
          <Entrada
            key={l.entrada.id}
            l={l}
            d={d}
            rascunho={rascunho?.id === l.entrada.id ? rascunho : null}
            rascunhar={setRascunho}
          />
        ))}
      </ul>
      {d.jaTemDestino > 0 && (
        <p className="sub">Mais {reais(d.jaTemDestino)} entraram já com destino marcado. Por isso não estão aqui.</p>
      )}
    </section>
  )
}

function Entrada(p: {
  l: Linha
  d: DadosDaCarteira
  rascunho: Rascunho | null
  rascunhar: (r: Rascunho | null) => void
}) {
  const { l, d, rascunho, rascunhar } = p
  const { entrada } = l
  const mudanca = avisoDaMudanca([mudancaDa(rascunho ? { ...l, ...rascunho } : l)], d.plano.em2029)
  return (
    <li>
      <div>
        <p className="carteira-cab">
          <span>{entrada.nome}</span>
          <span>{reais(entrada.valor)}</span>
        </p>
        <p className="sub">
          Entrou em {dataCurta(entrada.data)}.{entrada.extra && ' É extra: conta só neste mês, não como renda certa.'}
        </p>
      </div>
      {l.situacao !== 'depois' && (
        <LinhasDeDestino
          destinos={rascunho?.destinos ?? l.destinos}
          bolsa={l.sug.bolsa}
          salarios={d.pedido.salarios}
          mexer={
            rascunho ? (quem, sentido) => mexer(rascunho.destinos, l.sug, quem, sentido, passoDe(entrada.valor)) : null
          }
          mudar={destinos => rascunho && rascunhar({ ...rascunho, destinos })}
        />
      )}
      {rascunho && mudanca && (
        <div className="carteira-escolha" role="group" aria-label="Por quanto tempo vale a mudança">
          {(
            [
              ['mes', 'Todo mês'],
              ['vez', 'Só desta vez'],
            ] as const
          ).map(([modo, texto]) => (
            <Botao key={modo} aria-pressed={rascunho.modo === modo} onClick={() => rascunhar({ ...rascunho, modo })}>
              {texto}
            </Botao>
          ))}
        </div>
      )}
      <div role="status">
        {l.situacao !== 'depois' && mudanca && (
          <p className={`carteira-aviso ${mudanca.tom}`}>
            <b>{mudanca.forte}</b> {mudanca.resto}
            {(rascunho ?? l).modo === 'mes' && ' O limite no Orçamento não muda sozinho.'}
          </p>
        )}
      </div>
      <Acoes {...p} />
    </li>
  )
}

function Acoes(p: {
  l: Linha
  d: DadosDaCarteira
  rascunho: Rascunho | null
  rascunhar: (r: Rascunho | null) => void
}) {
  const { l, rascunho, rascunhar } = p
  const { hoje, decidir, gravando } = p.d
  const { id } = l.entrada
  const anotar = async (destinos: Destinos, modo: Modo, feito?: string) => {
    const { contas, salarios, guarda, sobra } = destinos
    const combinado: Combinado = { s: 'ok', contas, salarios, guarda, sobra, sug: l.sug, modo, em: hoje }
    if (await decidir(id, feito ? { ...combinado, feito } : combinado)) rascunhar(null)
  }
  const mudar = () => rascunhar({ id, destinos: l.destinos, modo: l.modo })
  if (rascunho)
    return (
      <div className="carteira-escolha">
        <Botao variante="primario" disabled={gravando} onClick={() => anotar(rascunho.destinos, rascunho.modo)}>
          Confirmar
        </Botao>
        <Botao disabled={gravando} onClick={() => rascunhar(null)}>
          Cancelar
        </Botao>
        {diferente(rascunho.destinos, l.sug) && (
          <Botao disabled={gravando} onClick={() => rascunhar({ id, destinos: l.sug, modo: 'mes' })}>
            Voltar à sugestão
          </Botao>
        )}
      </div>
    )
  if (l.situacao === 'depois')
    return (
      <>
        <p>Ficou sem destino. Nada foi anotado.</p>
        <div className="carteira-escolha">
          <Botao disabled={gravando} onClick={() => decidir(id, null)}>
            Ver a sugestão de novo
          </Botao>
        </div>
      </>
    )
  if (l.situacao === 'ok')
    return (
      <>
        <p className="carteira-guarda">
          {l.feito
            ? `Feito. Vocês guardaram ${reais(l.destinos.guarda)}.`
            : l.destinos.guarda
              ? `Anotado. Agora é com vocês, no banco: guardar ${reais(l.destinos.guarda)}.`
              : 'Anotado.'}
        </p>
        <div className="carteira-escolha">
          {!l.feito && l.destinos.guarda > 0 && (
            <Botao disabled={gravando} onClick={() => anotar(l.destinos, l.modo, hoje)}>
              Já guardamos
            </Botao>
          )}
          {!l.feito && (
            <Botao disabled={gravando} onClick={mudar}>
              Mudar
            </Botao>
          )}
          <Botao disabled={gravando} onClick={() => decidir(id, null)}>
            Desfazer
          </Botao>
        </div>
      </>
    )
  return (
    <div className="carteira-escolha">
      <Botao variante="primario" disabled={gravando} onClick={() => anotar(l.destinos, 'mes')}>
        Confirmar
      </Botao>
      <Botao disabled={gravando} onClick={mudar}>
        Mudar
      </Botao>
      <Botao disabled={gravando} onClick={() => decidir(id, { s: 'depois', em: hoje })}>
        Agora não
      </Botao>
    </div>
  )
}

const SOBRA: Record<Bolsa, string> = {
  livre: 'Já saiu da conta ou já tem outro dono',
  falta: 'Já saiu da conta ou já tem outro dono',
  'sem-saldo': 'Sem destino, até informar o saldo',
}

function LinhasDeDestino(p: {
  destinos: Destinos
  bolsa: Bolsa
  salarios: readonly SalarioDoMes[]
  mexer: Mexer | null
  mudar: (d: Destinos) => void
}) {
  const { destinos, bolsa } = p
  const nomes = new Map(p.salarios.map(s => [s.id, s.nome]))
  const ids = [...new Set([...nomes.keys(), ...Object.keys(destinos.salarios)])]
  const linhas: [string, string, number][] = [
    ['contas', 'Contas do mês', destinos.contas],
    ...ids.map((id): [string, string, number] => [
      id,
      `Salário: ${nomes.get(id) ?? 'pessoa que saiu'}`,
      destinos.salarios[id] ?? 0,
    ]),
  ]
  return (
    <div className="carteira-destinos">
      {linhas.map(([quem, nome, valor]) => (
        <div key={quem} className="carteira-linha">
          <span>{nome}</span>
          {p.mexer ? (
            <Passo nome={nome} quem={quem} valor={valor} mexer={p.mexer} mudar={p.mudar} />
          ) : (
            <b>{reais(valor)}</b>
          )}
        </div>
      ))}
      <div className="carteira-linha carteira-guarda">
        <span>Guardar</span>
        <b>{bolsa === 'sem-saldo' && !destinos.guarda ? 'Falta informar o saldo' : reais(destinos.guarda)}</b>
      </div>
      {destinos.sobra > 0 && (
        <div className="carteira-linha">
          <span>{SOBRA[bolsa]}</span>
          <b>{reais(destinos.sobra)}</b>
        </div>
      )}
    </div>
  )
}

function Passo(p: { nome: string; quem: string; valor: number; mexer: Mexer; mudar: (d: Destinos) => void }) {
  const botao = (sentido: 1 | -1, sinal: string, rotulo: string) => {
    const novo = p.mexer(p.quem, sentido)
    return (
      <Botao aria-label={`${rotulo}: ${p.nome}`} disabled={!novo} onClick={() => novo && p.mudar(novo)}>
        {sinal}
      </Botao>
    )
  }
  return (
    <span className="carteira-passo">
      {botao(-1, '−', 'Diminuir')}
      <b aria-live="polite">{reais(p.valor)}</b>
      {botao(1, '+', 'Aumentar')}
    </span>
  )
}
