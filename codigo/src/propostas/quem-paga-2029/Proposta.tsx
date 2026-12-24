// Protótipo "Quem paga 2029": quem paga a família no ano em que ela vive só de renda.
// A tela só mostra. Toda conta vem de lib/folha2029.ts e lib/fontesDeRenda.ts.
import { useId, useState, type ReactNode } from 'react'
import { NumeroFinanceiro, PrivacidadePropostas, useValoresOcultos } from '../../componentes/escritorio/privacidade'
import '../../componentes/painel-inicio/painel.css'
import { CONVENCAO, folha2029, fraseDasContas, type Folha, type MesDaFolha } from '../../lib/folha2029'
import { deQuemDependeOMes, LIMITE_DE_CONCENTRACAO, type FichaFonte } from '../../lib/fontesDeRenda'
import { mesCurto, reais } from '../../lib/formato'
import { textoPrivado, valoresOcultos } from '../../lib/olho'
import { DADOS_DE_EXEMPLO, type DadosQuemPaga } from './dados'
import './proposta.css'

export interface PropsQuemPaga {
  dados?: DadosQuemPaga
  /** olho fechado: esconde todos os valores e também os nomes das fontes, das contas e das pessoas */
  esconder?: boolean
  tema?: 'claro' | 'escuro'
  /** só o casal vê esta tela; qualquer outro papel recebe um aviso, sem nenhum dado */
  papel?: string
}

const FALTA = 'falta informar'

/** Dinheiro na tela, sempre sem sinal de menos. Com o olho fechado vira a máscara do projeto. */
function Dinheiro({ centavos }: { centavos: number }) {
  return <NumeroFinanceiro>{reais(Math.abs(centavos) / 100)}</NumeroFinanceiro>
}

/** Nome de fonte, de conta ou de pessoa: o olho fechado esconde. */
function useNome() {
  const oculto = useValoresOcultos()
  return (texto: string) => textoPrivado(texto, oculto)
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId()
  return (
    <section className="qp-bloco" aria-labelledby={id}>
      <h2 id={id}>{titulo}</h2>
      {children}
    </section>
  )
}

function SobraOuFalta({ centavos }: { centavos: number }) {
  // olho fechado: nem a palavra nem a cor contam se sobra ou se falta
  if (useValoresOcultos())
    return (
      <span>
        resultado <Dinheiro centavos={centavos} />
      </span>
    )
  return (
    <span className={centavos < 0 ? 'qp-risco' : undefined}>
      {centavos < 0 ? 'faltam ' : 'sobram '}
      <Dinheiro centavos={centavos} />
    </span>
  )
}

const temRendaCerta = (folha: Folha) => folha.meses.some(mes => mes.entradas.certas.length > 0)

function Resposta({ folha }: { folha: Folha }) {
  const oculto = useValoresOcultos()
  const janeiro = folha.meses[0]
  const cabecalho = (
    <>
      <p className="qp-selo">Exemplo · números inventados</p>
      <h1>Quem paga a família em 2029?</h1>
    </>
  )
  // sem renda certa ou sem o gasto do mês, a resposta seria um zero inventado: melhor dizer o que falta
  if (!temRendaCerta(folha) || janeiro.gasto <= 0)
    return (
      <header className="qp-resposta">
        {cabecalho}
        <p className="qp-frase">Ainda não dá para responder.</p>
        <p className="qp-aviso">
          {temRendaCerta(folha)
            ? 'Falta informar quanto a família precisa por mês.'
            : 'Falta informar as fontes de renda certas.'}
        </p>
        {!oculto && <p>{fraseDasContas(folha)}</p>}
      </header>
    )
  return (
    <header className="qp-resposta">
      {cabecalho}
      <p className="qp-frase">
        Em janeiro entram <Dinheiro centavos={janeiro.totalCerto} /> certos. A família precisa de{' '}
        <Dinheiro centavos={Math.max(janeiro.gasto, janeiro.contasFixas)} /> por mês:{' '}
        <SobraOuFalta centavos={janeiro.sobra} />.
      </p>
      {oculto ? (
        <p>O resultado do ano e quem paga cada conta estão escondidos.</p>
      ) : (
        <>
          <p>
            {folha.mesesQueFaltam > 0 ? (
              <>
                Em {folha.mesesQueFaltam} dos 12 meses falta dinheiro. No ano, faltam{' '}
                <Dinheiro centavos={folha.faltaNoAno} />.
              </>
            ) : (
              'Nenhum mês do ano fica faltando.'
            )}
          </p>
          <p>{fraseDasContas(folha)}</p>
        </>
      )}
    </header>
  )
}

function CartaoDaFonte({ ficha }: { ficha: FichaFonte }) {
  const nome = useNome()
  const oculto = useValoresOcultos()
  return (
    <li className="qp-cartao">
      <h3>{nome(ficha.nome)}</h3>
      <ul className="qp-linhas">
        <li>De quem é: {ficha.dono === null ? FALTA : nome(ficha.dono)}</li>
        <li>Limpo por mês: {ficha.limpoMes === null ? FALTA : <Dinheiro centavos={ficha.limpoMes} />}</li>
        <li>Dia em que cai: {ficha.dia === null ? FALTA : nome(`dia ${ficha.dia}`)}</li>
        <li>
          {ficha.certa ? 'Renda certa' : 'Ainda não é certa'}
          {ficha.certa && ficha.ate && !oculto ? `, só até ${mesCurto(ficha.ate)}` : ''}
        </li>
      </ul>
      {ficha.estimativa && <p className="qp-miudo">Imposto: estimativa, conferir com o contador.</p>}
      {ficha.falta.length > 0 && <p className="qp-aviso">Falta informar: {ficha.falta.join('; ')}.</p>}
    </li>
  )
}

function DeOndeVem({ fichas }: { fichas: FichaFonte[] }) {
  const certas = fichas.filter(f => f.certa)
  const incertas = fichas.filter(f => !f.certa)
  return (
    <Bloco titulo="De onde vem">
      {certas.length === 0 && <p className="qp-aviso">Falta informar as fontes de renda certas.</p>}
      <ul className="qp-grade">
        {certas.map(f => (
          <CartaoDaFonte key={f.id} ficha={f} />
        ))}
      </ul>
      {incertas.length > 0 && (
        <div className="qp-incertas">
          <h3>Ainda não são certas</h3>
          <p className="qp-aviso">Estas fontes aparecem aqui, mas não entram na conta de 2029.</p>
          <ul className="qp-grade">
            {incertas.map(f => (
              <CartaoDaFonte key={f.id} ficha={f} />
            ))}
          </ul>
        </div>
      )}
    </Bloco>
  )
}

function Parte({ parte }: { parte: number }) {
  return <NumeroFinanceiro>{parte.toLocaleString('pt-BR')}%</NumeroFinanceiro>
}

function DeQuemDepende({ fichas, gasto }: { fichas: FichaFonte[]; gasto: number }) {
  const nome = useNome()
  const oculto = useValoresOcultos()
  const peso = deQuemDependeOMes(fichas, gasto)
  if (!peso.maior)
    return (
      <Bloco titulo="De quem depende o mês">
        <p className="qp-aviso">Falta informar as fontes de renda certas.</p>
      </Bloco>
    )
  // olho fechado: mostra só que existe a lista, sem dizer se o mês fecha quando uma fonte para
  if (oculto)
    return (
      <Bloco titulo="De quem depende o mês">
        <ul className="qp-linhas">
          {peso.fontes.map(f => (
            <li key={f.id}>
              {nome(f.nome)}: <Parte parte={f.parte} />.
            </li>
          ))}
        </ul>
      </Bloco>
    )
  return (
    <Bloco titulo="De quem depende o mês">
      <p className="qp-frase">
        A fonte que mais pesa é {nome(peso.maior.nome)}: <Parte parte={peso.maior.parte} /> do que entra certo.
        {peso.maior.seFalhar > 0 ? (
          <>
            {' '}
            Se ela parar,{' '}
            <span className="qp-risco">
              faltam <Dinheiro centavos={peso.maior.seFalhar} /> por mês
            </span>
            .
          </>
        ) : (
          ' Se ela parar, o mês ainda fecha.'
        )}
      </p>
      {peso.concentrada && (
        <p className="qp-aviso" role="note">
          Atenção: o mês depende demais de uma fonte só. O limite de {LIMITE_DE_CONCENTRACAO}% é uma sugestão, a
          confirmar.
        </p>
      )}
      <ul className="qp-linhas">
        {peso.fontes.map(f => (
          <li key={f.id}>
            {nome(f.nome)}: <Parte parte={f.parte} />.{' '}
            {f.seFalhar > 0 ? (
              <>
                Se parar, faltam <Dinheiro centavos={f.seFalhar} /> por mês.
              </>
            ) : (
              'Se parar, o mês ainda fecha.'
            )}
          </li>
        ))}
      </ul>
    </Bloco>
  )
}

function DiaADia({ mes }: { mes: MesDaFolha }) {
  const pior = mes.piorDia
  // olho fechado: todo dia tem a mesma frase, sem pior dia e sem dizer se falta
  if (useValoresOcultos())
    return (
      <ol className="qp-dias">
        {mes.diaADia.map(d => (
          <li key={d.dia}>
            Dia {d.dia}: saem <Dinheiro centavos={d.saidas} />, entram <Dinheiro centavos={d.entradas} />. Saldo{' '}
            <Dinheiro centavos={d.saldo} />.
          </li>
        ))}
      </ol>
    )
  return (
    <>
      <p>
        O pior momento é o dia {pior.dia}, antes de o dinheiro do dia entrar:{' '}
        {pior.saldo < 0 ? (
          <span className="qp-risco">
            faltam <Dinheiro centavos={pior.saldo} /> na conta
          </span>
        ) : (
          <>
            ficam <Dinheiro centavos={pior.saldo} /> na conta
          </>
        )}
        .
      </p>
      <p>
        {mes.precisaNoDia1 > 0 ? (
          <>
            Precisa ter <Dinheiro centavos={mes.precisaNoDia1} /> no dia 1º para a conta não ficar no vermelho neste
            mês.
          </>
        ) : (
          'Neste mês a conta não fica no vermelho em nenhum dia.'
        )}
      </p>
      <ol className="qp-dias">
        {mes.diaADia.map(d => (
          <li key={d.dia} data-pior={d.dia === pior.dia || undefined}>
            Dia {d.dia}
            {d.dia === pior.dia ? ' (pior dia)' : ''}: saem <Dinheiro centavos={d.saidas} />
            {d.entradas > 0 && (
              <>
                , entram <Dinheiro centavos={d.entradas} />
              </>
            )}
            . {d.saldo < 0 ? 'Faltam ' : 'Ficam '}
            <Dinheiro centavos={d.saldo} />.
          </li>
        ))}
      </ol>
    </>
  )
}

function OAnoMesAMes({ folha }: { folha: Folha }) {
  const [aberto, setAberto] = useState<string | null>(null)
  const base = useId()
  const oculto = useValoresOcultos()
  if (!temRendaCerta(folha))
    return (
      <Bloco titulo="O ano mês a mês">
        <p className="qp-aviso">Falta informar as fontes de renda certas para montar os 12 meses.</p>
      </Bloco>
    )
  return (
    <Bloco titulo="O ano mês a mês">
      <p>
        Para atravessar o ano sem a conta ficar no vermelho em nenhum dia, precisa ter{' '}
        <Dinheiro centavos={folha.reservaParaAtravessar} /> no dia 1º de janeiro.
      </p>
      <p className="qp-miudo">Toque num mês para ver o dia a dia.</p>
      <ul className="qp-meses">
        {folha.meses.map(mes => {
          const apertado = !oculto && mes.mes === folha.mesMaisApertado.mes
          const mostra = aberto === mes.mes
          const painel = `${base}-${mes.mes}`
          return (
            <li key={mes.mes} data-aberto={mostra || undefined} data-apertado={apertado || undefined}>
              <button
                type="button"
                className="qp-mes"
                data-mes={mes.mes}
                aria-expanded={mostra}
                aria-controls={painel}
                onClick={() => setAberto(mostra ? null : mes.mes)}
              >
                <strong>{mesCurto(mes.mes)}</strong>
                <SobraOuFalta centavos={mes.sobra} />
                {apertado && <span className="qp-etiqueta">Mês mais apertado</span>}
              </button>
              {mostra && (
                <div id={painel} className="qp-painel" role="group" aria-label={`Dia a dia de ${mesCurto(mes.mes)}`}>
                  <DiaADia mes={mes} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Bloco>
  )
}

function QuemPagaCadaConta({ folha, fichas }: { folha: Folha; fichas: FichaFonte[] }) {
  const nome = useNome()
  const oculto = useValoresOcultos()
  const mes = folha.meses.find(m => m.mes === folha.mesMaisApertado.mes) ?? folha.meses[0]
  const nomeDaFonte = (id: string) => nome(fichas.find(f => f.id === id)?.nome ?? 'Fonte sem nome')
  return (
    <Bloco titulo="Quem paga cada conta">
      {mes.quemPagaCadaConta.length === 0 ? (
        <p className="qp-aviso">Falta informar as contas fixas.</p>
      ) : (
        <p>{oculto ? 'Em um dos meses, fica assim:' : `No mês mais apertado (${mesCurto(mes.mes)}), fica assim:`}</p>
      )}
      <ul className="qp-grade">
        {mes.quemPagaCadaConta.map(conta => (
          <li key={conta.contaId} className="qp-cartao">
            <h3>{nome(conta.nome)}</h3>
            <ul className="qp-linhas">
              <li>
                Valor: <Dinheiro centavos={conta.valor} />
              </li>
              <li>Vence: {conta.dia === null ? FALTA : nome(`dia ${conta.dia}`)}</li>
              {conta.partes.map(parte => (
                <li key={parte.fonteId}>
                  Quem paga: {nomeDaFonte(parte.fonteId)} (<Dinheiro centavos={parte.valor} />)
                </li>
              ))}
            </ul>
            {conta.falta > 0 && !oculto && (
              <p className="qp-aviso qp-risco">
                Faltam <Dinheiro centavos={conta.falta} />: nenhuma renda certa cobre.
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="qp-miudo">Regra usada, a confirmar: {CONVENCAO}</p>
    </Bloco>
  )
}

function OQueFaltaInformar({ folha, dados }: { folha: Folha; dados: DadosQuemPaga }) {
  const nome = useNome()
  const itens = [
    ...dados.fichas.flatMap(f => f.falta.map(falta => `${nome(f.nome)}: ${falta}.`)),
    ...dados.contas.filter(c => c.dia === null).map(c => `${nome(c.nome)}: em que dia vence.`),
    ...folha.falta,
  ]
  return (
    <Bloco titulo="O que ainda falta informar">
      {itens.length === 0 ? (
        <p>Nada. Está tudo informado.</p>
      ) : (
        <ul className="qp-linhas">
          {itens.map((item, posicao) => (
            <li key={posicao}>{item}</li>
          ))}
        </ul>
      )}
    </Bloco>
  )
}

export function Proposta({ dados = DADOS_DE_EXEMPLO, esconder, tema = 'escuro', papel }: PropsQuemPaga) {
  // negado por padrão: sem papel informado ninguém vê dinheiro
  // o mesmo olho das outras telas: o da casca do laboratório, o do app (lib/olho) ou o pedido de quem chama
  const oculto = useValoresOcultos() || valoresOcultos() || !!esconder
  if (papel !== 'casal')
    return (
      <div className="j-inicio qp" data-tema={tema}>
        <main className="qp-conteudo">
          <h1>Quem paga 2029</h1>
          <p>Esta tela é só do casal.</p>
        </main>
      </div>
    )
  const folha = folha2029(dados)
  return (
    <PrivacidadePropostas.Provider value={oculto}>
      <div className="j-inicio qp" data-tema={tema}>
        <main className="qp-conteudo">
          <Resposta folha={folha} />
          <DeOndeVem fichas={dados.fichas} />
          <DeQuemDepende fichas={dados.fichas} gasto={dados.gastoMes} />
          <OAnoMesAMes folha={folha} />
          <QuemPagaCadaConta folha={folha} fichas={dados.fichas} />
          <OQueFaltaInformar folha={folha} dados={dados} />
        </main>
      </div>
    </PrivacidadePropostas.Provider>
  )
}
