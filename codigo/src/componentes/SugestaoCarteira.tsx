// Para onde vai cada dinheiro que entrou, no alto da Carteira (desenho aprovado pelo dono em 23/12/2026).
// A conta mora em lib/sugestaoCarteira.ts e lib/tudoQueRende.ts. Aqui nada move dinheiro: só anota o que o casal decide.
// Só o casal: quem não é nem busca os dados. Olho fechado: some tudo, como no mapa logo abaixo.
import { useState } from 'react'
import { useOlhoApp, useSessaoAtual } from '../app/contexto'
import { mesLongo, reais } from '../lib/formato'
import {
  avisoDaMudanca,
  fraseDaReserva,
  mudancaDa,
  PERGUNTAS,
  recadoDaCarteira,
  responderCarteira,
  type Pergunta,
} from '../lib/frasesDaCarteira'
import { Botao } from './base'
import { EntradasDaCarteira } from './EntradasDaCarteira'
import { BuscandoMapa, FalhouMapa } from './MapaConta'
import { TudoQueRende } from './TudoQueRende'
import { useSugestaoCarteira, type DadosDaCarteira } from './useSugestaoCarteira'
import './sugestao-carteira.css'

export function SugestaoCarteira() {
  const { familia } = useSessaoAtual()
  const { oculto } = useOlhoApp()
  if (familia?.papel !== 'casal') return null
  return (
    <div className="carteira-sugestao" data-bloco="carteira-sugestao">
      {oculto ? <Escondida /> : <Aberta key={familia.id} />}
    </div>
  )
}

function Escondida() {
  return (
    <section className="card carteira-parte">
      <h2>Para onde vai o dinheiro que entrou</h2>
      <p className="sub">Valores escondidos. Gráfico escondido.</p>
    </section>
  )
}

function Aberta() {
  const { falhou, repetir, dados } = useSugestaoCarteira()
  if (!dados)
    return (
      <section className="card carteira-parte">
        <h2>Para onde vai o dinheiro que entrou</h2>
        {falhou ? <FalhouMapa repetir={repetir} /> : <BuscandoMapa />}
      </section>
    )
  return (
    <>
      <Recado d={dados} />
      <div className="carteira-grade">
        <div>
          <EntradasDaCarteira d={dados} />
          {dados.linhas.length > 0 && <ParaOndeVai d={dados} />}
          <PergunteACarteira d={dados} />
        </div>
        <div>
          <TudoQueRende d={dados} />
        </div>
      </div>
    </>
  )
}

/** `efeito` vem do motor: negativo é o que 2029 perderia sem guardar. */
function tituloDe2029(efeito: number | null) {
  if (efeito === null) return '2029: nada muda ainda'
  return -efeito < 0.5 ? '2029: quase não muda' : `2029: ${reais(Math.round(-efeito))} a mais por mês`
}

function Recado({ d }: { d: DadosDaCarteira }) {
  const { totais, pedido, reserva, plano } = d
  const recado = d.linhas.length
    ? recadoDaCarteira(d.linhas, totais)
    : { forte: 'Nada entrou neste mês até agora.', resto: 'Quando entrar, a sugestão aparece aqui.' }
  const mudanca = avisoDaMudanca(d.linhas.filter(l => l.situacao === 'ok').map(mudancaDa), plano.em2029)
  const daReserva =
    reserva.hoje && reserva.depois && fraseDaReserva(reserva.hoje, reserva.depois, reserva.meses, totais.guardaPorFazer)
  const ganha = totais.guarda ? plano.em2029({ agora: -totais.guarda }) : null
  return (
    <section className="card carteira-parte" aria-label="O principal">
      <div role="status">
        <p className="carteira-grande">{recado.forte}</p>
        {recado.resto && <p>{recado.resto}</p>}
      </div>
      {!!pedido.falta && (
        <p className="carteira-aviso alerta">
          <b>Faltam {reais(pedido.falta)}</b> na conta para as contas e os salários do mês.
        </p>
      )}
      {totais.contaSemDinheiro > 0 && (
        <p className="carteira-aviso alerta">
          <b>Vocês tiraram {reais(totais.contaSemDinheiro)} das contas.</b> As contas continuam existindo.
        </p>
      )}
      {d.saldoVelho && (
        <p className="sub">
          Entrou dinheiro depois da última vez que o saldo foi conferido. Atualize o saldo logo abaixo.
        </p>
      )}
      {mudanca && (
        <p className={`carteira-aviso ${mudanca.tom}`}>
          <b>{mudanca.forte}</b> {mudanca.resto}
        </p>
      )}
      <div className="carteira-par">
        <div>
          <p>
            <b>{daReserva ? daReserva.titulo : 'Reserva: falta informar'}</b>
          </p>
          <p className="sub">
            {daReserva ? daReserva.texto : 'Informe quanto custa um mês protegido, no cartão da reserva, logo abaixo.'}
          </p>
        </div>
        <div>
          <p>
            <b>{tituloDe2029(ganha)}</b>
          </p>
          <p className="sub">
            {ganha !== null
              ? `Estimativa, se ${reais(totais.guarda)} ficarem guardados até lá.`
              : !totais.guarda
                ? 'Melhora quando houver dinheiro para guardar.'
                : plano.buscando
                  ? 'Calculando…'
                  : 'O efeito em 2029 não pôde ser calculado agora.'}
          </p>
        </div>
      </div>
    </section>
  )
}

function ParaOndeVai({ d }: { d: DadosDaCarteira }) {
  const { totais: t, pedido } = d
  const nomes = new Map(pedido.salarios.map(s => [s.id, s.nome]))
  const partes = [
    { cor: 'contas', nome: 'Contas do mês', valor: t.contas },
    ...Object.entries(t.salarios).map(([id, valor], i) => ({
      cor: `salario${i % 2}`,
      nome: `Salário: ${nomes.get(id) ?? 'pessoa que saiu'}`,
      valor,
    })),
    { cor: 'guarda', nome: 'Guardar', valor: t.guarda },
    { cor: 'sobra', nome: 'Sem destino novo', valor: t.sobra },
  ].filter(p => p.valor > 0)
  return (
    <section className="card carteira-parte" aria-labelledby="carteiraVai">
      <h2 id="carteiraVai">Para onde vai o dinheiro de {mesLongo(d.hoje)}?</h2>
      <div className="carteira-barra" aria-hidden="true">
        {partes.map(p => (
          <i key={p.nome} className={`carteira-cor-${p.cor}`} style={{ flexGrow: p.valor }} />
        ))}
      </div>
      <ul className="carteira-legenda">
        {partes.map(p => (
          <li key={p.nome} className="carteira-linha">
            <i className={`carteira-cor-${p.cor}`} aria-hidden="true" />
            <span>{p.nome}</span>
            <b>{reais(p.valor)}</b>
          </li>
        ))}
        <li className="carteira-linha">
          <span>Total que entrou</span>
          <b>{reais(t.entrou)}</b>
        </li>
      </ul>
      {t.guarda > 0 && (
        <p>
          <b>
            De cada {reais(100)} que entraram, {reais(Math.floor((t.guarda / t.entrou) * 100))} ficam guardados.
          </b>
        </p>
      )}
    </section>
  )
}

function PergunteACarteira({ d }: { d: DadosDaCarteira }) {
  const [aberta, setAberta] = useState<Pergunta | null>(null)
  const resposta =
    aberta &&
    responderCarteira(aberta, {
      linhas: d.linhas,
      pedido: d.pedido,
      hoje: d.hoje,
      em2029: d.plano.em2029,
      guardarTodoMes: d.plano.guardarTodoMes,
      reserva: d.reserva.depois,
    })
  return (
    <section className="card carteira-parte" aria-labelledby="carteiraPerguntas">
      <h2 id="carteiraPerguntas">Pergunte à Carteira</h2>
      <div className="carteira-escolha carteira-perguntas">
        {(Object.keys(PERGUNTAS) as Pergunta[]).map(k => (
          <Botao key={k} aria-pressed={aberta === k} onClick={() => setAberta(aberta === k ? null : k)}>
            {PERGUNTAS[k]}
          </Botao>
        ))}
      </div>
      <div role="status">
        {resposta?.frases.map((f, i) => (
          <p key={f}>{i ? f : <b>{f}</b>}</p>
        ))}
        {resposta && <p className="sub">{resposta.fonte}</p>}
      </div>
    </section>
  )
}
