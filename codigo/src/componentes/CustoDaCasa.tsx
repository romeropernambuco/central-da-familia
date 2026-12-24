// Custo da casa (dono, 23/12/2026): quanto custa no mês, qual semana aperta e o teste de frequência dos serviços.
// A conta mora em lib/custoDaCasa.ts. O teste fica só nesta tela: o combinado de verdade não muda.
import { useState } from 'react'
import { useOlhoApp, useSessaoAtual } from '../app/contexto'
import {
  contasDoAnoParaPerguntar,
  contasFixasParaPerguntar,
  faltaInformar,
  folhaDaCasa,
  mediaPorMes,
  mesDaCasa,
  mesSeguinte,
  mudouDeMes,
  type FontesDaCasa,
  type MesDaCasa,
  type Onde,
  type Teste,
} from '../lib/custoDaCasa'
import { centavos, dataCurta, diaSemana, hojeRecife, mesAnterior, plural, reais } from '../lib/formato'
import {
  faltasPorLugar,
  LUGAR,
  nomeDaSemana,
  nomeDoMes,
  PERGUNTAS,
  porqueMudou,
  recadoDaCasa,
  responderCasa,
  resumoDaMudanca,
  type Pergunta,
} from '../lib/frasesDoCustoDaCasa'
import { textoPrivado } from '../lib/olho'
import { Botao } from './base'
import { TesteDeFrequencia, type AbrirAba } from './CustoDaCasaTeste'
import { useCustoDaCasa } from './useCustoDaCasa'
import './custo-da-casa.css'

function Totais({ f, m, teste, gasto2029 }: { f: FontesDaCasa; m: MesDaCasa; teste: Teste; gasto2029: number | null }) {
  const folha = folhaDaCasa(f)
  const recado = recadoDaCasa(m)
  const faltam = faltaInformar(f).length
  const media = centavos(mediaPorMes(f, teste) + (folha?.total ?? 0))
  const parte = gasto2029 ? textoPrivado(`${Math.round((media / gasto2029) * 100)}%`) : ''
  return (
    <section className="card custo" aria-labelledby="custoTitulo">
      <h2 id="custoTitulo">Quanto custa a casa em {nomeDoMes(m.mes)}</h2>
      <div role="status">
        <p className="custo-recado">{recado.forte}</p>
        {recado.resto && <p>{recado.resto}</p>}
        {Object.keys(teste).length > 0 && <p className="custo-bom">Já conta a mudança que vocês estão testando.</p>}
      </div>
      <div className="custo-par">
        <p>
          <span className="sub">Sem a folha</span>
          <b>{m.total === null ? 'Falta informar' : reais(m.total)}</b>
          <span className="sub">feira, serviços e contas</span>
        </p>
        <p>
          <span className="sub">Com a folha</span>
          <b>{folha ? reais(centavos((m.total ?? 0) + folha.total)) : 'Falta informar'}</b>
          <span className="sub">
            {folha
              ? `mais ${reais(folha.salarios)} de salário e ${reais(folha.reserva)} para 13º e terço de férias`
              : 'nenhum salário informado'}
          </span>
        </p>
      </div>
      <p className="sub">
        É uma previsão, com os valores que vocês informaram.
        {faltam > 0 && ` Falta informar ${plural(faltam, 'item', 'itens')}: a lista está mais abaixo.`} A guia mensal do
        governo não entra: o app não guarda o valor dela.
      </p>
      {gasto2029 && media > 0 ? (
        <p className="sub">
          A casa{folha ? ' com a folha' : ''} custa {reais(Math.round(media))} por mês, em média. São {parte} do gasto
          previsto para 2029, que é de {reais(Math.round(gasto2029))} em dinheiro de hoje. Se esse gasto já conta a
          casa, não some de novo.
        </p>
      ) : (
        <p className="sub">
          Para comparar com 2029, falta informar {gasto2029 ? 'os gastos da casa' : 'o gasto previsto, no Planejamento'}
          .
        </p>
      )}
    </section>
  )
}

function Semanas({ m }: { m: MesDaCasa }) {
  const { oculto } = useOlhoApp()
  const [escolhida, setEscolhida] = useState('')
  const maior = m.apertam[0]?.total ?? 0
  const aberta = m.semanas.find(s => s.de === escolhida) ?? m.apertam[0] ?? m.semanas[0]
  const fora = centavos(m.semSemana.reduce((s, x) => s + x.valor, 0))
  return (
    <section className="card custo" aria-labelledby="custoSemanas">
      <h2 id="custoSemanas">Qual semana de {nomeDoMes(m.mes)} aperta?</h2>
      {oculto ? (
        <p className="sub">Gráfico escondido.</p>
      ) : !maior ? (
        <p>Falta informar gastos com dia marcado.</p>
      ) : (
        <>
          <div className="custo-barras" role="group" aria-label="Semanas do mês">
            {m.semanas.map(s => (
              <button
                key={s.de}
                type="button"
                className={m.apertam.includes(s) ? 'aperta' : undefined}
                aria-pressed={s === aberta}
                aria-label={`Semana de ${nomeDaSemana(s)}: ${reais(s.total)}${m.apertam.includes(s) ? ', a que mais aperta' : ''}`}
                onClick={() => setEscolhida(s.de)}
              >
                <b>{reais(Math.round(s.total))}</b>
                <i style={{ height: `${(s.total / maior) * 108}px` }} />
                <span>{nomeDaSemana(s)}</span>
              </button>
            ))}
          </div>
          <p>
            <b>Semana de {nomeDaSemana(aberta)}</b> <span className="sub">Toque em outra barra para trocar.</span>
          </p>
          <ul>
            {aberta.gastos.map(g => (
              <li key={`${g.tipo}${g.id}${g.data}`}>
                <span>
                  {g.nome}{' '}
                  <span className="sub">
                    {g.tipo === 'feira' ? 'teto da semana' : `${diaSemana(g.data)}, ${dataCurta(g.data)}`}
                  </span>
                </span>
                <b>{reais(g.valor)}</b>
              </li>
            ))}
            {!aberta.gastos.length && <li className="sub">Nenhum gasto marcado nesta semana.</li>}
          </ul>
          <p className="sub">A feira conta na segunda-feira, como no Orçamento.</p>
        </>
      )}
      {!oculto && m.semSemana.length > 0 && (
        <div className="custo-grupo">
          <p>
            <b>Fora das semanas: {reais(fora)}</b>
          </p>
          <ul>
            {m.semSemana.map(x => (
              <li key={x.id}>
                <span>
                  {x.nome}{' '}
                  <span className="sub">
                    {x.motivo === 'por ano' ? 'conta do ano dividida por 12' : 'falta informar o dia em que vence'}
                  </span>
                </span>
                <b>{reais(x.valor)}</b>
              </li>
            ))}
          </ul>
          <p className="sub">Entra no total do mês, mas não cai em uma semana certa.</p>
        </div>
      )}
    </section>
  )
}

function OQueMudou({ f, m, teste }: { f: FontesDaCasa; m: MesDaCasa; teste: Teste }) {
  const { oculto } = useOlhoApp()
  const linhas = mudouDeMes(f, m.mes, teste)
  if (!linhas.length) return null
  return (
    <section className="card custo custo-depois" aria-labelledby="custoMudou">
      <h2 id="custoMudou">O que mudou contra {nomeDoMes(mesAnterior(m.mes))}</h2>
      <p>
        <b>{resumoDaMudanca(linhas, m.mes)}</b>
      </p>
      <ul>
        {linhas.map(x => {
          const dif = centavos(x.agora - x.antes)
          return (
            <li key={`${x.tipo}${x.id}`}>
              <span>
                <b>{textoPrivado(x.nome)}</b>
                {!oculto && <span className="sub custo-linha">{porqueMudou(x, m.mes)}</span>}
              </span>
              <span className="custo-dir">
                <b>{reais(x.agora)}</b>
                {!oculto && (
                  <span className={dif > 0 ? 'custo-mais' : dif < 0 ? 'custo-bom' : 'sub'}>
                    {dif ? `${reais(Math.abs(dif))} a ${dif > 0 ? 'mais' : 'menos'}` : 'igual'}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {linhas.some(x => x.tipo === 'conta') && (
        <p className="sub">As contas repetem o mesmo valor nos dois meses: o app guarda só o valor atual.</p>
      )}
    </section>
  )
}

const ENDERECO: Partial<Record<Onde, string>> = {
  orcamento: '#/orcamento',
  contador: '#/escritorio?f=contador',
  planejamento: '#/planejamento',
}

function FaltaInformar({ f, abrir }: { f: FontesDaCasa; abrir: AbrirAba }) {
  const lugares = faltasPorLugar(faltaInformar(f))
  if (!lugares.length) return null
  return (
    <section className="card custo custo-depois" aria-labelledby="custoFalta">
      <h2 id="custoFalta">Falta informar</h2>
      <p className="sub">Fica fora da conta até ter valor. Não entra como zero.</p>
      {lugares.map(({ onde, itens }) => (
        <div className="custo-grupo" key={onde}>
          {itens.map(x => (
            <p key={x.id}>
              <b>{onde === 'servicos' || onde === 'orcamento' ? textoPrivado(x.nome) : x.nome}:</b> {x.oque}.
            </p>
          ))}
          {onde === 'servicos' || onde === 'folha' ? (
            <Botao onClick={() => abrir(onde === 'folha' ? 'folha' : 'prestadores')}>{LUGAR[onde]}</Botao>
          ) : (
            <a className="btn line" href={ENDERECO[onde]}>
              {LUGAR[onde]}
            </a>
          )}
        </div>
      ))}
    </section>
  )
}

function GasEContasDoAno({ f, mesa }: { f: FontesDaCasa; mesa: ReturnType<typeof useCustoDaCasa> }) {
  const { usaGas, doAno } = f.opcoes
  // a conta do ano só entra com "sim"; a de todo mês já entra, e o casal tira a que é de outro lugar
  const contas = [
    ...contasDoAnoParaPerguntar(f).map(c => ({
      id: c.id,
      nome: c.nome,
      preco: `${reais(c.valor)} por ano, ${reais(centavos(c.valor / 12))} por mês`,
      daCasa: doAno[c.id] as boolean | undefined,
    })),
    ...contasFixasParaPerguntar(f).map(c => ({
      id: c.id,
      nome: c.nome,
      preco: c.valor ? `${reais(c.valor)} por mês` : 'falta informar o valor',
      daCasa: doAno[c.id] !== false,
    })),
  ]
  return (
    <section className="card custo custo-depois" aria-labelledby="custoEntra">
      <h2 id="custoEntra">O que entra nesta conta</h2>
      <div className="custo-grupo">
        <p>
          <b>Gás</b> <span className="chip">{usaGas ? 'falta informar o preço' : 'não se aplica nesta casa'}</span>
        </p>
        <p className="sub">
          {usaGas
            ? 'Fica fora da soma: o app ainda não guarda o preço do botijão.'
            : 'Está fora da conta. A aba Gás e as trocas anotadas continuam guardadas.'}
        </p>
        <Botao disabled={mesa.gravando} onClick={() => mesa.mudarOpcoes({ doAno, usaGas: !usaGas })}>
          {usaGas ? 'Não se aplica nesta casa' : 'Voltar a usar o gás'}
        </Botao>
      </div>
      {contas.map(c => (
        <div className="custo-grupo" key={c.id}>
          <p>
            <b>{textoPrivado(c.nome)}</b> <span className="sub">{c.preco}</span>
          </p>
          <p>É da casa onde vocês moram?</p>
          <div className="custo-escolha" role="group" aria-label={textoPrivado(`${c.nome} é da casa?`)}>
            {([true, false] as const).map(sim => (
              <Botao
                key={String(sim)}
                aria-pressed={c.daCasa === sim}
                disabled={mesa.gravando}
                onClick={() => mesa.mudarOpcoes({ usaGas, doAno: { ...doAno, [c.id]: sim } })}
              >
                {sim ? 'É da casa' : 'Não é da casa'}
              </Botao>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}

function PergunteACasa({ f, m, teste }: { f: FontesDaCasa; m: MesDaCasa; teste: Teste }) {
  const [aberta, setAberta] = useState<Pergunta | null>(null)
  return (
    <section className="card custo custo-depois" aria-labelledby="custoPerguntas">
      <h2 id="custoPerguntas">Pergunte à Casa</h2>
      <div className="custo-escolha custo-perguntas">
        {(Object.keys(PERGUNTAS) as Pergunta[]).map(k => (
          <Botao key={k} aria-pressed={aberta === k} onClick={() => setAberta(aberta === k ? null : k)}>
            {PERGUNTAS[k]}
          </Botao>
        ))}
      </div>
      <div className="custo-pilha" role="status">
        {aberta && responderCasa(aberta, f, m, teste).map(t => <p key={t}>{t}</p>)}
      </div>
    </section>
  )
}

/** Quem não é do casal não monta o conteúdo: nenhum valor é buscado no aparelho dela. */
export function CustoDaCasa({ abrir }: { abrir: AbrirAba }) {
  const { familia } = useSessaoAtual()
  return familia?.papel === 'casal' ? <CustoDoCasal key={familia.id} abrir={abrir} /> : null
}

function CustoDoCasal({ abrir }: { abrir: AbrirAba }) {
  const hoje = hojeRecife()
  const mesa = useCustoDaCasa(hoje)
  const [teste, setTeste] = useState<Teste>({})
  const [queVem, setQueVem] = useState(true)
  const f = mesa.fontes
  if (mesa.falha)
    return (
      <div className="card custo" role="alert">
        <p>Não foi possível buscar os gastos da casa. Nada foi apagado.</p>
        <Botao onClick={mesa.repetir}>Tentar novamente</Botao>
      </div>
    )
  if (!f)
    return (
      <p className="sub" role="status">
        Buscando os gastos da casa…
      </p>
    )
  const este = hoje.slice(0, 7)
  const m = mesDaCasa(f, queVem ? mesSeguinte(este) : este, teste)
  return (
    <div className="custo-tela">
      <div className="custo-escolha custo-meses" role="group" aria-label="Mês da conta">
        <Botao aria-pressed={!queVem} onClick={() => setQueVem(false)}>
          Este mês
        </Botao>
        <Botao aria-pressed={queVem} onClick={() => setQueVem(true)}>
          Mês que vem
        </Botao>
      </div>
      <Totais f={f} m={m} teste={teste} gasto2029={mesa.gasto2029} />
      <div className="custo-partes">
        <div>
          <Semanas m={m} />
          <OQueMudou f={f} m={m} teste={teste} />
          <FaltaInformar f={f} abrir={abrir} />
        </div>
        <div>
          <TesteDeFrequencia f={f} m={m} teste={teste} mudar={setTeste} em2029={mesa.em2029} abrir={abrir} />
          <PergunteACasa f={f} m={m} teste={teste} />
          <GasEContasDoAno f={f} mesa={mesa} />
        </div>
      </div>
    </div>
  )
}
