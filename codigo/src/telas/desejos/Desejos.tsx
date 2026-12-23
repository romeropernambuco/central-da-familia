import { textoPrivado } from '../../lib/olho'
import './desejos.css'
import { totaisDesejos } from '../../lib/resumo/desejos'
import { EstadoVazio } from '../../componentes/EstadoVazio'
import { Botao } from '../../componentes/base'
import { Icone } from '../../componentes/Icone'
import { NomeDaPessoa } from '../../componentes/NomeDaPessoa'
import { MetaDoDesejo } from '../meu-orcamento/MeuOrcamento'
import { CampoPrivado } from '../../componentes/privacidade'
// E8: aba Desejos, a calculadora pra todos. "Quero R$ 50.000 pra viajar": cabe? de onde volta (contrato antecipado,
// investimento, venda)? quanto tira de 2029? Os dados vão pra tabela desejos (f_06): o casal vê todos com o nome do dono,
// a filha vê só os dela (sem 2029: só "dá pra comprar com o seu"), e só o dono mexe.
// A tela NUNCA calcula 2029: só chama cabeDesejo() (e avaliarAntecipacao(), do mesmo motor) de lib/futuro com a entrada de lib/futuroReceitas.ts.
import { useEffect, useMemo, useState } from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { useAcoes, useDadosDoDia, useOlhoApp, useSessaoAtual } from '../../app/contexto'
import { useLeituraRemota } from '../../app/useLeituraRemota'
import { useFuturo } from '../../app/useDados2'
import { useAdultos } from '../../app/useMembros'
import { CampoValor, Din } from '../../componentes/base'
import { mesAno } from '../../componentes/Linha2028'
import { avaliarAntecipacao, cabeDesejo, futuro, type Desejo, type FuturoEntrada } from '../../lib/futuro'
import { GraficoDesejo } from '../../componentes/Graficos'
import type { DesejoTela, NovoDesejo, SituacaoDesejo, VoltaDe } from '../../api/tipos'
import { centavos, hojeRecife, mesCurto, plural, reais, textoParaValor, valorDigitadoValido } from '../../lib/formato'
import { mesMais } from '../../lib/plano'
import { folgaNoMes } from '../../lib/gordura'
import { ViagensPlanejadas } from '../../componentes/ViagensPlanejadas'
import { FilaDesejos } from '../../componentes/FilaDesejos'
import { QuemPagaDesejo, QuemPagaNaLista } from '../../componentes/QuemPagaDesejo'
import { useConfig } from '../../app/useConfig'
import {
  cabemNoLimite,
  doSalario,
  fraseDoSalario,
  lerQuemPaga,
  type DesejoDoMes,
  type QuemPaga,
} from '../../lib/desejosDoSalario'

const VOLTA: { v: VoltaDe; nome: string; ajuda: string }[] = [
  { v: 'nada', nome: 'Não volta', ajuda: 'O dinheiro sai e pronto (viagem, presente, reforma).' },
  {
    v: 'contrato',
    nome: 'Contrato adiantado',
    ajuda: 'Pagar com um contrato que você recebe adiantado, com desconto.',
  },
  { v: 'investimento', nome: 'Investimento', ajuda: 'Sai agora e volta depois, com rendimento.' },
  { v: 'venda', nome: 'Venda', ajuda: 'Volta quando vender alguma coisa (o carro velho, por exemplo).' },
]
const SITUACAO: { v: SituacaoDesejo; nome: string }[] = [
  { v: 'pensando', nome: 'Pensando' },
  { v: 'combinado', nome: 'Combinado' },
  { v: 'feito', nome: 'Feito' },
  { v: 'desisti', nome: 'Desisti' },
]

/** Os meses que dá pra escolher: deste mês até 36 meses pra frente. */
const mesesDaqui = (hoje = hojeRecife()) => Array.from({ length: 37 }, (_, i) => mesMais(hoje.slice(0, 7), i))
const r$ = (c: number) => reais(Math.abs(c) / 100)

/** O desejo no formato do motor (centavos, 'AAAA-MM'). Sem conta: só troca de formato. */
export function desejoDoMotor(d: NovoDesejo, id = 'novo', dono = ''): Desejo {
  const nada = d.volta_de === 'nada'
  return {
    id,
    dono,
    valor: Math.round(d.valor * 100),
    mes: d.mes,
    volta_de: d.volta_de,
    volta: nada ? 0 : Math.round(d.volta * 100),
    volta_mes: nada ? null : d.volta_mes,
    antecipado: d.volta_de === 'contrato' && d.antecipado != null ? Math.round(d.antecipado * 100) : null,
    volta_certa: d.volta_de === 'contrato' ? true : !nada && d.volta_certa,
  }
}

const daTelaProMotor = (d: DesejoTela) => desejoDoMotor(d, d.id, d.dono_membro)

/** As frases do "cabe?" a partir do que o motor devolveu (até 3 frases curtas, nunca sinal de menos nem vermelho). */
/** C3 (pacote 2): a resposta em 1 palavra, antes da conta. Os 4 casos do motor, sem inventar um 5º. */
export function seloDesejo(situacao: ReturnType<typeof cabeDesejo>['situacao']): string {
  return situacao === 'cabe'
    ? 'Cabe'
    : situacao === 'cabe, mas tira'
      ? 'Aperta'
      : situacao === 'ainda nao cabe'
        ? 'Ainda não'
        : 'Apertado'
}

export function frasesDesejo(
  c: ReturnType<typeof cabeDesejo>,
  d: Desejo,
  antecipa?: ReturnType<typeof avaliarAntecipacao> | null,
  periodo?: { inicio: string; fim: string },
): { titulo: string; ok: boolean; linhas: string[]; selo: string } {
  const linhas: string[] = []
  let titulo: string, ok: boolean
  // modo renda (depois da virada, QA E11): sem linha até 2028; compara o dinheiro guardado de hoje com o piso
  const renda = c.modo === 'renda'
  const de = renda ? 'da renda' : 'da renda de 2029'
  // até onde o plano conferiu, dito no próprio título (regra do dono: claro e curto, sem "Verificado de… até…")
  const ate = periodo ? mesAno(periodo.fim) : '12/2028'
  if (c.situacao === 'cabe') {
    titulo = renda ? 'Cabe.' : `Cabe no plano até ${ate}.`
    ok = true
    linhas.push(
      renda
        ? 'O dinheiro guardado fica acima do piso e a renda cobre o mês.'
        : 'O caixa fica acima do piso em todos os meses.',
    )
  } else if (c.situacao === 'cabe, mas tira') {
    // o quanto tira vem logo depois ("Tira R$ X por mês da renda de 2029, para sempre"): o título não repete
    titulo = renda ? 'Cabe, mas tira da renda.' : `Cabe no plano até ${ate}.`
    ok = false
    linhas.push(
      renda
        ? 'O dinheiro guardado fica acima do piso, mas a renda deixa de cobrir o mês.'
        : 'O caixa fica acima do piso, mas sobra menos para 2029.',
    )
  } else if (c.situacao === 'ainda nao cabe') {
    titulo = renda ? 'Ainda não cabe.' : `Ainda não cabe no plano até ${ate}.`
    ok = false
    if (renda) linhas.push('Com ele, o dinheiro guardado fica abaixo do piso.')
    else {
      linhas.push(
        `Em ${mesAno(c.primeiro_mes_abaixo!)} o caixa fica abaixo do piso.`,
        c.caberia_em
          ? `Cabe a partir de ${mesAno(c.caberia_em)}.`
          : 'Até 12/2028 não cabe: só com mais dinheiro entrando.',
      )
      if (c.apertado_sem_desejo)
        linhas.push(`Mesmo sem este desejo, em ${mesAno(c.apertado_sem_desejo)} o caixa já fica abaixo do piso.`)
    }
  } else {
    titulo = renda ? 'O caixa já está apertado.' : `Até ${ate}, o caixa já está apertado.`
    ok = false
    linhas.push(
      renda
        ? 'Mesmo sem este desejo, o dinheiro guardado já está abaixo do piso.'
        : `Mesmo sem este desejo, em ${mesAno(c.apertado_sem_desejo!)} o caixa fica abaixo do piso.`,
    )
  }
  const t = c.tira_por_mes_2029
  linhas.push(
    t === null
      ? 'Hoje o rendimento não repõe a inflação.'
      : t > 0
        ? `Tira ${r$(t)} por mês ${de}, para sempre.`
        : t < 0
          ? `Volta mais do que sai: soma ${r$(t)} por mês na ${de.slice(3)}.`
          : `Não muda a ${de.slice(3)}.`,
  )
  if (d.volta_de !== 'nada' && d.volta_de !== 'contrato' && !d.volta_certa)
    linhas.push('A volta não é certa: só entra na conta quando vier.')
  // M3: a antecipação mostra quanto se perde (valor em 2029 e por mês, do motor), nunca com sinal
  if (antecipa) {
    const pm = antecipa.impacto_renda_mensal
    linhas.push(
      antecipa.leitura === 'antecipar custa mais do que o caixa rende'
        ? `Adiantar não compensa: perde ${r$(antecipa.efeito_na_virada)} até 2029${pm ? ` e tira ${r$(pm)} por mês da renda de 2029` : ''}.`
        : `Adiantar compensa: o desconto custa menos do que o dinheiro rende${pm ? ` e soma ${r$(pm)} por mês na renda de 2029` : ''}.`,
    )
  }
  return { titulo, ok, linhas, selo: seloDesejo(c.situacao) }
}

/** Gráfico C: a linha do caixa sem e com o desejo. Só chama futuro() 2 vezes (o motor faz a conta). */
function linhasDoDesejo(entrada: FuturoEntrada, d: Desejo) {
  try {
    const sem = futuro(entrada),
      com = futuro({ ...entrada, desejos: [...entrada.desejos, d] })
    if (sem.modo === 'renda' || !sem.linha.length) return null
    return {
      sem: sem.linha,
      com: com.linha,
      rendaSem: sem.patrimonio_necessario === null ? null : sem.renda_sustentavel,
      rendaCom: com.patrimonio_necessario === null ? null : com.renda_sustentavel,
    }
  } catch {
    return null
  }
}

/** O motor responde "cabe?" pra 1 desejo. `semEste`: tira o próprio desejo da entrada (ele já está na lista da família). */
function avaliar(entrada: FuturoEntrada, d: Desejo, semEste = false) {
  const e = semEste ? { ...entrada, desejos: entrada.desejos.filter(x => x.id !== d.id) } : entrada
  try {
    const c = cabeDesejo(e, d)
    const p = entrada.parametros
    const antecipa =
      d.volta_de === 'contrato' && d.antecipado != null && d.volta_mes
        ? avaliarAntecipacao(d.antecipado, d.mes, d.volta, d.volta_mes, {
            taxa_bruta_ano: p.taxa_bruta_ano,
            aliq_proj: p.aliq_proj,
            virada: p.virada,
            taxa_real_trabalho: p.taxa_real_trabalho,
          })
        : null
    const f = frasesDesejo(c, d, antecipa, {
      inicio: entrada.hoje.slice(0, 7),
      fim: mesMais(entrada.parametros.virada, -1),
    })
    const g = fraseGorduraDoDesejo(e, d)
    return g ? { ...f, linhas: [...f.linhas, g] } : f
  } catch {
    return null
  }
}

/**
 * Gordura x lucro da gordura (regra do dono, 22/11): o desejo sai da sobra ou come a gordura? Olha o mês do desejo na
 * linha do plano, com o desejo dentro, e a gordura em valor de hoje (a mesma régua do Guardado e da viagem). Depois da
 * virada: nada a dizer. As duas frases dizem "gordura": a tela as escolhe por essa palavra.
 */
export function fraseGorduraDoDesejo(e: FuturoEntrada, d: Desejo): string | null {
  const linha = futuro({ ...e, desejos: [...e.desejos, d] }).linha
  const folga = folgaNoMes(linha, d.mes, e.parametros.ipca_ano)
  if (folga === null) return null
  return folga >= 0 ? 'Sai da sobra: a gordura fica inteira.' : `Come ${reais(-folga / 100)} da gordura.`
}

/** Filha: sem 2029. Só "dá pra comprar com o seu": neste mês, o que sobra; num mês que vem, o limite dela daquele mês. */
export function fraseDaFilha(valor: number, livre: number, limite: number, mesQueVem = false): string {
  if (!mesQueVem && valor <= Math.max(0, livre) + 0.005)
    return `Dá para comprar com o seu: sobram ${reais(centavos(livre - valor))} no seu mês.`
  if (mesQueVem && valor <= limite + 0.005)
    return `Dá para comprar com o seu: cabe no seu limite daquele mês (${reais(limite)}), se você guardar o limite daquele mês para isso.`
  if (limite <= 0) return 'Passa do que sobra no seu mês. Converse com os pais.'
  const n = Math.ceil(valor / limite)
  return `Passa do ${mesQueVem ? 'seu limite do mês' : `que sobra no seu mês (${reais(Math.max(0, livre))})`}. Com o seu limite de ${reais(limite)}, são ${plural(n, 'mês', 'meses')} juntando tudo. Converse com os pais.`
}

/** O limite cheio do mês, em centavos: o mesmo da conta de 2029. O limite_mes pode vir já reduzido pelo que faltou. */
const limiteCheio = (e: { limite_base?: number; limite_mes: number }) =>
  Math.round((e.limite_base ?? e.limite_mes) * 100)
const NINGUEM = {}
/** O desejo da tela no formato da regra do salário (centavos). */
const noMes = (d: NovoDesejo & { situacao?: SituacaoDesejo }, id: string, dono: string): DesejoDoMes => ({
  id,
  dono,
  centavos: Math.round(d.valor * 100),
  mes: d.mes,
  volta_de: d.volta_de,
  situacao: d.situacao,
})

const VAZIO = {
  quem: 'familia' as QuemPaga,
  nome: '',
  valor: '',
  mes: '',
  volta_de: 'nada' as VoltaDe,
  volta: '',
  volta_mes: '',
  antecipado: '',
  volta_certa: true,
}

export function Desejos() {
  const { api, familia } = useSessaoAtual()
  const { tentar, toast } = useAcoes()
  const { resumo, versao } = useDadosDoDia()
  const { oculto } = useOlhoApp()
  const { ent, saida: saidaF, estado: estFuturo, motivo: motivoFuturo } = useFuturo()
  const casal = familia?.papel === 'casal'
  const adultos = useAdultos()
  const [n, setN] = useState(0)
  const [f, setF] = useState(VAZIO)
  // veio do botão "Desejo" do Anotar (#/desejos?novo): leva direto para o "Quero…" e põe o cursor no nome
  useEffect(() => {
    if (!/[?&]novo\b/.test(location.hash)) return
    const t = setTimeout(() => {
      document.getElementById('dCalc')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
      document.querySelector<HTMLInputElement>('.desejo-form input')?.focus()
    }, 50)
    return () => clearTimeout(t)
  }, [])
  const [gravando, setGravando] = useState(false)
  const [guardadas, salvarQuem, falhaQuem, lidoQuem] = useConfig<unknown>('desejos_quem_paga', NINGUEM)
  const quemPaga = useMemo(() => (casal ? lerQuemPaga(guardadas) : {}), [casal, guardadas])
  const meses = useMemo(() => mesesDaqui(), [])
  const {
    dado: lista,
    erro: falha,
    carregando,
    repetir,
  } = useLeituraRemota(
    `${familia?.id}:${familia?.papel}`,
    familia && api.desejos ? () => api.desejos!(familia.id) : null,
    [api, versao, n],
  )

  // calculado antes dos retornos: os ganchos (useMemo, useEffect) abaixo precisam rodar sempre na mesma ordem
  const mes = f.mes || meses[1]
  const voltaMes = f.volta_mes || mesMais(mes, 12)
  // pago com o salário: não há dinheiro de volta para o plano da família
  const noSalario = casal && f.quem === 'salario'
  const voltaDe = noSalario ? 'nada' : f.volta_de
  const novo: NovoDesejo = {
    nome: f.nome.trim(),
    valor: textoParaValor(f.valor),
    mes,
    volta_de: voltaDe,
    volta: textoParaValor(f.volta),
    volta_mes: voltaDe === 'nada' ? null : voltaMes,
    antecipado: voltaDe === 'contrato' ? textoParaValor(f.antecipado) : null,
    volta_certa: voltaDe === 'contrato' || f.volta_certa,
  }
  // pra quem pega um contrato adiantado, o que entra agora é o "antecipado"; o que receberia depois é a "volta"
  const falta = !novo.nome
    ? 'Diga o que é.'
    : !(novo.valor > 0) || !valorDigitadoValido(f.valor)
      ? 'Digite quanto custa.'
      : novo.volta_de !== 'nada' && !(novo.volta > 0)
        ? novo.volta_de === 'contrato'
          ? 'Digite quanto receberia no contrato.'
          : 'Digite quanto volta.'
        : novo.volta_de === 'contrato' && !(novo.antecipado! > 0)
          ? 'Digite quanto recebe adiantado.'
          : novo.volta_de !== 'nada' && novo.volta_mes! < novo.mes
            ? 'O mês em que volta tem que ser depois do mês do desejo.'
            : ''
  // M2 (revisão E4 a E10): o "cabe?" é pesado (até ~27 rodadas do motor). O formulário só recalcula 300 ms depois da
  // última tecla, e a lista guarda o resultado de cada desejo até a lista ou os dados de 2029 mudarem.
  const chaveNovo = casal && !falta && novo.valor > 0 ? JSON.stringify(novo) : ''
  const [chaveFeita, setChaveFeita] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setChaveFeita(chaveNovo), 300)
    return () => clearTimeout(t)
  }, [chaveNovo])
  const resultado = useMemo(
    () =>
      chaveFeita && ent?.entrada ? avaliar(ent.entrada, desejoDoMotor(JSON.parse(chaveFeita) as NovoDesejo)) : null,
    [chaveFeita, ent],
  )
  const linhasC = useMemo(
    () =>
      chaveFeita && ent?.entrada
        ? linhasDoDesejo(ent.entrada, desejoDoMotor(JSON.parse(chaveFeita) as NovoDesejo))
        : null,
    [chaveFeita, ent],
  )
  const resultadoPronto = !!chaveNovo && chaveFeita === chaveNovo
  // tempo limite: se em 5 s a conta não saiu, a tela diz (nunca fica parada em "Fazendo a conta…")
  const [demorou, setDemorou] = useState(false)
  useEffect(() => {
    setDemorou(false)
    if (!chaveNovo) return
    const t = setTimeout(() => setDemorou(true), 5000)
    return () => clearTimeout(t)
  }, [chaveNovo])
  // sem dados pra conta (banco sem a função, ou o motor não conseguiu): a mensagem no lugar do "Fazendo a conta…"
  const semConta =
    estFuturo === 'erro'
      ? `Não foi possível buscar os números de 2029: ${motivoFuturo}`
      : ent && !ent.entrada
        ? ent.motivo || 'Faltam números para conta: confira o Objetivo de 2029 no Planejamento.'
        : resultadoPronto && !resultado && ent?.entrada
          ? 'Não foi possível fazer a conta com esses números. Confira o valor e os meses.'
          : ''
  const daLista = useMemo(() => {
    const m = new Map<string, ReturnType<typeof avaliar>>()
    if (casal && ent?.entrada)
      for (const d of lista || [])
        if (d.situacao !== 'feito' && d.situacao !== 'desisti')
          m.set(d.id, avaliar(ent.entrada, desejoDoMotor(d, d.id, d.dono_membro), true))
    return m
  }, [casal, ent, lista])

  if (!familia || familia.papel === 'equipe') return null
  if (!api.desejos)
    return (
      <div className="card">
        <>
          <EstadoVazio
            ilustracao="SemDesejos"
            titulo="Espaço para os próximos sonhos"
            frase="Os desejos ainda estão sendo ligados no banco da família."
          />
        </>
      </div>
    )

  const meuEnv = resumo?.envelopes.find(e => e.id === familia.envelopeId)
  // o limite de cada pessoa (o mesmo que o plano já desconta) e a resposta do desejo pago com o salário
  const eu = familia.membroId || ''
  const limites: Record<string, number> = {}
  for (const e of resumo?.envelopes || []) if (e.dono_id) limites[e.dono_id] = limiteCheio(e)
  if (meuEnv) limites[eu] = limiteCheio(meuEnv)
  const naLista = (lista || []).map(d => noMes(d, d.id, d.dono_membro))
  const cabem = cabemNoLimite(naLista, quemPaga, limites)
  const contas = new Map([...daLista].filter(([id]) => !cabem.has(id)))
  const respostaDoSalario = (d: DesejoDoMes, cabe: boolean) =>
    fraseDoSalario({
      valor: d.centavos / 100,
      limite: (limites[d.dono] ?? 0) / 100,
      cabe,
      ...(meuEnv && d.dono === eu && d.mes === hojeRecife().slice(0, 7) ? { sobra: meuEnv.livre } : {}),
    })
  const novoNoMes = noMes(novo, 'novo', eu)
  const novoCabe = cabemNoLimite([...naLista, novoNoMes], { ...quemPaga, novo: 'salario' }, limites).has('novo')

  // o resultado: casal, do motor (cabeDesejo); filha, só o mês dela. QA E11 (E1): nunca fica parado em "Fazendo a conta…"
  const respostaSalario = noSalario && (
    <p className={'todo ' + (novoCabe ? 'ok' : 'warn') + ' desejo-res'} role="status">
      <span>{textoPrivado(respostaDoSalario(novoNoMes, novoCabe))}</span>
    </p>
  )
  const conta = oculto ? (
    <p className="todo desejo-res" role="status">
      Resultado escondido. Abra o olho para conferir se cabe.
    </p>
  ) : falta || !(novo.valor > 0) ? null : casal ? (
    resultado && resultadoPronto ? (
      <div className="desejo-resp">
        {/* C3: a resposta em 1 palavra antes de qualquer conta (o leitor de tela lê a frase inteira logo abaixo) */}
        <p className={'desejo-selo ' + (resultado.ok ? 'ok' : 'warn')} aria-hidden="true">
          {resultado.selo}
        </p>
        <div className={'todo ' + (resultado.ok ? 'ok' : 'warn') + ' desejo-res'} role="status">
          <span>
            <b>{textoPrivado(resultado.titulo)}</b> {textoPrivado(resultado.linhas.join(' '))}
          </span>
        </div>
        {linhasC && <GraficoDesejo {...linhasC} />}
      </div>
    ) : semConta ? (
      <p className="todo warn desejo-res" role="status">
        <span>{semConta}</span>
      </p>
    ) : (
      <p className="sub desejo-res">
        {demorou
          ? 'A conta está demorando. Espere um pouco ou mude um número para tentar de novo.'
          : 'Fazendo a conta…'}
      </p>
    )
  ) : meuEnv ? (
    <p
      className={
        'todo ' +
        (/^Dá para/.test(
          fraseDaFilha(
            novo.valor,
            meuEnv.livre,
            meuEnv.limite_base ?? meuEnv.limite_mes,
            novo.mes > hojeRecife().slice(0, 7),
          ),
        )
          ? 'ok'
          : 'warn') +
        ' desejo-res'
      }
      role="status"
    >
      <span>
        {textoPrivado(
          fraseDaFilha(
            novo.valor,
            meuEnv.livre,
            meuEnv.limite_base ?? meuEnv.limite_mes,
            novo.mes > hojeRecife().slice(0, 7),
          ),
        )}
      </span>
    </p>
  ) : null
  // o que passa do limite continua em 2029: a frase do salário vem antes, e a conta completa segue à vista
  const resposta =
    respostaSalario && conta && !oculto ? (
      <>
        {respostaSalario}
        {!novoCabe && conta}
      </>
    ) : (
      conta
    )

  async function guardar() {
    if (!familia || falta || gravando) return
    setGravando(true)
    let id = ''
    const ok = await tentar(async () => {
      id = await api.desejoCriar!(familia.id, novo)
    })
    // o desejo já está guardado: se a escolha não gravar, ele fica como da família e a tela diz
    const marcou = !ok || !noSalario || (!!id && (await salvarQuem({ ...quemPaga, [id]: 'salario' })))
    setGravando(false)
    if (ok) {
      setF(VAZIO)
      setN(x => x + 1)
      if (!marcou) toast(`${novo.nome} foi guardado como da família. Marque "Do meu salário" na lista.`)
      else
        toast(
          `${novo.nome} guardado nos desejos.${casal && adultos !== 1 ? ' A outra pessoa do casal vê, com o seu nome.' : ''}`,
        )
    }
  }
  async function mudar(d: DesejoTela, m: { situacao?: SituacaoDesejo; apagar?: boolean }) {
    if (!familia) return
    if (await tentar(() => api.desejoMudar!(familia.id, d.id, m))) {
      setN(x => x + 1)
      toast(
        m.apagar
          ? `${d.nome} saiu da lista.`
          : `${d.nome}: ${SITUACAO.find(s => s.v === m.situacao)?.nome.toLowerCase()}.`,
      )
    }
  }
  const trocarQuem = async (d: DesejoTela, quem: QuemPaga) => {
    if (await salvarQuem({ ...quemPaga, [d.id]: quem }))
      toast(quem === 'salario' ? `${d.nome} saiu da fila do casal.` : `${d.nome} entrou na fila do casal.`)
  }
  const campo = (k: keyof typeof VAZIO) => (v: string) => setF({ ...f, [k]: v })

  return (
    <div className="tela-larga f30-desejos">
      <div className="col">
        <section className="card" aria-labelledby="dCalc">
          <div className="card-h">
            <h2 id="dCalc">
              <Icone desenho={Sparkles} aria-hidden="true" />
              Quero…
            </h2>
          </div>
          <p className="sub" style={{ marginBottom: 10 }}>
            {casal
              ? saidaF?.modo === 'renda'
                ? 'Escreva o que quer e quando. O app diz se cabe no dinheiro guardado e quanto tira da renda.'
                : 'Escreva o que quer e quando. O app diz se cabe e quanto tira de 2029.'
              : 'Escreva o que quer e quanto custa. O app diz se dá para comprar com o seu.'}
          </p>
          {casal && (
            <details className="salario-porque">
              <summary>O que é caixa e piso?</summary>
              <p className="sub">
                Caixa é o dinheiro disponível. Piso é o mínimo de segurança que vocês cadastraram. A conta é uma
                estimativa com os números do Planejamento.
              </p>
            </details>
          )}
          <div className="desejo-form">
            <label className="campo">
              <span>O que é</span>
              <CampoPrivado
                className="inp"
                maxLength={80}
                placeholder={casal ? 'Ex.: viagem de férias' : 'Ex.: bicicleta'}
                value={f.nome}
                onChange={e => setF({ ...f, nome: e.target.value })}
              />
            </label>
            <div className="campo">
              <span>Quanto custa</span>
              <CampoValor valor={f.valor} mudar={campo('valor')} rotulo="Quanto custa" />
            </div>
            <label className="campo">
              <span>Quando</span>
              <select className="inp" value={mes} onChange={e => setF({ ...f, mes: e.target.value })}>
                {meses.map(m => (
                  <option key={m} value={m}>
                    {mesCurto(m + '-01')}
                  </option>
                ))}
              </select>
            </label>
            {/* QA E11 (E9): a resposta vem logo depois de "Quando", antes da pergunta da volta (a 130% fica acima da dobra) */}
            {resposta}
            {casal && (
              <div className="campo">
                <span>Quem paga?</span>
                <QuemPagaDesejo valor={f.quem} mudar={quem => setF({ ...f, quem })} rotulo="Quem paga?" />
                <small>
                  {noSalario
                    ? 'Sai do limite de quem pediu e fica fora da fila do casal.'
                    : 'Entra na fila do casal e na conta de 2029.'}
                </small>
              </div>
            )}
            {casal && !noSalario && (
              <>
                <div className="campo">
                  <span id="dVolta">O dinheiro volta?</span>
                  <div className="pills" role="group" aria-labelledby="dVolta">
                    {VOLTA.map(v => (
                      <button
                        key={v.v}
                        type="button"
                        className="pill"
                        aria-pressed={f.volta_de === v.v}
                        onClick={() => setF({ ...f, volta_de: v.v })}
                      >
                        {v.nome}
                      </button>
                    ))}
                  </div>
                  <small>{VOLTA.find(v => v.v === f.volta_de)!.ajuda}</small>
                </div>
                {f.volta_de === 'contrato' && (
                  <div className="campo">
                    <span>Quanto recebe adiantado</span>
                    <CampoValor valor={f.antecipado} mudar={campo('antecipado')} rotulo="Quanto recebe adiantado" />
                  </div>
                )}
                {f.volta_de !== 'nada' && (
                  <>
                    <div className="campo">
                      <span>{f.volta_de === 'contrato' ? 'Quanto receberia no contrato' : 'Quanto volta'}</span>
                      <CampoValor
                        valor={f.volta}
                        mudar={campo('volta')}
                        rotulo={f.volta_de === 'contrato' ? 'Quanto receberia no contrato' : 'Quanto volta'}
                      />
                    </div>
                    <label className="campo">
                      <span>{f.volta_de === 'contrato' ? 'Quando receberia' : 'Quando volta'}</span>
                      <select
                        className="inp"
                        value={voltaMes}
                        onChange={e => setF({ ...f, volta_mes: e.target.value })}
                      >
                        {meses
                          .filter(m => m >= mes)
                          .map(m => (
                            <option key={m} value={m}>
                              {mesCurto(m + '-01')}
                            </option>
                          ))}
                      </select>
                    </label>
                    {f.volta_de !== 'contrato' && (
                      <div className="campo">
                        <span id="dCerto">É certo?</span>
                        <div className="pills" role="group" aria-labelledby="dCerto">
                          <button
                            type="button"
                            className="pill"
                            aria-pressed={f.volta_certa}
                            onClick={() => setF({ ...f, volta_certa: true })}
                          >
                            Certo (tem contrato ou data)
                          </button>
                          <button
                            type="button"
                            className="pill"
                            aria-pressed={!f.volta_certa}
                            onClick={() => setF({ ...f, volta_certa: false })}
                          >
                            Incerto
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>

          {falta && (f.nome || f.valor) ? (
            <p className="sub" style={{ marginTop: 8 }}>
              {textoPrivado(falta)}
            </p>
          ) : null}
          <Botao
            variante="primario"
            type="button"
            disabled={!!falta || gravando || (noSalario && !lidoQuem)}
            onClick={guardar}
            style={{ marginTop: 12 }}
          >
            <Icone desenho={Plus} />
            Guardar na lista
          </Botao>
        </section>
        {/* No computador as viagens sobem para a coluna do formulário; no celular continuam depois da lista */}
        <div className="sobe-no-computador">
          <ViagensPlanejadas />
        </div>
      </div>
      <div className="col">
        <section className="card" aria-labelledby="dLista" data-secao="desejo">
          <div className="card-h">
            <h2 id="dLista">
              <Icone nome="desejos" />
              {casal ? 'Desejos da família' : 'Seus desejos'}
            </h2>
          </div>
          {!falha && !carregando && lista && (
            <p>
              {textoPrivado(
                `${totaisDesejos(lista).pensando} pensando · ${plural(totaisDesejos(lista).combinados, 'combinado', 'combinados')}`,
              )}
            </p>
          )}
          {carregando && <p role="status">Buscando desejos…</p>}
          {falha && (
            <p role="alert">
              Não foi possível buscar desejos. {lista && 'Dados desatualizados.'}{' '}
              <button type="button" onClick={repetir}>
                <Icone nome="desfazer" />
                Tentar novamente
              </button>
            </p>
          )}
          {casal && falhaQuem && <p role="alert">Não foi possível buscar quem paga cada desejo. {falhaQuem}</p>}
          {casal && lista && ent?.entrada && saidaF?.modo !== 'renda' && (lidoQuem || falhaQuem) && (
            <FilaDesejos
              lista={lista.filter(d => !doSalario(d, quemPaga))}
              acimaDoLimite={lista.filter(d => doSalario(d, quemPaga) && !cabem.has(d.id)).length}
              entrada={ent.entrada}
              noMotor={daTelaProMotor}
            />
          )}
          {lista === null ? null : !lista.length ? (
            !falha &&
            !carregando && (
              <>
                <EstadoVazio
                  ilustracao="SemDesejos"
                  titulo="Espaço para os próximos sonhos"
                  frase="Crie seu primeiro desejo no formulário."
                />
              </>
            )
          ) : (
            <ul className="list">
              {lista.map(d => {
                const r = contas.get(d.id) ?? null
                const volta =
                  d.volta_de === 'nada'
                    ? ''
                    : d.volta_de === 'contrato'
                      ? ` · contrato adiantado: entra ${reais(d.antecipado || 0)} no lugar de ${reais(d.volta)} em ${mesCurto((d.volta_mes || d.mes) + '-01')}`
                      : ` · volta ${reais(d.volta)} em ${mesCurto((d.volta_mes || d.mes) + '-01')}${d.volta_certa ? '' : ', se vier'}`
                return (
                  <li
                    key={d.id}
                    data-secao="desejo"
                    data-entidade={d.id}
                    className="li desejo"
                    style={{ gridTemplateColumns: '40px minmax(0,1fr) auto' }}
                    {...(d.meu ? {} : { 'data-do-outro': textoPrivado(d.dono_nome || '') })}
                  >
                    <span className="tile">
                      <Icone nome="desejo" />
                    </span>
                    <span className="m">
                      <b className="quebra">{textoPrivado(d.nome)}</b>
                      <small>
                        {casal && (
                          <>
                            <NomeDaPessoa pessoa={{ tipo: 'membro', id: d.dono_membro, nome: d.dono_nome }} /> ·{' '}
                          </>
                        )}
                        {mesCurto(d.mes + '-01')}
                        {volta} · {SITUACAO.find(s => s.v === d.situacao)?.nome.toLowerCase()}
                      </small>
                      {!oculto && r && (
                        <small className={'desejo-cabe ' + (r.ok ? 'ok' : 'warn')}>
                          <b>{textoPrivado(r.titulo)}</b>{' '}
                          {textoPrivado(
                            [
                              ...(r.ok
                                ? []
                                : r.linhas.filter(
                                    x => !/acima do piso/.test(x) && /piso|Cabe a partir|não cabe/.test(x),
                                  )),
                              ...r.linhas.filter(
                                x => /por mês (da|na) renda|muda a renda|não repõe/.test(x) && !/^Adiantar/.test(x),
                              ),
                              ...r.linhas.filter(x => /^Adiantar/.test(x)),
                              // gordura x lucro: sai da sobra ou come a gordura
                              ...r.linhas.filter(x => /gordura/.test(x)),
                            ].join(' '),
                          )}
                        </small>
                      )}
                      {!casal && meuEnv && d.situacao === 'pensando' && (
                        <small>
                          {textoPrivado(
                            fraseDaFilha(
                              d.valor,
                              meuEnv.livre,
                              meuEnv.limite_base ?? meuEnv.limite_mes,
                              d.mes > hojeRecife().slice(0, 7),
                            ),
                          )}
                        </small>
                      )}
                      {!casal && d.meu && <MetaDoDesejo desejo={d} />}
                      {casal && (
                        <QuemPagaNaLista
                          desejo={d}
                          salario={doSalario(d, quemPaga)}
                          cabe={cabem.has(d.id)}
                          frase={respostaDoSalario(noMes(d, d.id, d.dono_membro), cabem.has(d.id))}
                          oculto={oculto}
                          lido={lidoQuem}
                          mudar={quem => trocarQuem(d, quem)}
                        />
                      )}
                      {d.meu ? (
                        <span
                          className="pills desejo-sit"
                          role="group"
                          aria-label={textoPrivado(`Como está: ${d.nome}`)}
                        >
                          {SITUACAO.map(s => (
                            <button
                              key={s.v}
                              type="button"
                              className="pill"
                              aria-pressed={d.situacao === s.v}
                              onClick={() => d.situacao !== s.v && mudar(d, { situacao: s.v })}
                            >
                              {s.nome}
                            </button>
                          ))}
                          <button type="button" className="pill" onClick={() => mudar(d, { apagar: true })}>
                            Tirar da lista
                          </button>
                        </span>
                      ) : (
                        <small className="dono-linha">
                          Só {textoPrivado(d.dono_nome || 'quem anotou')} muda este desejo.
                        </small>
                      )}
                    </span>
                    <span className="v">
                      <Din v={d.valor} />
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          {casal && (
            <p className="sub" style={{ marginTop: 8 }}>
              Pensando e combinado entram na conta de 2029. Feito já saiu do dinheiro guardado e desisti não sai: os 2
              ficam fora da conta. O desejo do salário que cabe no limite do mês também fica fora, porque o limite já é
              descontado.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
