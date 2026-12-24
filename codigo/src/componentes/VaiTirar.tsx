// "Vai tirar? Para quê?": toda retirada mostra quanto deixa de render e o efeito em 2029, seja qual for o valor
// (decisão do dono em 23/12/2026: sempre avisar). Compara e avisa: não recomenda e não impede. Nada é gravado aqui.
import { useState } from 'react'
import {
  comparar,
  ID_DA_CONTA,
  lerTaxa,
  maximoDa,
  PRAZOS,
  rendePorMes,
  type Comparacao,
  type Dinheiro,
  type OutroInvestimento,
  type Prazo,
  type Unidade,
} from '../lib/dinheiroAplicado'
import { dataBr, reais, somaDias, textoParaValor, valorDigitadoValido } from '../lib/formato'
import { Botao, CampoValor } from './base'
import { CampoDecimal, CampoPrivado } from './privacidade'
import type { DadosDoAplicado } from './useDinheiroAplicado'

type ComTaxa = Dinheiro & { porDia: number }
interface Formulario {
  nome: string
  taxa: string
  unidade: Unidade
  isento: boolean
  /** null = ainda não respondeu */
  certo: boolean | null
  prazo: Prazo | ''
}
const VAZIO: Formulario = { nome: '', taxa: '', unidade: 'cdi', isento: false, certo: null, prazo: '' }
const VIRADA = '2029-01-01'

/** Estimativa em reais cheios; abaixo de R$ 1 não finge um número redondo. */
const porMes = (v: number) => (v > 0 && v < 1 ? `menos de ${reais(1)} por mês` : `${reais(Math.round(v))} por mês`)
const numero = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const medida = (u: Unidade) => (u === 'cdi' ? 'da taxa dos bancos' : 'ao ano')

export function VaiTirar({ d }: { d: DadosDoAplicado }) {
  const [valor, setValor] = useState('')
  const [de, setDe] = useState('')
  const [via, setVia] = useState<'gasto' | 'outro'>('gasto')
  const [outro, setOutro] = useState(VAZIO)
  if (!d.lista.length) return null
  const x = d.lista.find(y => y.id === de) ?? d.lista.find(y => y.podeSair) ?? d.lista[0]
  return (
    <section className="card carteira-parte" aria-labelledby="aplicadoTirar">
      <h2 id="aplicadoTirar">Vai tirar? Para quê?</h2>
      <div className="aplicado-dois">
        <div className="campo">
          <span>Quanto, em reais</span>
          <CampoValor rotulo="Quanto vai tirar" valor={valor} mudar={setValor} />
        </div>
        <label className="campo">
          <span>De onde sai</span>
          <select className="inp" value={x.id} onChange={ev => setDe(ev.target.value)}>
            {d.lista.map(y => (
              <option key={y.id} value={y.id}>
                {y.nome}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="carteira-escolha" role="group" aria-label="Para quê">
        <Botao aria-pressed={via === 'gasto'} onClick={() => setVia('gasto')}>
          Gasto extra do mês
        </Botao>
        <Botao aria-pressed={via === 'outro'} onClick={() => setVia('outro')}>
          Outro investimento
        </Botao>
      </div>
      {via === 'outro' && <FormularioDoOutro f={outro} mudar={m => setOutro({ ...outro, ...m })} />}
      <div role="status">
        <Resposta d={d} x={x} valor={valor} outro={via === 'outro' ? outro : null} />
      </div>
    </section>
  )
}

function FormularioDoOutro({ f, mudar }: { f: Formulario; mudar: (m: Partial<Formulario>) => void }) {
  return (
    <div className="aplicado-outro">
      <label className="campo">
        <span>1. Qual é o investimento?</span>
        <CampoPrivado
          className="inp"
          maxLength={40}
          placeholder="Ex.: CDB de outro banco"
          autoComplete="off"
          value={f.nome}
          onChange={ev => mudar({ nome: ev.target.value })}
        />
      </label>
      <div className="campo">
        <label htmlFor="aplicadoTaxa">
          <span>2. Quanto espera render?</span>
        </label>
        <div className="aplicado-junto">
          <CampoDecimal
            id="aplicadoTaxa"
            className="inp"
            maxLength={6}
            placeholder="Ex.: 110"
            autoComplete="off"
            value={f.taxa}
            onChange={ev => mudar({ taxa: ev.target.value })}
          />
          <select
            className="inp aplicado-medida"
            aria-label="Medida do rendimento"
            value={f.unidade}
            onChange={ev => mudar({ unidade: ev.target.value as Unidade })}
          >
            <option value="cdi">% da taxa dos bancos</option>
            <option value="ano">% ao ano</option>
          </select>
          <select
            className="inp"
            aria-label="Paga imposto?"
            value={f.isento ? 'nao' : 'sim'}
            onChange={ev => mudar({ isento: ev.target.value === 'nao' })}
          >
            <option value="sim">Paga imposto</option>
            <option value="nao">Não paga imposto</option>
          </select>
        </div>
        <div className="carteira-escolha" role="group" aria-label="Esse rendimento é certo?">
          <Botao aria-pressed={f.certo === true} onClick={() => mudar({ certo: true })}>
            É certo, está no contrato
          </Botao>
          <Botao aria-pressed={f.certo === false} onClick={() => mudar({ certo: false })}>
            É só esperado
          </Botao>
        </div>
      </div>
      <label className="campo">
        <span>3. Quando dá para tirar?</span>
        <select className="inp" value={f.prazo} onChange={ev => mudar({ prazo: ev.target.value as Prazo | '' })}>
          <option value="">Escolha</option>
          {(Object.keys(PRAZOS) as Prazo[]).map(k => (
            <option key={k} value={k}>
              {PRAZOS[k].rotulo}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function Resposta(p: { d: DadosDoAplicado; x: Dinheiro; valor: string; outro: Formulario | null }) {
  const { d, x, outro } = p
  const v = textoParaValor(p.valor)
  if (!p.valor || (valorDigitadoValido(p.valor) && !v))
    return <p className="sub">Digite quanto quer tirar. A conta aparece aqui.</p>
  if (!valorDigitadoValido(p.valor)) return <p>Não entendi o valor. Digite assim: 10.000 ou 10.000,50.</p>
  if (!x.podeSair)
    return (
      <div className="carteira-aviso alerta">
        <p className="carteira-forte">
          {x.venceEm ? `Este dinheiro só sai em ${dataBr(x.venceEm)}.` : 'Este dinheiro só sai no vencimento.'}
        </p>
        {!!x.porDia && <p>Até lá, ele rende {porMes(rendePorMes(x, x.porDia))}.</p>}
      </div>
    )
  if (v > x.saldo)
    return (
      <div className="carteira-aviso alerta">
        <p className="carteira-forte">Ali só tem {reais(x.saldo)}.</p>
        <p>Faltariam {reais(v - x.saldo)}.</p>
      </div>
    )
  if (outro && x.porDia !== null) return <RespostaDoOutro d={d} x={{ ...x, porDia: x.porDia }} v={v} f={outro} />
  return (
    <>
      <AvisoDeTirar d={d} x={x} v={v} />
      {outro && <p>Para comparar com o outro investimento, falta informar quanto este dinheiro rende hoje.</p>}
    </>
  )
}

/** Aparece em toda retirada, até na menor e até sem a taxa: aí diz o que falta e mostra o efeito em 2029. */
function AvisoDeTirar({ d, x, v }: { d: DadosDoAplicado; x: Dinheiro; v: number }) {
  const deixa = x.porDia === null ? null : rendePorMes(x, x.porDia, v)
  const perde = d.perde2029(v)
  return (
    <div className="carteira-aviso alerta">
      <p className="carteira-forte">
        {deixa === null
          ? 'Falta informar quanto este dinheiro rende.'
          : deixa === 0
            ? 'Hoje este dinheiro não rende, vocês confirmaram.'
            : `Tirar ${reais(v)} deixa de render ${porMes(deixa)}.`}
      </p>
      {deixa === null && <p>Sem isso, não dá para dizer quanto {reais(v)} deixam de render por mês.</p>}
      <p>
        {perde === null ? (
          'O efeito em 2029 não pôde ser calculado agora.'
        ) : (
          <>
            <b>2029 perde {porMes(perde)}</b>, todo mês.
          </>
        )}
      </p>
      {!!deixa && perde !== null && perde < deixa && (
        <p>Em 2029 o número é menor porque parte do rendimento fica guardada, para o dinheiro não perder valor.</p>
      )}
      <CuidadosAoTirar x={x} />
      <p>É estimativa. A Central só avisa: quem decide e move o dinheiro são vocês.</p>
    </div>
  )
}

function CuidadosAoTirar({ x }: { x: Dinheiro }) {
  if (x.id === ID_DA_CONTA) return <p>Vejam antes se este dinheiro já tem dono, no cartão logo abaixo.</p>
  if (x.isento || x.dias >= 30) return null
  return <p>Este dinheiro tem menos de 30 dias. Ao tirar agora, o banco cobra um imposto a mais sobre o que rendeu.</p>
}

function oQueFalta(f: Formulario, taxa: number | null) {
  return [
    !f.nome.trim() && 'qual é o investimento',
    taxa === null && 'quanto espera render',
    Number.isNaN(taxa) && `um rendimento de 0 a ${maximoDa(f.unidade)}`,
    f.certo === null && 'se o rendimento é certo ou só esperado',
    !f.prazo && 'quando dá para tirar',
  ].filter((s): s is string => !!s)
}

function RespostaDoOutro({ d, x, v, f }: { d: DadosDoAplicado; x: ComTaxa; v: number; f: Formulario }) {
  const taxa = lerTaxa(f.taxa, maximoDa(f.unidade))
  const falta = oQueFalta(f, taxa)
  if (falta.length || taxa === null || !f.prazo)
    return (
      <>
        <AvisoDeTirar d={d} x={x} v={v} />
        <div>
          <p>
            <b>Para comparar, falta responder:</b>
          </p>
          <ul className="aplicado-falta">
            {falta.map(t => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </>
    )
  const prazo = PRAZOS[f.prazo]
  const novo: OutroInvestimento = { unidade: f.unidade, taxa, isento: f.isento, dias: prazo.dias }
  const c = comparar(v, x, novo, d.banco.dia)
  return (
    <>
      <Veredito c={c} f={f} quando={prazo.quando} em2029={d.troca2029(v, x, novo)} />
      <p>
        Onde está, {reais(v)} rendem {porMes(rendePorMes(x, x.porDia, v))}.
      </p>
      {f.prazo !== 'livre' && (
        <p>
          Atenção: no outro, o dinheiro fica preso
          {somaDias(d.hoje, prazo.dias) >= VIRADA ? ' até depois do começo de 2029.' : ' até o fim desse prazo.'}
        </p>
      )}
      <CuidadosAoTirar x={x} />
      <Barras c={c} x={x} f={f} v={v} quando={prazo.quando} />
    </>
  )
}

function Veredito(p: { c: Comparacao; f: Formulario; quando: string; em2029: number | null }) {
  const { c, f, quando, em2029 } = p
  const quanto = reais(Math.abs(c.diferenca))
  const melhor = c.diferenca > 0
  const titulo = melhor
    ? `${f.certo ? 'O outro rende mais' : 'O outro pode render mais, mas não é certo'}: ${quanto} a mais ${quando}.`
    : c.diferenca < 0
      ? `O outro rende menos: ${quanto} a menos ${quando}.`
      : `Os dois rendem igual ${quando}.`
  return (
    <div className={`carteira-aviso ${melhor && f.certo ? 'bom' : 'alerta'}`}>
      <p className="carteira-forte">{titulo}</p>
      {!melhor && <p>Pela regra da casa, só sai se render mais do que hoje.</p>}
      {melhor && !f.certo && <p>Se não der certo, pode ser menos do que hoje.</p>}
      <p>
        Para empatar, precisa render{' '}
        <b>
          {numero(c.empate)}% {medida(f.unidade)}
        </b>
        .
      </p>
      <p>
        {em2029 === null ? (
          'O efeito em 2029 não pôde ser calculado agora.'
        ) : Math.abs(em2029) < 1 ? (
          `Em 2029 quase não muda: menos de ${reais(1)} por mês.`
        ) : (
          <>
            <b>
              2029 {em2029 > 0 ? 'ganha' : 'perde'} {porMes(Math.abs(em2029))}
            </b>
            {f.certo ? '.' : ', se render isso mesmo.'}
          </>
        )}
      </p>
    </div>
  )
}

function Barras(p: { c: Comparacao; x: Dinheiro; f: Formulario; v: number; quando: string }) {
  const { c, x, f } = p
  const maior = Math.max(c.fica, c.vai, 0.01)
  const linhas = [
    { nome: `${x.nome}, onde está`, valor: c.fica, cor: 'fica' },
    { nome: `${f.nome.trim()}${f.certo ? '' : ' (só esperado)'}`, valor: c.vai, cor: 'vai' },
  ]
  return (
    <div className="aplicado-barras">
      <h3>Quem rende mais {p.quando}?</h3>
      {linhas.map(l => (
        <div key={l.cor}>
          <p className="carteira-linha">
            <span>{l.nome}</span>
            <b>{reais(l.valor)}</b>
          </p>
          <i className={`aplicado-cor-${l.cor}`} style={{ width: `${(l.valor / maior) * 100}%` }} aria-hidden="true" />
        </div>
      ))}
      <p className="sub">
        Para {reais(p.v)}, já sem imposto.{' '}
        {f.isento
          ? 'O outro não paga imposto.'
          : `No outro, o imposto recomeça do primeiro dia: ${numero(c.imposto)}% do que render.`}{' '}
        A conta supõe a taxa dos bancos parada e não soma o imposto do que já rendeu, cobrado ao tirar. É só comparação,
        não é recomendação.
      </p>
    </div>
  )
}
