// Ensaio de 2029 (pedido do dono, 24/12/2026). Três perguntas num cartão, logo abaixo da Mesa de decisões:
// 1) o gasto digitado para 2029 bate com o que a família gasta de verdade? 2) o que muda em janeiro de 2029?
// 3) dá para viver um mês com o salário de 2029? O app só sugere: o número de 2029 continua sendo o que o dono salvar.
import { useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { useOlhoApp, useSessaoAtual } from '../app/contexto'
import { textoParaValor, valorDigitadoValido } from '../lib/formato'
import type { FuturoEntrada, FuturoSaida } from '../lib/futuro'
import { COMPRA_GRANDE, MINIMO_DE_MESES } from '../lib/provaDoGasto'
import { numerosRumo2029 } from '../lib/resumo/plano2029'
import { MAXIMO_NO_NOME, type ItemDaVirada } from '../lib/virada2029'
import { Botao, CampoValor, Din } from './base'
import { MesDeEnsaio, pct } from './Ensaio2029Mes'
import { Icone } from './Icone'
import { CampoPrivado } from './privacidade'
import { AVISO_USAR_NUMERO, useEnsaio2029, type EnsaioAberto } from './useEnsaio2029'
import './Ensaio2029.css'

/** Só o casal vê. A barreira vem antes de qualquer leitura de gasto, lista ou ensaio. */
export function Ensaio2029(p: {
  entrada: FuturoEntrada
  saida: FuturoSaida
  /** o gasto de 2029 ainda não foi digitado: a conta usa o limite do mês */
  semNumero: boolean
  cenario?: string
}) {
  const { familia } = useSessaoAtual()
  if (familia?.papel !== 'casal') return null
  return <EnsaioDoCasal key={familia.id} {...p} />
}

function EnsaioDoCasal({
  entrada,
  saida,
  semNumero,
  cenario,
}: {
  entrada: FuturoEntrada
  saida: FuturoSaida
  semNumero: boolean
  cenario?: string
}) {
  const { oculto } = useOlhoApp()
  const e = useEnsaio2029({
    entrada,
    renda2029: numerosRumo2029(saida, entrada).renda,
    informado: semNumero ? null : entrada.parametros.gasto_2029_hoje,
  })
  return (
    <section className="card ensaio" aria-labelledby="ensaio-titulo" data-bloco="ensaio-2029">
      <div className="card-h">
        <h2 id="ensaio-titulo">
          <Icone desenho={FlaskConical} aria-hidden="true" />
          Ensaio de 2029
        </h2>
        {e.exemplo && <span className="chip">Simulação de exemplo</span>}
      </div>
      {/* o que foi digitado continua na memória enquanto o olho está fechado */}
      {oculto ? (
        <p>Ensaio e valores escondidos.</p>
      ) : (
        <>
          {cenario && <p className="sub">Conta feita no cenário {cenario}, o mesmo do Rumo a 2029.</p>}
          <Prova e={e} />
          <Virada e={e} />
          <MesDeEnsaio e={e} />
        </>
      )}
    </section>
  )
}

function Prova({ e }: { e: EnsaioAberto }) {
  const p = e.prova
  return (
    <div className="ensaio-parte" data-parte="prova">
      <h3>O número de 2029 bate com o que vocês gastam?</h3>
      {e.falhou ? (
        <>
          <p className="ensaio-aviso">Não deu para conferir os gastos agora.</p>
          <Botao onClick={e.repetir}>Tentar de novo</Botao>
        </>
      ) : !p ? (
        <p className="sub">Buscando os gastos…</p>
      ) : p.estado === 'cedo' ? (
        <p>
          <b>Ainda é cedo.</b>{' '}
          {p.meses === 0 ? 'Não há mês fechado' : p.meses === 1 ? 'Há 1 mês fechado' : `Há ${p.meses} meses fechados`}{' '}
          com gasto anotado. A comparação começa com {MINIMO_DE_MESES}.
        </p>
      ) : (
        <>
          <p className="ensaio-numero">
            Vocês gastam de verdade <Din v={p.realizado / 100} /> por mês.
          </p>
          <p className="sub">
            Média de {p.meses} {p.meses === 1 ? 'mês fechado' : 'meses fechados'}.
          </p>
          {p.informado === null ? (
            <p>Ainda não há número digitado para 2029. Por ora, a conta usa o limite do mês de hoje.</p>
          ) : p.diferenca === 0 ? (
            <p>
              O número digitado para 2029 é <Din v={p.informado / 100} />: <b>igual ao gasto de verdade (0%)</b>.
            </p>
          ) : (
            <p>
              O número digitado para 2029 é <Din v={p.informado / 100} />. O gasto de verdade é{' '}
              <b className={p.diferenca! > 0 ? 'ensaio-piora' : 'ensaio-melhora'}>
                <Din v={Math.abs(p.diferenca!) / 100} /> ({pct(p.pct!)}) {p.diferenca! > 0 ? 'maior' : 'menor'}
              </b>
              .
            </p>
          )}
          <details>
            <summary>Como chegamos nesse gasto</summary>
            <ul className="ensaio-contas">
              <li>
                <span>Dia a dia</span>
                <Din v={p.partes.diaADia / 100} />
              </li>
              <li>
                <span>Contas do ano, divididas por 12</span>
                <Din v={p.partes.contasDoAno / 100} />
              </li>
              <li>
                <span>
                  Compras de <Din v={COMPRA_GRANDE} /> ou mais, divididas por 12
                </span>
                <Din v={p.partes.comprasGrandes / 100} />
              </li>
            </ul>
            <small>
              Só conta o que foi anotado. Viagem já paga e dinheiro posto na empresa estão dentro. Conta do ano é
              reconhecida pelo nome que está em Contas do ano.
            </small>
          </details>
        </>
      )}
    </div>
  )
}

function Virada({ e }: { e: EnsaioAberto }) {
  const [tipo, setTipo] = useState<ItemDaVirada['tipo']>('some')
  const [nome, setNome] = useState('')
  const [valor, setValor] = useState('')
  const [levado, setLevado] = useState(false)
  const s = e.sugestao
  const grupo = (t: ItemDaVirada['tipo']) => e.virada.itens.filter(i => i.tipo === t)
  const valido = nome.trim().length > 0 && valor !== '' && valorDigitadoValido(valor) && textoParaValor(valor) > 0
  const por = async () => {
    if (!valido) return
    if (await e.porItem({ tipo, nome: nome.trim().slice(0, MAXIMO_NO_NOME), valor: textoParaValor(valor) })) {
      setNome('')
      setValor('')
      setLevado(false)
    }
  }
  const usar = () => {
    if (!s?.valido) return
    window.dispatchEvent(new CustomEvent(AVISO_USAR_NUMERO, { detail: s.sugerido }))
    setLevado(true)
  }
  return (
    <div className="ensaio-parte" data-parte="virada">
      <h3>O que muda em janeiro de 2029</h3>
      <p className="sub">Vocês preenchem; a Central não inventa item nem valor. Valores por mês, a preços de hoje.</p>
      {e.virada.corrompida ? (
        <p className="ensaio-aviso">A lista guardada veio com defeito. Não mexi nela e não dá para sugerir número.</p>
      ) : (
        <>
          {(['some', 'aparece'] as const).map(t => (
            <div key={t}>
              <b>{t === 'some' ? 'Some com o fim do trabalho' : 'Aparece em 2029'}</b>
              {grupo(t).length === 0 ? (
                <p className="sub">Nenhum item ainda.</p>
              ) : (
                <ul className="ensaio-lista">
                  {grupo(t).map(i => (
                    <li key={i.id}>
                      <span>{i.nome}</span>
                      <Din v={i.valor} menos={t === 'some'} />
                      <button
                        type="button"
                        className="lnk"
                        aria-label={`Tirar da lista. ${i.nome}`}
                        onClick={() => {
                          setLevado(false)
                          void e.tirarItem(i.id)
                        }}
                      >
                        Tirar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          {e.falhaVirada ? (
            <p className="ensaio-aviso">Não deu para ler a lista agora. Por isso não dá para acrescentar.</p>
          ) : (
            <div className="ensaio-campos">
              <label className="campo">
                <span>O que acontece</span>
                <select
                  className="inp"
                  value={tipo}
                  aria-label="O que acontece com este gasto em 2029"
                  onChange={ev => setTipo(ev.target.value === 'aparece' ? 'aparece' : 'some')}
                >
                  <option value="some">Some com o fim do trabalho</option>
                  <option value="aparece">Aparece em 2029</option>
                </select>
              </label>
              <label className="campo">
                <span>Qual gasto</span>
                <CampoPrivado
                  className="inp"
                  value={nome}
                  maxLength={MAXIMO_NO_NOME}
                  aria-label="Nome do gasto que muda em 2029"
                  onChange={ev => setNome(ev.target.value)}
                />
              </label>
              <label className="campo">
                <span>Quanto por mês</span>
                <CampoValor valor={valor} mudar={setValor} rotulo="Valor por mês do gasto que muda em 2029" />
              </label>
              <Botao onClick={() => void por()} disabled={!valido || !e.podeGravarVirada}>
                Pôr na lista
              </Botao>
            </div>
          )}
          {s && <Sugestao e={e} levado={levado} usar={usar} />}
        </>
      )}
    </div>
  )
}

function Sugestao({ e, levado, usar }: { e: EnsaioAberto; levado: boolean; usar: () => void }) {
  const s = e.sugestao!
  return (
    <div className="ensaio-sugestao">
      <p className="ensaio-numero">
        Número sugerido: <Din v={s.sugerido / 100} /> por mês.
      </p>
      <ul className="ensaio-contas">
        <li>
          <span>Some</span>
          <span>
            <Din v={s.some / 100} menos={s.some > 0} /> ({pct(s.somePct)} do gasto de verdade)
          </span>
        </li>
        <li>
          <span>Aparece</span>
          <span>
            <Din v={s.aparece / 100} /> ({pct(s.aparecePct)} do gasto de verdade)
          </span>
        </li>
        {s.contraDigitado && (
          <li>
            <span>Contra o número digitado</span>
            <span>
              {s.contraDigitado.valor === 0 ? (
                'igual (0%)'
              ) : (
                <>
                  <Din v={Math.abs(s.contraDigitado.valor) / 100} /> ({pct(s.contraDigitado.pct)}){' '}
                  {s.contraDigitado.valor > 0 ? 'a mais' : 'a menos'}
                </>
              )}
            </span>
          </li>
        )}
      </ul>
      {!s.valido ? (
        <p className="ensaio-aviso">O que some é maior do que o gasto de verdade. Confira a lista.</p>
      ) : (
        <>
          <Efeito e={e} />
          <Botao variante="primario" onClick={usar}>
            Usar este número
          </Botao>
          {levado && (
            <p role="status">
              Levei para o campo “Gasto por mês em 2029”, logo abaixo. Só vale depois de Salvar o objetivo, que grava
              todos os números da conta.
            </p>
          )}
        </>
      )}
      <small>Quem decide o número são vocês. A Central só sugere e não grava sozinha.</small>
    </div>
  )
}

/** "Efeito em 2029": o que muda na resposta do Rumo se o número sugerido virar o gasto de 2029. */
function Efeito({ e }: { e: EnsaioAberto }) {
  const f = e.efeito
  if (!f || f.sugerido === null) return null
  const frase = (v: number) => (
    <>
      {v > 0 ? 'faltam' : 'sobram'} <Din v={Math.abs(v) / 100} /> por mês
    </>
  )
  return (
    <p data-parte="efeito">
      <b>Efeito em 2029:</b> com este número, {frase(f.sugerido)}, com margem de segurança.
      {f.hoje !== null && <> Hoje a conta diz que {frase(f.hoje)}.</>}
    </p>
  )
}
