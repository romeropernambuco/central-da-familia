import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useAcoes } from '../../app/contexto'
import { useOculto } from '../../app/useOculto'
import { CampoValor, Din, Sheet } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { CampoPrivado } from '../../componentes/privacidade'
import { dataBr, somaDias, textoParaValor, valorDigitadoValido, valorParaTexto } from '../../lib/formato'
import { textoPrivado } from '../../lib/olho'
import { novoUuid } from '../../lib/seguro'
import {
  CATEGORIAS,
  sugestaoDaRegua,
  tarefasSugeridas,
  type Categoria,
  type PerguntasDaLista,
  type Regua,
  type RoteiroViagem,
  type TarefaViagem,
  type Valores,
} from '../../lib/viagemRoteiro'

type Textos = Partial<Record<Categoria, string>>
interface Form {
  nome: string
  ida: string
  volta: string
  pessoas: string
  quartos: string
  orcado: Textos
  pago: Textos
  comprasLigado: boolean
  teto: string
  gasto: string
  aReceber: { id: string; nome: string; valor: string; recebido: boolean }[]
  tarefas: TarefaViagem[]
  perg: PerguntasDaLista
}
type Parte = { f: Form; set: (m: Partial<Form>) => void; feita: boolean }

const txt = (v: number | undefined) => (v ? valorParaTexto(v) : '')
const paraTextos = (v: Valores): Textos => Object.fromEntries(CATEGORIAS.map(([k]) => [k, txt(v[k])]))
const num = (s: string | undefined) => (s && valorDigitadoValido(s) ? textoParaValor(s) : 0)
const paraValores = (t: Textos): Valores =>
  Object.fromEntries(CATEGORIAS.flatMap(([k]) => (num(t[k]) > 0 ? [[k, num(t[k])]] : [])))
const DIA = /^\d{4}-\d{2}-\d{2}$/

function formInicial(a: RoteiroViagem | null, feita: boolean, hoje: string): Form {
  return {
    nome: a?.nome || '',
    ida: a?.ida || (feita ? '' : somaDias(hoje, 180)),
    volta: a?.volta || (feita ? '' : somaDias(hoje, 187)),
    pessoas: String(a?.pessoas ?? 2),
    quartos: String(a?.quartos ?? 1),
    orcado: paraTextos(a?.orcado || {}),
    pago: paraTextos(a?.pago || {}),
    comprasLigado: a?.compras.ligado ?? false,
    teto: txt(a?.compras.teto),
    gasto: txt(a?.compras.gasto),
    aReceber: (a?.aReceber || []).map(x => ({ ...x, valor: valorParaTexto(x.valor) })),
    tarefas: a?.tarefas || [],
    perg: { fora: false, criancas: false, chegaDeMadrugada: false, saiDeMadrugada: false },
  }
}
/** As datas, as pessoas e os quartos, quando estão certos; senão null. */
function baseDoForm(f: Form) {
  const pessoas = Math.round(Number(f.pessoas)),
    quartos = Math.round(Number(f.quartos))
  const ok = DIA.test(f.ida) && DIA.test(f.volta) && f.volta >= f.ida && pessoas >= 1 && quartos >= 1
  return ok ? { ida: f.ida, volta: f.volta, pessoas, quartos } : null
}
function roteiroDoForm(f: Form, id: string, feita: boolean, hoje: string): RoteiroViagem | null {
  const base = baseDoForm(f)
  if (!base) return null
  const tarefas = f.tarefas.length ? f.tarefas : tarefasSugeridas(base, f.perg, hoje)
  return {
    id,
    nome: f.nome.trim() || 'Viagem',
    ...base,
    situacao: feita ? 'feita' : 'planejando',
    orcado: feita ? {} : paraValores(f.orcado),
    pago: paraValores(f.pago),
    compras: { ligado: f.comprasLigado, teto: num(f.teto), gasto: num(f.gasto) },
    aReceber: f.aReceber
      .filter(a => num(a.valor) > 0)
      .map(a => ({ ...a, nome: a.nome.trim() || 'A receber', valor: num(a.valor) })),
    tarefas: feita ? [] : tarefas,
  }
}

/**
 * Marcar ou mudar uma viagem. Planejando: datas, quem vai, o previsto e o já pago de cada parte, as compras à parte, o
 * que ainda volta e a lista "antes de ir" (o app monta pelas 4 perguntas; a família tira e acrescenta).
 * Feita: só o que custou de verdade, que vira a régua.
 */
export function FolhaRoteiro({
  atual,
  feita: novaFeita,
  hoje,
  regua,
  fechar,
  salvar,
}: {
  atual: RoteiroViagem | null
  feita: boolean
  hoje: string
  regua: Regua | null
  fechar: () => void
  salvar: (r: RoteiroViagem) => Promise<boolean>
}) {
  const { toast } = useAcoes()
  const feita = atual ? atual.situacao === 'feita' : novaFeita
  const [f, setF] = useState(() => formInicial(atual, feita, hoje))
  const [salvando, setSalvando] = useState(false)
  const set = (m: Partial<Form>) => setF(a => ({ ...a, ...m }))
  const parte = { f, set, feita }
  const ok = async () => {
    const r = roteiroDoForm(f, atual?.id || novoUuid(), feita, hoje)
    if (!r) {
      toast('Confira as datas, as pessoas e os quartos: a volta não pode ser antes da ida.')
      return
    }
    setSalvando(true)
    const foi = await salvar(r)
    setSalvando(false)
    if (foi) fechar()
  }
  const titulo = atual ? 'Mudar a viagem' : feita ? 'Anotar uma viagem feita' : 'Marcar uma viagem'
  return (
    <Sheet titulo={titulo} fechar={fechar}>
      <div className="vj-folha">
        <Basico {...parte} />
        <Custos {...parte} regua={feita ? null : regua} />
        <Compras {...parte} />
        <OQueVolta {...parte} />
        {!feita && <ListaAntes {...parte} />}
        <button className="btn primary full" type="button" onClick={ok} disabled={salvando}>
          Salvar
        </button>
      </div>
    </Sheet>
  )
}

const soDigitos = (s: string) => s.replace(/\D/g, '').slice(0, 2)

function Basico({ f, set }: Parte) {
  return (
    <>
      <label className="campo">
        <span>Para onde</span>
        <CampoPrivado className="inp" maxLength={60} value={f.nome} onChange={e => set({ nome: e.target.value })} />
      </label>
      <div className="vj-duas">
        <label className="campo">
          <span>Ida</span>
          <input className="inp" type="date" value={f.ida} onChange={e => set({ ida: e.target.value })} />
        </label>
        <label className="campo">
          <span>Volta</span>
          <input
            className="inp"
            type="date"
            min={f.ida || undefined}
            value={f.volta}
            onChange={e => set({ volta: e.target.value })}
          />
        </label>
      </div>
      <div className="vj-duas">
        <label className="campo">
          <span>Quantas pessoas</span>
          <input
            className="inp"
            inputMode="numeric"
            value={f.pessoas}
            onChange={e => set({ pessoas: soDigitos(e.target.value) })}
          />
        </label>
        <label className="campo">
          <span>Quantos quartos</span>
          <input
            className="inp"
            inputMode="numeric"
            value={f.quartos}
            onChange={e => set({ quartos: soDigitos(e.target.value) })}
          />
          <small>Apartamento inteiro conta 1.</small>
        </label>
      </div>
    </>
  )
}

function Custos({ f, set, feita, regua }: Parte & { regua: Regua | null }) {
  const { toast } = useAcoes()
  const base = baseDoForm(f)
  const sug = regua && base ? sugestaoDaRegua(regua, base) : null
  const usar = () => {
    if (!sug) return
    set({
      orcado: {
        ...f.orcado,
        hospedagem: valorParaTexto(sug.hospedagem),
        comida: valorParaTexto(sug.diaADia),
        taxas: valorParaTexto(sug.taxas),
      },
    })
    toast('Pronto. O dia a dia inteiro foi para Comida: reparta com transporte e passeios se quiser.')
  }
  return (
    <>
      <h3 className="vj-h3">{feita ? 'Quanto custou de verdade' : 'Quanto custa cada parte'}</h3>
      {sug && (
        <p className="todo quieto">
          <span>
            Pela régua das viagens feitas daria perto de <Din v={sug.total} />, sem passagem.{' '}
            <button className="lnk" type="button" onClick={usar}>
              Usar como previsto
            </button>
          </span>
        </p>
      )}
      {CATEGORIAS.map(([k, nome]) => (
        <div className="vj-cat" key={k}>
          <span className="vj-cat-nome">{nome}</span>
          {!feita && (
            <label className="campo">
              <span>Previsto</span>
              <CampoValor
                valor={f.orcado[k] || ''}
                mudar={x => set({ orcado: { ...f.orcado, [k]: x } })}
                rotulo={`${nome}: previsto`}
              />
            </label>
          )}
          <label className="campo">
            <span>{feita ? 'Custou' : 'Já pago'}</span>
            <CampoValor
              valor={f.pago[k] || ''}
              mudar={x => set({ pago: { ...f.pago, [k]: x } })}
              rotulo={`${nome}: ${feita ? 'custou' : 'já pago'}`}
            />
          </label>
        </div>
      ))}
    </>
  )
}

function Compras({ f, set, feita }: Parte) {
  return (
    <>
      <h3 className="vj-h3">Compras</h3>
      <label className="check">
        <input type="checkbox" checked={f.comprasLigado} onChange={e => set({ comprasLigado: e.target.checked })} />
        <span>{feita ? 'Teve compras nesta viagem' : 'Esta viagem vai ter compras'}</span>
      </label>
      {f.comprasLigado && (
        <div className="vj-duas">
          {!feita && (
            <label className="campo">
              <span>Teto de compras</span>
              <CampoValor valor={f.teto} mudar={x => set({ teto: x })} />
              <small>Conte a mala extra da volta.</small>
            </label>
          )}
          <label className="campo">
            <span>{feita ? 'Quanto foi em compras' : 'Já comprado'}</span>
            <CampoValor valor={f.gasto} mudar={x => set({ gasto: x })} />
          </label>
        </div>
      )}
    </>
  )
}

function OQueVolta({ f, set }: Parte) {
  const mudar = (i: number, m: { nome?: string; valor?: string }) =>
    set({ aReceber: f.aReceber.map((x, j) => (j === i ? { ...x, ...m } : x)) })
  return (
    <>
      <h3 className="vj-h3">O que ainda volta</h3>
      <p className="sub">Dinheiro que volta por causa da viagem: revenda do aparelho antigo, imposto devolvido.</p>
      {f.aReceber.map((a, i) => (
        <div className="vj-volta" key={a.id}>
          <label className="campo">
            <span>O quê</span>
            <CampoPrivado
              className="inp"
              maxLength={60}
              value={a.nome}
              onChange={e => mudar(i, { nome: e.target.value })}
            />
          </label>
          <label className="campo">
            <span>Quanto</span>
            <CampoValor valor={a.valor} mudar={valor => mudar(i, { valor })} />
          </label>
          <button
            className="iconbtn"
            type="button"
            aria-label="Tirar esta linha"
            onClick={() => set({ aReceber: f.aReceber.filter((_, j) => j !== i) })}
          >
            <Icone desenho={Trash2} />
          </button>
        </div>
      ))}
      <button
        className="btn line"
        type="button"
        onClick={() => set({ aReceber: [...f.aReceber, { id: novoUuid(), nome: '', valor: '', recebido: false }] })}
      >
        <Icone desenho={Plus} /> Pôr uma linha
      </button>
    </>
  )
}

const PERGUNTAS: [keyof PerguntasDaLista, string][] = [
  ['fora', 'É fora do Brasil'],
  ['criancas', 'Vai criança'],
  ['chegaDeMadrugada', 'O voo de ida chega de madrugada'],
  ['saiDeMadrugada', 'O voo de volta sai de madrugada'],
]

function ListaAntes({ f, set }: Parte) {
  const oculto = useOculto()
  const [nova, setNova] = useState({ texto: '', ate: '' })
  const mais = () => {
    const texto = nova.texto.trim().slice(0, 120)
    if (!texto) return
    const ate = DIA.test(nova.ate) ? nova.ate : null
    set({ tarefas: [...f.tarefas, { id: novoUuid(), texto, ate, feita: false }] })
    setNova({ texto: '', ate: '' })
  }
  if (!f.tarefas.length)
    return (
      <>
        <h3 className="vj-h3">Antes de ir</h3>
        <p className="sub">Marque o que vale para esta viagem. O app monta a lista com prazo.</p>
        {PERGUNTAS.map(([k, rotulo]) => (
          <label className="check" key={k}>
            <input
              type="checkbox"
              checked={f.perg[k]}
              onChange={e => set({ perg: { ...f.perg, [k]: e.target.checked } })}
            />
            <span>{rotulo}</span>
          </label>
        ))}
      </>
    )
  return (
    <>
      <h3 className="vj-h3">Antes de ir</h3>
      <ul className="vj-tarefas">
        {f.tarefas.map(t => (
          <li key={t.id}>
            <span>
              {textoPrivado(t.texto, oculto)}
              {t.ate && <small> até {dataBr(t.ate)}</small>}
            </span>
            <button
              className="iconbtn"
              type="button"
              aria-label="Tirar da lista"
              onClick={() => set({ tarefas: f.tarefas.filter(x => x.id !== t.id) })}
            >
              <Icone desenho={Trash2} />
            </button>
          </li>
        ))}
      </ul>
      <div className="vj-volta">
        <label className="campo">
          <span>Mais uma coisa a resolver</span>
          <input
            className="inp"
            maxLength={120}
            value={nova.texto}
            onChange={e => setNova({ ...nova, texto: e.target.value })}
          />
        </label>
        <label className="campo">
          <span>Até quando</span>
          <input
            className="inp"
            type="date"
            value={nova.ate}
            onChange={e => setNova({ ...nova, ate: e.target.value })}
          />
        </label>
        <button className="iconbtn" type="button" aria-label="Pôr na lista" onClick={mais}>
          <Icone desenho={Plus} />
        </button>
      </div>
    </>
  )
}
