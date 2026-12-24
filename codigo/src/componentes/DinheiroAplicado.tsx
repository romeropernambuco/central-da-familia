// O dinheiro aplicado, na Carteira (desenho aprovado pelo dono em 23/12/2026): a regra da casa, quanto cada dinheiro
// rende e a conta de antes de tirar. A conta mora em lib/dinheiroAplicado.ts. Aqui nada move dinheiro.
// Só o casal: quem não é nem busca os dados. Olho fechado: some valor, nome, taxa e gráfico.
import { useState } from 'react'
import { useOlhoApp, useSessaoAtual } from '../app/contexto'
import { lerTaxa, rendePorMes, resumoDoAplicado, type Dinheiro } from '../lib/dinheiroAplicado'
import { dataBr, dataCurta, reais } from '../lib/formato'
import { pct as porcento } from '../lib/guardado'
import { Botao } from './base'
import { BuscandoMapa, FalhouMapa } from './MapaConta'
import { CampoDecimal } from './privacidade'
import { useDinheiroAplicado, type DadosDoAplicado } from './useDinheiroAplicado'
import { VaiTirar } from './VaiTirar'
import './sugestao-carteira.css'
import './dinheiro-aplicado.css'

const REGRA =
  'Este dinheiro está aplicado e rendendo. Só sai o que for gasto extra do mês. Para tirar além disso, é preciso dizer qual é o outro investimento e quanto ele espera render, e tem que ser mais do que o banco já paga hoje.'

export function DinheiroAplicado() {
  const { familia } = useSessaoAtual()
  const { oculto } = useOlhoApp()
  if (familia?.papel !== 'casal') return null
  return (
    <div className="dinheiro-aplicado" data-bloco="dinheiro-aplicado">
      {oculto ? <Escondido /> : <Aberto key={familia.id} />}
    </div>
  )
}

function Escondido() {
  return (
    <section className="card carteira-parte">
      <h2>O dinheiro aplicado</h2>
      <p>{REGRA}</p>
      <p className="sub">Valores escondidos.</p>
    </section>
  )
}

function Aberto() {
  const { falhou, repetir, dados } = useDinheiroAplicado()
  if (!dados)
    return (
      <section className="card carteira-parte">
        <h2>O dinheiro aplicado</h2>
        <p>{REGRA}</p>
        {falhou ? <FalhouMapa repetir={repetir} /> : <BuscandoMapa />}
      </section>
    )
  return (
    <>
      <RegraDaCasa d={dados} />
      <div className="carteira-grade">
        <QuantoRende d={dados} />
        <VaiTirar d={dados} />
      </div>
    </>
  )
}

function RegraDaCasa({ d }: { d: DadosDoAplicado }) {
  const euLi = d.leitores.some(m => m.id === d.eu && m.leu)
  return (
    <section className="card carteira-parte aplicado-regra" aria-labelledby="aplicadoRegra">
      <h2 id="aplicadoRegra">A regra da casa</h2>
      <p>{REGRA}</p>
      <p>Qualquer retirada, mesmo pequena, mostra aqui quanto deixa de render e o que muda em 2029.</p>
      <div className="aplicado-leitores">
        <span className="aplicado-chips" role="status">
          {d.leitores.map(m => (
            <span key={m.id} className={`chip ${m.leu ? 'ok' : 'warn'}`}>
              {m.leu ? `${m.nome} leu em ${dataCurta(m.leu)}` : `Falta ${m.nome} ler`}
            </span>
          ))}
        </span>
        <Botao variante={euLi ? undefined : 'primario'} disabled={d.gravando} onClick={() => d.entendi(!euLi)}>
          {euLi ? 'Desfazer' : 'Entendi'}
        </Botao>
      </div>
      {d.naoSalvou && <p role="alert">Não foi possível salvar. Tente de novo.</p>}
    </section>
  )
}

function QuantoRende({ d }: { d: DadosDoAplicado }) {
  const r = resumoDoAplicado(d.lista)
  return (
    <section className="card carteira-parte" aria-labelledby="aplicadoRende">
      <h2 id="aplicadoRende">Quanto cada dinheiro rende?</h2>
      {r.rendendo > 0 && (
        <p className="carteira-forte">
          {reais(r.rendendo)} rendem cerca de {reais(r.porMes)} por mês, já sem imposto.
        </p>
      )}
      {r.falta > 0 && (
        <p className="carteira-aviso alerta">
          <b>Falta informar quanto rendem {r.rendendo > 0 ? `outros ${reais(r.falta)}` : reais(r.falta)}.</b>
        </p>
      )}
      {r.naoRende > 0 && <p>Vocês confirmaram que {reais(r.naoRende)} não rendem.</p>}
      {!d.lista.length && <p>Nenhum dinheiro aplicado foi cadastrado ainda. O cadastro fica em Investimentos.</p>}
      {d.lista.length > 0 && (
        <p className="sub">
          Taxa dos bancos usada na conta: {porcento(d.banco.ano)} ao ano.
          {!d.banco.chegou && ' A taxa de hoje não chegou; esta é a última que o app conhece.'}
        </p>
      )}
      <ul className="carteira-lista">
        {d.lista.map(x => (
          <UmDinheiro key={x.id} x={x} d={d} />
        ))}
      </ul>
    </section>
  )
}

function comoRende(x: Dinheiro) {
  const imposto = x.isento ? 'sem imposto' : 'já sem o imposto'
  if (x.tipo === 'poupanca') return `Regra da poupança, ${imposto}`
  if (x.pct === 0) return 'Não rende, vocês confirmaram'
  const taxa = String(Math.round(x.pct! * 100) / 100).replace('.', ',')
  return `${taxa}% da taxa dos bancos, ${imposto}${x.informada ? '. Vocês informaram' : ''}`
}
const quandoSai = (x: Dinheiro) =>
  x.podeSair ? 'Sai quando quiser' : x.venceEm ? `Só sai em ${dataBr(x.venceEm)}` : 'Só sai no vencimento'

function UmDinheiro({ x, d }: { x: Dinheiro; d: DadosDoAplicado }) {
  const [mudando, setMudando] = useState(false)
  const falta = x.porDia === null
  return (
    <li>
      <div>
        <p className="carteira-cab">
          <span>{x.nome}</span>
          <span>{reais(x.saldo)}</span>
        </p>
        {!falta && x.porDia! > 0 && <p className="carteira-guarda">{reais(rendePorMes(x, x.porDia!))} por mês</p>}
        <p className="sub">
          {!falta && `${comoRende(x)}. `}
          {quandoSai(x)}.
        </p>
      </div>
      {falta && <span className="chip warn">Falta informar quanto rende</span>}
      {falta || mudando ? (
        <InformarTaxa x={x} d={d} pronto={() => setMudando(false)} cancelar={mudando} />
      ) : (
        x.informada && (
          <div className="carteira-escolha">
            <Botao disabled={d.gravando} onClick={() => setMudando(true)}>
              Mudar
            </Botao>
            <Botao disabled={d.gravando} onClick={() => d.informar(x.id, null)}>
              Desfazer
            </Botao>
          </div>
        )
      )}
    </li>
  )
}

function InformarTaxa(p: { x: Dinheiro; d: DadosDoAplicado; pronto: () => void; cancelar: boolean }) {
  const { x, d } = p
  const [texto, setTexto] = useState(p.cancelar && x.pct ? String(x.pct).replace('.', ',') : '')
  const taxa = lerTaxa(texto)
  const id = `taxa-${x.id}`
  const guardar = async (pct: number) => {
    if (await d.informar(x.id, pct)) p.pronto()
  }
  return (
    <form
      className="aplicado-pergunta"
      onSubmit={ev => {
        ev.preventDefault()
        if (taxa) void guardar(taxa)
      }}
    >
      <label htmlFor={id}>
        <b>Quanto rende?</b>{' '}
        <span className="sub">
          {x.tipo === 'conta' ? 'Muita conta rende sozinha.' : 'A taxa ficou em branco no cadastro.'}
        </span>
      </label>
      <div className="aplicado-junto">
        <CampoDecimal
          id={id}
          className="inp"
          maxLength={6}
          placeholder="Ex.: 100"
          autoComplete="off"
          value={texto}
          onChange={ev => setTexto(ev.target.value)}
        />
        <span>% da taxa dos bancos</span>
      </div>
      <div role="status">
        <RespostaDaTaxa taxa={taxa} x={x} bancoDia={d.banco.dia} />
      </div>
      <div className="carteira-escolha">
        {taxa === 0 ? (
          <Botao disabled={d.gravando} onClick={() => guardar(0)}>
            Sim, não rende
          </Botao>
        ) : (
          <Botao variante="primario" type="submit" disabled={d.gravando || !taxa}>
            Salvar
          </Botao>
        )}
        {p.cancelar && (
          <Botao disabled={d.gravando} onClick={p.pronto}>
            Cancelar
          </Botao>
        )}
      </div>
    </form>
  )
}

function RespostaDaTaxa({ taxa, x, bancoDia }: { taxa: number | null; x: Dinheiro; bancoDia: number }) {
  if (taxa === null)
    return <p className="sub">Olhem no app do banco. Lá aparece assim: 100% do CDI (a taxa dos bancos).</p>
  if (Number.isNaN(taxa)) return <p>Digite um número de 0 a 300. Exemplo: 100.</p>
  if (taxa === 0) return <p>Zero quer dizer que não rende nada. Vocês viram isso no app do banco?</p>
  return (
    <p>
      Rende <b>{reais(rendePorMes(x, (bancoDia * taxa) / 100))} por mês</b>, já sem o imposto.
    </p>
  )
}
