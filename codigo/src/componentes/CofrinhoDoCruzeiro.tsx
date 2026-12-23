// O cofrinho do cruzeiro sem destino (dono, 23/12/2026): um cofrinho por viagem e mais um de oportunidade.
// Os cofrinhos das viagens com destino já existem em lib/viagem.ts: aqui só aparecem, sem conta nova.
import { useDeferredValue, useMemo, useState } from 'react'
import { useAcoes, useOlhoApp } from '../app/contexto'
import { useConfig } from '../app/useConfig'
import { useRascunho } from '../app/useRascunho'
import {
  arredondado,
  dinheiro,
  fraseDaReserva,
  lerCamposDoCofrinho,
  mesDeAno,
  quantoTira,
  type CamposDoCofrinho,
} from '../lib/frasesDaViagemDaFamilia'
import type { Centavos, FuturoEntrada, Mes } from '../lib/futuro'
import { hojeRecife, mesCurto, reais, valorParaTexto } from '../lib/formato'
import { textoPrivado } from '../lib/olho'
import { custosDaViagem, lerViagens } from '../lib/viagem'
import {
  calcularCofrinho,
  guardarPara,
  lerCofrinho,
  type CofrinhoCalculado,
  type CofrinhoPlanejado,
} from '../lib/viagemDaFamilia'
import { Botao, CampoValor } from './base'

const NADA_GUARDADO: unknown = {}
const VAZIO: CamposDoCofrinho = { meta: '', ja: '', porMes: '' }

/** Os três campos, o que está guardado e a conta. Mora fora do cartão porque "as duas viagens" também usa. */
export function useCofrinho(e: FuturoEntrada) {
  const { toast } = useAcoes()
  const [cru, salvar, falha, lido] = useConfig<unknown>('cofrinho_oportunidade', NADA_GUARDADO)
  const [rascunho, setRascunho] = useRascunho<CamposDoCofrinho | null>('cadastro:cofrinho-oportunidade', null)
  const [gravando, setGravando] = useState(false)
  const guardado = useMemo(() => lerCofrinho(cru), [cru])
  const campos: CamposDoCofrinho =
    rascunho ??
    (guardado
      ? {
          meta: valorParaTexto(guardado.meta),
          ja: guardado.ja ? valorParaTexto(guardado.ja) : '',
          porMes: valorParaTexto(guardado.porMes),
        }
      : VAZIO)
  const leitura = lerCamposDoCofrinho(campos)
  // A conta corre atrás da digitação: o campo responde na hora e o resultado chega logo depois.
  const chave = useDeferredValue(leitura.valor ? JSON.stringify(leitura.valor) : '')
  const planejado = useMemo(() => (chave ? (JSON.parse(chave) as CofrinhoPlanejado) : null), [chave])
  const calculo = useMemo<CofrinhoCalculado | null>(() => {
    try {
      return planejado && calcularCofrinho(e, planejado)
    } catch {
      // falta alguma taxa no plano: o cartão avisa que não deu para calcular
      return null
    }
  }, [e, planejado])
  const v = leitura.valor
  const igual =
    !!v &&
    !!guardado &&
    v.meta === Math.round(guardado.meta * 100) &&
    v.ja === Math.round(guardado.ja * 100) &&
    v.porMes === Math.round(guardado.porMes * 100)
  async function guardar() {
    if (!v || gravando || !lido) return
    const antes = guardado ?? {}
    setGravando(true)
    const ok = await salvar({ meta: v.meta / 100, ja: v.ja / 100, porMes: v.porMes / 100 })
    setGravando(false)
    if (!ok) return
    setRascunho(null)
    toast('Cofrinho guardado.', async () => {
      await salvar(antes)
    })
  }
  return {
    campos,
    mudar: (campo: keyof CamposDoCofrinho) => (texto: string) => setRascunho({ ...campos, [campo]: texto }),
    comecou: !!(campos.meta || campos.ja || campos.porMes),
    erro: leitura.erro,
    planejado,
    calculo,
    guardar,
    igual,
    gravando,
    falha,
    lido,
  }
}
export type Cofre = ReturnType<typeof useCofrinho>

export function CofrinhoDoCruzeiro(p: { e: FuturoEntrada; cofre: Cofre; limite: Centavos | null }) {
  const { oculto } = useOlhoApp()
  const { campos, mudar, comecou, erro, planejado, calculo, guardar, igual, gravando, falha, lido } = p.cofre
  return (
    <section className="card" aria-labelledby="vfCofre">
      <h3 id="vfCofre">Cofrinho do cruzeiro</h3>
      <p className="sub">Destino: ainda não escolhido.</p>
      <p className="vf-recado">
        <b>Preço médio de um cruzeiro: falta informar.</b> Coloquem a meta quando tiverem um orçamento.
      </p>
      {falha && <p role="alert">Não foi possível buscar o cofrinho guardado. {falha}</p>}
      <form
        className="vf-campos vf-tres"
        onSubmit={ev => {
          ev.preventDefault()
          void guardar()
        }}
      >
        <label className="campo">
          <span>Meta</span>
          <CampoValor valor={campos.meta} mudar={mudar('meta')} rotulo="Meta do cofrinho" />
        </label>
        <label className="campo">
          <span>Já têm (opcional)</span>
          <CampoValor valor={campos.ja} mudar={mudar('ja')} rotulo="Quanto já têm, opcional" />
        </label>
        <label className="campo">
          <span>Guardar por mês</span>
          <CampoValor valor={campos.porMes} mudar={mudar('porMes')} rotulo="Quanto guardar por mês" />
        </label>
        <Botao type="submit" carregando={gravando} disabled={!lido || !!erro || igual}>
          {igual ? 'Cofrinho guardado' : 'Guardar o cofrinho'}
        </Botao>
      </form>
      <p className="sub">Guardar aqui só anota o plano. O dinheiro não sai do lugar.</p>
      {oculto ? (
        comecou && (
          <>
            <p className="vf-forte">{reais(0)}</p>
            <p className="sub">Gráfico escondido.</p>
          </>
        )
      ) : erro ? (
        comecou && <p className="vf-recado alerta">{erro}</p>
      ) : planejado && calculo ? (
        <ContaDoCofrinho e={p.e} c={planejado} calculo={calculo} limite={p.limite} />
      ) : (
        <p>Não dá para fazer esta conta agora.</p>
      )}
      <CofrinhosDasViagens />
    </section>
  )
}

function ContaDoCofrinho(p: {
  e: FuturoEntrada
  c: CofrinhoPlanejado
  calculo: CofrinhoCalculado
  limite: Centavos | null
}) {
  const { cheio, uso, linha } = p.calculo
  const passa = p.limite !== null && uso?.tira != null && uso.tira > p.limite
  if (!linha.length) return <p>O plano só enxerga até dezembro de 2028.</p>
  return (
    <>
      <h4>Em que mês o cofrinho enche?</h4>
      <Grafico calculo={p.calculo} meta={p.c.meta} />
      <div role="status">
        {cheio && uso ? (
          <>
            <p className="vf-forte">
              {p.c.ja >= p.c.meta ? 'Já está cheio. Dá para usar em' : 'Em'} {mesDeAno(cheio)}.
            </p>
            {uso.tira === null ? (
              <p>Hoje o rendimento do plano não repõe a inflação. Não dá para dizer quanto tira de 2029.</p>
            ) : (
              <p>
                Usar os {dinheiro(p.c.meta)} nesse mês tira {quantoTira(uso.tira)} por mês de 2029.
              </p>
            )}
            {passa && <p className="vf-ruim">Passa do limite de {dinheiro(p.limite!)} que vocês escolheram.</p>}
            <p>Se ficassem rendendo, seriam cerca de {arredondado(uso.rendendo)} em janeiro de 2029.</p>
            <p className={uso.reserva === 'cabe' ? 'vf-bom' : 'vf-ruim'}>{fraseDaReserva(p.e, uso.reserva)}</p>
          </>
        ) : (
          <p className="vf-recado alerta">
            <b>Não enche até dezembro de 2028.</b> O plano só enxerga até lá.
          </p>
        )}
      </div>
      <Antecipar {...p} />
    </>
  )
}

/** Quanto guardar para encher antes; ou, se não enche, quanto precisaria para encher no mês escolhido. */
function Antecipar({ e, c, calculo }: { e: FuturoEntrada; c: CofrinhoPlanejado; calculo: CofrinhoCalculado }) {
  const [escolhido, setEscolhido] = useState<Mes>('')
  const { cheio, uso, linha } = calculo
  const meses = linha.map(l => l.mes).filter(m => !cheio || m < cheio)
  const sugerido = cheio ? meses[Math.max(0, meses.length - 6)] : meses[meses.length - 1]
  const mes = meses.includes(escolhido) ? escolhido : sugerido
  const conta = useMemo(() => (mes ? guardarPara(e, c, mes) : null), [e, c, mes])
  if (!conta) return null
  const aMais = conta.tira === null || uso?.tira == null ? 0 : Math.round(conta.tira / 100) - Math.round(uso.tira / 100)
  return (
    <div className="vf-antecipar">
      <label className="campo">
        <span>{cheio ? 'Dá para antecipar? Encher em:' : 'Quanto precisa guardar para encher em:'}</span>
        <select className="inp" value={mes} onChange={ev => setEscolhido(ev.target.value)}>
          {meses.map(m => (
            <option key={m} value={m}>
              {mesDeAno(m)}
            </option>
          ))}
        </select>
      </label>
      <div role="status">
        <p className="vf-forte">
          Guardem {dinheiro(conta.porMes)} por mês
          {conta.porMes > c.porMes ? `, ${dinheiro(conta.porMes - c.porMes)} a mais` : ''}.
        </p>
        {conta.tira !== null && (
          <p>
            Tira {quantoTira(conta.tira)} por mês de 2029
            {aMais > 0 ? `: ${reais(aMais)} a mais, porque o dinheiro rende por menos tempo` : ''}.
          </p>
        )}
        <p className={conta.reserva === 'cabe' ? 'vf-bom' : 'vf-ruim'}>{fraseDaReserva(e, conta.reserva)}</p>
      </div>
    </div>
  )
}

const LARGURA = 340
const TOPO = 24
const BASE = 130
/** Uma barra por mês até encher; a linha tracejada é a meta. */
function Grafico({ calculo: { linha, cheio }, meta }: { calculo: CofrinhoCalculado; meta: Centavos }) {
  const passo = LARGURA / linha.length
  const fim = cheio ? linha.findIndex(l => l.mes === cheio) : linha.length - 1
  const y = (v: Centavos) => BASE - Math.min(1, v / meta) * (BASE - TOPO)
  const centro = (i: number) => Math.min(LARGURA - 24, Math.max(24, (i + 0.5) * passo))
  const marcas = [...new Set([0, fim, linha.length - 1])].filter(
    i => i === fim || Math.abs(centro(i) - centro(fim)) > 52,
  )
  const vao = Math.min(3, passo / 4)
  return (
    <svg
      className="vf-grafico"
      viewBox={`0 0 ${LARGURA} 152`}
      role="img"
      aria-label={
        cheio ? `O cofrinho chega à meta em ${mesDeAno(cheio)}` : 'O cofrinho não chega à meta até dezembro de 2028'
      }
    >
      {linha.slice(0, fim + 1).map((l, i) => (
        <rect
          key={l.mes}
          className={l.mes === cheio ? 'cheio' : undefined}
          x={i * passo + vao / 2}
          width={passo - vao}
          y={y(l.saldo)}
          height={BASE - y(l.saldo)}
          rx={2}
        />
      ))}
      <line className="meta" x1={0} x2={LARGURA} y1={TOPO} y2={TOPO} />
      <line x1={0} x2={LARGURA} y1={BASE} y2={BASE} />
      <text x={0} y={TOPO - 8}>{`meta: ${dinheiro(meta)}`}</text>
      {marcas.map(i => (
        <text key={i} x={centro(i)} y={147} textAnchor="middle">
          {mesCurto(`${linha[i].mes}-01`)}
        </text>
      ))}
    </svg>
  )
}

/** Cada viagem com destino já tem o seu cofrinho, feito em Desejos. */
function CofrinhosDasViagens() {
  const { oculto } = useOlhoApp()
  const [cru, , falha, lido] = useConfig<unknown>('viagens', NADA_GUARDADO)
  const mesHoje = hojeRecife().slice(0, 7)
  const viagens = lerViagens(cru).filter(v => v.situacao !== 'feita' && v.mes >= mesHoje)
  return (
    <div className="vf-viagens">
      <h4>Um cofrinho para cada viagem com destino</h4>
      {falha ? (
        <p role="alert">Não foi possível buscar as viagens planejadas. {falha}</p>
      ) : !lido ? (
        <p>Buscando as viagens planejadas…</p>
      ) : !viagens.length ? (
        <p>Nenhuma viagem com destino por enquanto.</p>
      ) : (
        <ul>
          {viagens.map(v => {
            const porMes = custosDaViagem(v, mesHoje).find(c => c.cofrinho > 0)?.cofrinho
            return (
              <li key={v.id}>
                <b>{textoPrivado(v.nome)}</b>
                <span>
                  {oculto
                    ? reais(0)
                    : porMes
                      ? `${reais(porMes)} por mês até ${mesDeAno(v.mes)}, para gastar lá.`
                      : 'Falta informar quanto vão gastar lá.'}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      <a href="#/desejos">Planejar viagem em Desejos</a>
    </div>
  )
}
