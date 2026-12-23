// O dinheiro da conta já tem dono? O segundo cartão do mapa da Carteira (docs/PLANO-CARTEIRA.md).
// Quem decide papel e olho fechado é o MapaCarteira: esta peça só aparece para o casal, com o olho aberto.
import { useMemo, useState, type ComponentType } from 'react'
import { useDadosDoDia, useSessaoAtual } from '../app/contexto'
import { useConfig } from '../app/useConfig'
import { useFuturo } from '../app/useDados2'
import { useLeituraRemota } from '../app/useLeituraRemota'
import { dataBr, hojeRecife, textoParaValor, valorDigitadoValido } from '../lib/formato'
import { entradaDoCenario } from '../lib/futuroReceitas'
import {
  deOndeSai,
  mapaDaConta,
  partesDaConta,
  perdeEm2029,
  type IdParte,
  type MapaDaConta,
  type Parte,
} from '../lib/mapaCarteira'
import { lerFaturas, lerSaldo } from '../lib/resumo/leituras'
import { CampoValor, Din } from './base'

export const BuscandoMapa = () => <p role="status">Buscando os números…</p>
export function FalhouMapa({ repetir }: { repetir: () => void }) {
  return (
    <div role="alert" className="mapa-corpo">
      <p>Não foi possível buscar os números agora.</p>
      <button className="btn line" type="button" onClick={repetir}>
        Tentar de novo
      </button>
    </div>
  )
}

const PARTES: Record<IdParte, { nome: string; de: string; fonte: string }> = {
  faturas: {
    nome: 'Faturas',
    de: 'das faturas',
    fonte: 'Fato. São as faturas que vencem em até 30 dias e ainda não foram marcadas como pagas.',
  },
  contas: {
    nome: 'Contas com data',
    de: 'das contas com data',
    fonte: 'Fato. São as contas do ano que vencem em até 30 dias, ou que venceram e ninguém marcou como paga.',
  },
  dia: {
    nome: 'Dia a dia',
    de: 'do dia a dia',
    fonte: 'Estimativa. É o que ainda resta dos limites deste mês.',
  },
  viagens: {
    nome: 'Viagens',
    de: 'das viagens',
    fonte: 'Estimativa. É o que já deveria estar no cofrinho de cada viagem até este mês.',
  },
}

/** A folha de informar o saldo mora nas telas; quem monta o mapa entrega. */
export type FolhaDoSaldo = ComponentType<{ fechar: () => void }>

export function MapaConta({ FolhaSaldo }: { FolhaSaldo: FolhaDoSaldo }) {
  const { api, familia } = useSessaoAtual()
  const { resumo, versao } = useDadosDoDia()
  const hoje = hojeRecife()
  const [contasAno, , falhaContas, lidoContas] = useConfig<unknown>('contas_ano', [])
  const [viagens, , falhaViagens, lidoViagens] = useConfig<unknown>('viagens', [])
  const faturas = useLeituraRemota(
    `carteira:faturas:${hoje}`,
    () => lerFaturas(api, familia!.id, hoje),
    [api, versao],
    'resumo-familia:faturas',
  )
  const temSaldo = !!api.saldosConta
  const saldo = useLeituraRemota(
    'carteira:saldo',
    temSaldo ? () => lerSaldo(api, familia!.id) : null,
    [api, versao],
    'resumo-familia:saldoConta',
  )
  const [informando, setInformando] = useState(false)
  if (falhaContas || falhaViagens || faturas.erro || saldo.erro)
    return (
      <FalhouMapa
        repetir={() => {
          faturas.repetir()
          saldo.repetir()
        }}
      />
    )
  if (!faturas.dado || !resumo || !lidoContas || !lidoViagens || (temSaldo && !saldo.dado)) return <BuscandoMapa />
  const partes = partesDaConta({
    faturas: faturas.dado.lista,
    contasAno,
    viagens,
    livreDoMes: resumo.livre_mes,
    hoje,
  })
  const conferido = saldo.dado?.contas.length ? saldo.dado.saldo : null
  const mapa = conferido && mapaDaConta(conferido.valor, partes)
  const informar = !!api.salvarSaldoConta && (
    <button className={`btn ${mapa ? 'line' : 'primary'}`} type="button" onClick={() => setInformando(true)}>
      {mapa ? 'Atualizar o saldo' : 'Informar o saldo'}
    </button>
  )
  return (
    <>
      {mapa ? (
        <>
          <FraseDaConta m={mapa} />
          <p className="sub">
            Na conta: <Din v={mapa.saldo} />
            {conferido.conferidoEm && `, conferido em ${dataBr(conferido.conferidoEm)}`}.
          </p>
        </>
      ) : (
        <SemSaldo partes={partes} semCadastro={!informar} />
      )}
      <BarraDaConta partes={partes} livre={mapa ? mapa.livre : 0} />
      <ListaDePartes partes={partes} m={mapa} />
      {informar}
      {mapa && mapa.saldo > 0 && <CompraAVista m={mapa} partes={partes} />}
      {informando && <FolhaSaldo fechar={() => setInformando(false)} />}
    </>
  )
}

function FraseDaConta({ m }: { m: MapaDaConta }) {
  return (
    <p className="mapa-resposta">
      {m.falta > 0 ? (
        <>
          Tudo já tem dono, e ainda faltam{' '}
          <b>
            <Din v={m.falta} />
          </b>
          .
        </>
      ) : m.livre > 0 ? (
        <>
          {m.livre <= m.saldo * 0.2 ? 'Quase tudo já tem.' : 'Uma parte já tem.'}{' '}
          <b>
            <Din v={m.livre} />
          </b>{' '}
          estão livres.
        </>
      ) : (
        'Tudo já tem dono. Nada está livre.'
      )}
    </p>
  )
}

function SemSaldo({ partes, semCadastro }: { partes: readonly Parte[]; semCadastro: boolean }) {
  return (
    <>
      <p className="mapa-resposta">
        Falta informar o saldo da conta. Já têm dono <Din v={mapaDaConta(0, partes).comDono} />.
      </p>
      {semCadastro && <p className="sub">O cadastro do saldo ainda não está ligado nesta versão.</p>}
    </>
  )
}

/** Só desenho: os mesmos números estão escritos na lista logo abaixo. */
function BarraDaConta({ partes, livre }: { partes: readonly Parte[]; livre: number }) {
  const cheias = partes.filter(p => p.valor > 0)
  if (!cheias.length && !(livre > 0)) return null
  return (
    <div className="mapa-barra" aria-hidden="true">
      {cheias.map(p => (
        <i key={p.id} className={`mapa-cor-${p.id}`} style={{ flexGrow: p.valor }} />
      ))}
      {livre > 0 && <i className="mapa-cor-livre" style={{ flexGrow: livre }} />}
    </div>
  )
}

function ListaDePartes({ partes, m }: { partes: readonly Parte[]; m: MapaDaConta | null }) {
  return (
    <div className="mapa-partes">
      {partes.map(p => (
        <details key={p.id}>
          <summary>
            <i className={`mapa-cor-${p.id}`} aria-hidden="true" />
            <span>{PARTES[p.id].nome}</span>
            <Din v={p.valor} />
          </summary>
          <ul className="mapa-lista">
            {p.itens.map((i, n) => (
              <li key={n}>
                {i.nome}
                {i.dia && `, ${dataBr(i.dia)}`}: <Din v={i.valor} />
                {i.conferir && ' (ainda pode mudar: falta conferir com o banco)'}
              </li>
            ))}
            {!p.itens.length && <li>Nada nesta parte agora.</li>}
            <li className="sub">{PARTES[p.id].fonte}</li>
          </ul>
        </details>
      ))}
      {m && (
        <p>
          <i className="mapa-cor-livre" aria-hidden="true" />
          <span>Livre</span>
          <Din v={m.livre} />
        </p>
      )}
    </div>
  )
}

/** "E se eu gastar à vista agora?" É só uma simulação: nada é salvo. */
function CompraAVista({ m, partes }: { m: MapaDaConta; partes: readonly Parte[] }) {
  const [txt, setTxt] = useState('')
  const valor = valorDigitadoValido(txt) ? textoParaValor(txt) : 0
  return (
    <details>
      <summary>E se eu gastar à vista agora?</summary>
      <div className="mapa-corpo">
        <div className="campo">
          <span>Valor da compra</span>
          <CampoValor rotulo="Valor da compra" valor={txt} mudar={setTxt} />
          <small>É só uma simulação. Nada muda na conta nem no plano.</small>
        </div>
        <div aria-live="polite" className="mapa-corpo">
          {valor > 0 && <ResultadoDaCompra valor={valor} m={m} partes={partes} />}
        </div>
      </div>
    </details>
  )
}

function ResultadoDaCompra({ valor, m, partes }: { valor: number; m: MapaDaConta; partes: readonly Parte[] }) {
  if (valor > m.saldo)
    return (
      <p>
        <b>
          Não cabe. Faltam <Din v={valor - m.saldo} /> na conta.
        </b>
      </p>
    )
  const { doLivre, tira } = deOndeSai(valor, m, partes)
  return (
    <>
      {tira.length ? (
        <>
          <p>
            <b>Não cabe no que está livre.</b> O dinheiro sairia:
          </p>
          <ul className="mapa-lista">
            {doLivre > 0 && (
              <li>
                do livre: <Din v={doLivre} />
              </li>
            )}
            {tira.map(t => (
              <li key={t.id}>
                {PARTES[t.id].de}: <Din v={t.valor} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          <b>Cabe no que está livre.</b> Sobram <Din v={m.livre - valor} /> livres.
        </p>
      )}
      <Efeito2029 valor={valor} />
    </>
  )
}

function Efeito2029({ valor }: { valor: number }) {
  const { ent, estado } = useFuturo()
  const perde = useMemo(() => {
    try {
      const e = ent && entradaDoCenario(ent, 'garantido')
      return e ? perdeEm2029(e, valor) : null
    } catch {
      return null
    }
  }, [ent, valor])
  if (estado === 'buscando') return <p className="sub">Calculando o efeito em 2029…</p>
  if (perde === null) return <p className="sub">O efeito em 2029 não pôde ser calculado agora.</p>
  return (
    <p>
      Em 2029, a família perde cerca de{' '}
      <b>
        <Din v={perde / 100} />
      </b>{' '}
      de renda por mês. <span className="sub">Estimativa, para compra fora dos limites do mês.</span>
    </p>
  )
}
