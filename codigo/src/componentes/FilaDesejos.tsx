// Fila do casal: a ordem dos desejos e o mês em que cada um cabe, contando os que estão na frente (dono, 23/12/2026).
// A conta mora em lib/filaDesejos.ts. Aqui só se mostra o resultado e se guarda a ordem.
import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { DesejoTela } from '../api/tipos'
import { useOlhoApp } from '../app/contexto'
import { useConfig } from '../app/useConfig'
import { Efeito2029 } from './Efeito2029'
import { Icone } from './Icone'
import { mesAno } from './Linha2028'
import { UsarOMes } from './UsarOMes'
import { calcularFila, moverNaFila, ordenarFila, type LugarNaFila } from '../lib/filaDesejos'
import type { ContaDosDesejos } from '../lib/contaDosDesejos'
import { reais } from '../lib/formato'
import type { Desejo, FuturoEntrada } from '../lib/futuro'
import { textoPrivado } from '../lib/olho'

const NENHUMA: string[] = []

/** As frases de um lugar na fila, sempre dizendo o mês e o efeito em 2029. */
export function frasesDaFila(l: LugarNaFila, queria: string, virada?: string): { mes: string; efeito: string } {
  const mes =
    l.mes === null
      ? 'Não cabe até 12/2028 com os que estão na frente.'
      : virada && l.mes >= virada && !l.apertado
        ? `Marcado para ${mesAno(l.mes)}. Sai do dinheiro que vai render em 2029.`
        : l.apertado
          ? `O caixa já está apertado, mesmo sem ele. Marcado para ${mesAno(l.mes)}.`
          : l.depois
            ? `Cabe em ${mesAno(l.mes)}. Você queria em ${mesAno(queria)}.`
            : `Cabe em ${mesAno(l.mes)}, no mês que você queria.`
  const efeito =
    l.tira === null
      ? 'Hoje o rendimento não repõe a inflação.'
      : l.tira > 0
        ? `Tira ${reais(l.tira / 100)} por mês de 2029.`
        : l.tira < 0
          ? `Soma ${reais(-l.tira / 100)} por mês em 2029.`
          : 'Não muda 2029.'
  return { mes, efeito }
}

export function FilaDesejos({
  lista,
  entrada,
  noMotor,
  acimaDoLimite = 0,
  conta,
  usarMes,
}: {
  lista: DesejoTela[]
  entrada: FuturoEntrada
  noMotor: (d: DesejoTela) => Desejo
  /** desejos do salário que passam do limite: fora da fila, mas já descontados nos meses dela */ acimaDoLimite?: number
  /** 2029 antes e depois, com o número do Planejamento; sem ela, a fila só mostra os meses */
  conta?: ContaDosDesejos | null
  /** leva o mês em que o desejo cabe para o plano; só o dono do desejo pode */
  usarMes?: (d: DesejoTela, mes: string) => Promise<void>
}) {
  const { oculto } = useOlhoApp()
  const [guardada, salvar, falha, lido] = useConfig<unknown>('desejos_ordem', NENHUMA)
  const [gravando, setGravando] = useState(false)
  const [movido, setMovido] = useState('')
  const fila = useMemo(() => {
    const pendentes = lista.filter(d => d.situacao === 'pensando' || d.situacao === 'combinado')
    const ordem = ordenarFila(
      pendentes.map(d => d.id),
      guardada,
    )
    return ordem.map(id => pendentes.find(d => d.id === id)!)
  }, [lista, guardada])
  const lugares = useMemo(() => {
    try {
      return calcularFila(entrada, fila.map(noMotor))
    } catch {
      return null
    }
  }, [entrada, fila, noMotor])
  if (fila.length < 2) return null
  // lê a posição da fila de verdade: outro aparelho pode ter mudado a ordem ao mesmo tempo
  const lugar = fila.findIndex(d => d.id === movido)
  const aviso = lugar < 0 ? '' : `${fila[lugar].nome} está em ${lugar + 1}º lugar.`

  async function mover(d: DesejoTela, passo: -1 | 1) {
    const antes = fila.map(x => x.id)
    const nova = moverNaFila(antes, d.id, passo)
    if (gravando || nova === antes) return
    setGravando(true)
    const ok = await salvar(nova)
    setGravando(false)
    setMovido(ok ? d.id : '')
  }

  return (
    <div className="desejo-fila" role="group" aria-labelledby="dFila">
      <h3 id="dFila">Fila do casal</h3>
      <p className="sub">
        Quem está na frente usa o dinheiro primeiro. Aqui, cada mês conta só os desejos da frente; na lista abaixo,
        conta todos juntos.
      </p>
      {acimaDoLimite > 0 && !oculto && (
        <p className="sub">
          {acimaDoLimite === 1
            ? 'Estes meses já descontam 1 desejo do salário que passa do limite.'
            : `Estes meses já descontam ${acimaDoLimite} desejos do salário que passam do limite.`}
        </p>
      )}
      {falha ? (
        <p role="alert">Não foi possível buscar a ordem da fila. {falha}</p>
      ) : !lido ? (
        <p role="status">Buscando a fila…</p>
      ) : (
        <ol>
          {fila.map((d, i) => {
            const f = lugares && frasesDaFila(lugares[i], d.mes, entrada.parametros.virada)
            const botao = (passo: -1 | 1) => {
              const ponta = passo < 0 ? i === 0 : i === fila.length - 1
              return (
                <button
                  type="button"
                  aria-disabled={ponta || gravando}
                  aria-label={textoPrivado(`${passo < 0 ? 'Subir' : 'Descer'} ${d.nome}`)}
                  onClick={() => mover(d, passo)}
                >
                  <Icone desenho={passo < 0 ? ArrowUp : ArrowDown} aria-hidden="true" />
                </button>
              )
            }
            return (
              <li key={d.id}>
                <span className="desejo-lugar">{i + 1}º</span>
                <span className="desejo-fila-texto">
                  <b>{textoPrivado(d.nome)}</b>
                  {oculto ? (
                    <small>Resultado escondido.</small>
                  ) : f ? (
                    <>
                      <small>{textoPrivado(f.mes)}</small>
                      <small>{textoPrivado(f.efeito)}</small>
                      {usarMes && conta && lugares[i].depois && !lugares[i].apertado && lugares[i].mes && (
                        <UsarOMes d={d} mes={lugares[i].mes} conta={conta} usar={usarMes} />
                      )}
                    </>
                  ) : (
                    <small>Não foi possível fazer a conta com esses números.</small>
                  )}
                </span>
                <span className="desejo-setas">
                  {botao(-1)}
                  {botao(1)}
                </span>
              </li>
            )
          })}
        </ol>
      )}
      {lido && !oculto && conta && <TotalDaFila fila={fila} conta={conta} />}
      <p className="desejo-fila-aviso" role="status">
        {textoPrivado(aviso)}
      </p>
    </div>
  )
}

/** Quanto a fila inteira pesa em 2029, nos meses que estão no plano. */
function TotalDaFila({ fila, conta }: { fila: DesejoTela[]; conta: ContaDosDesejos }) {
  const efeito = useMemo(() => {
    const naFila = new Set(fila.map(d => d.id))
    return conta.comparar(
      conta.lista.filter(d => !naFila.has(d.id)),
      conta.lista,
    )
  }, [fila, conta])
  if (!efeito) return null
  const n = fila.length
  return <Efeito2029 efeito={efeito} antes={`Sem os ${n}`} depois={`Com os ${n} da fila`} aviso={conta?.aviso} />
}
